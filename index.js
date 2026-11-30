/** Install the owner's settings API and a profile-scoped filesystem Skill provider. */
import { join } from 'node:path'
import * as atomics from '@deepseek-ai/dsh-atomic-write'
import { FileSystemSkillProvider } from '@deepseek-ai/dsh-skill-filesystem'
import { readJson, route } from './http.js'
import { changeMcp, readMcp } from './mcp.js'
import { InstalledSkillStore, readSkillUpload, SKILL_PROVIDER, SkillStore } from './skills.js'

export const name = SKILL_PROVIDER
export const inject = ['connection', 'profileContext', 'skills', 'mcpManager', 'settings', 'configEditor']

function candidates(observation) {
  return Array.isArray(observation) ? observation : observation.candidates
}

function isolatedProvider(ctx, control, root, watch) {
  return new FileSystemSkillProvider(ctx, control, {
    providerName: SKILL_PROVIDER,
    includeDefaultRoots: false,
    bundledSkillDir: root,
    watch,
    watchFollowSymlinks: false,
  })
}

async function parseStagedSkill(ctx, root, signal) {
  const provider = isolatedProvider(ctx, { signal, invalidate() {} }, root, false)
  try {
    const result = candidates(await provider.list({ signal }))
    return result.length === 1 ? result[0] : undefined
  } finally {
    await provider.dispose()
  }
}

function registerSkills(ctx, store, onInvalidation) {
  let native
  ctx.skills.registerProvider(control => {
    onInvalidation(control.invalidate)
    const provider = isolatedProvider(ctx, control, store.root, true)
    native = provider
    return {
      name: SKILL_PROVIDER,
      async list(options) {
        await store.hasRoot()
        const observation = await provider.list(options)
        const visible = []
        for (const candidate of candidates(observation)) {
          options.signal?.throwIfAborted()
          if (await store.owns(candidate)) visible.push(candidate)
        }
        return Array.isArray(observation) ? visible : { candidates: visible, complete: observation.complete }
      },
      async get(candidate, options) {
        if (await store.owns(candidate)) return provider.get(candidate, options)
      },
    }
  })
  ctx.effect(() => () => native.dispose(), 'mcp-skill-manager: skill watcher')
}

async function listSkills(ctx, store, installedStore, userRoots, signal) {
  const [managed, catalog, local] = await Promise.all([
    store.list(),
    ctx.skills.snapshot({ signal }),
    userRoots.list({ signal }),
  ])
  const localCandidates = candidates(local)
  let installed = []
  let installedComplete = true
  try {
    installed = await installedStore.listInstalled(localCandidates, signal)
  } catch (error) {
    signal.throwIfAborted()
    installedComplete = false
    ctx.logger.warn('mcp-skill-manager: could not inspect user skill installations (%s)', error instanceof Error ? error.code ?? error.name : 'unknown error')
  }
  const installedNames = new Set(installed.map(skill => skill.name))
  const winners = new Map(catalog.skills.map(skill => [skill.name, skill]))
  const available = new Map()
  for (const skill of [...catalog.skills, ...localCandidates]) {
    if (skill.provider === SKILL_PROVIDER || skill.source === 'user-dsh' && installedNames.has(skill.name)) continue
    const { name, description, source } = skill
    available.set(`${source}/${name}`, { name, description, source })
  }
  return {
    installed,
    managed: managed.map(item => {
      const skill = winners.get(item.name)
      if (skill?.provider === SKILL_PROVIDER) return { ...item, description: skill.description }
      if (item.enabled) return { ...item, catalogState: skill === undefined ? 'unavailable' : 'shadowed' }
      return item
    }),
    available: [...available.values()].sort((left, right) => left.name.localeCompare(right.name)),
    complete: installedComplete && catalog.complete && (Array.isArray(local) || local.complete),
  }
}

export function apply(ctx) {
  const lifetime = new AbortController()
  const work = new Set()
  let invalidate
  const storageOptions = {
    atomics,
    parse: (root, signal) => parseStagedSkill(ctx, root, signal),
    invalidate: () => invalidate?.(),
    logger: ctx.logger,
  }
  const store = new SkillStore(join(ctx.profileContext.dir, 'dsh-mcp-skill-manager'), storageOptions)
  const installed = new InstalledSkillStore(ctx.profileContext.home, storageOptions)
  registerSkills(ctx, store, callback => { invalidate = callback })
  const userRoots = new FileSystemSkillProvider(ctx, { signal: lifetime.signal, invalidate() {} }, {
    providerName: 'mcp-skill-manager-inventory',
    dshHome: ctx.profileContext.home,
    watch: false,
  })
  const observeUserSkills = async signal => candidates(await userRoots.list({ signal }))

  async function skillWrite(run) {
    const pending = run()
    work.add(pending)
    try {
      return await pending
    } finally {
      work.delete(pending)
    }
  }

  route(ctx, lifetime.signal, 'mcp', ['GET'], request => readMcp(ctx, new URL(request.url).searchParams.get('name')))
  route(ctx, lifetime.signal, 'mcp-action', ['POST'], async (request, signal) => changeMcp(ctx, await readJson(request, signal), signal))
  route(ctx, lifetime.signal, 'skills', ['GET'], async (request, signal) => {
    const params = new URL(request.url).searchParams
    const installation = params.get('installation')
    if (installation !== null) return installed.installedDocument(installation, observeUserSkills, signal)
    const name = params.get('name')
    return name === null ? listSkills(ctx, store, installed, userRoots, signal) : store.document(name, signal)
  })
  route(ctx, lifetime.signal, 'skill-action', ['POST'], async (request, signal) => {
    const body = await readJson(request, signal)
    return skillWrite(() => body.installation === undefined
      ? store.change(body, signal)
      : installed.changeInstalled(body, observeUserSkills, signal))
  })
  route(ctx, lifetime.signal, 'skill-import', ['POST'], async (request, signal) => {
    const { files, folder } = await readSkillUpload(request, signal)
    return skillWrite(() => store.import(files, folder, signal))
  })
  ctx.effect(() => async () => {
    lifetime.abort()
    // Profile edits acquire the HMR lock and may dispose this plugin. Only wait for independent skill writes.
    await Promise.allSettled([...work, userRoots.dispose()])
  }, 'mcp-skill-manager: stop serving requests')
}
