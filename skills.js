import { createHash } from 'node:crypto'
import { lstat, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { boundedBody, RequestError } from './http.js'

export const SKILL_DOCUMENT = 'SKILL.md'
export const SKILL_PROVIDER = 'mcp-skill-manager'
const DISABLED_DOCUMENT = '.dsh-disabled-skill.md'
const MAX_DOCUMENT_BYTES = 128 * 1024
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024
const MAX_UPLOAD_FILES = 256
const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const DEVICE_NAME = /^(?:con|prn|aux|nul|conin\$|conout\$|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i

function validSkillName(name) {
  return typeof name === 'string' && name.length <= 64 && SKILL_NAME.test(name) && !DEVICE_NAME.test(name)
}

function requireSkillName(name) {
  if (!validSkillName(name)) throw new RequestError(400, 'invalid-skill-name')
}

function checkDocument(document) {
  if (typeof document !== 'string' || document.trim() === '') throw new RequestError(400, 'invalid-skill')
  if (Buffer.byteLength(document) > MAX_DOCUMENT_BYTES) throw new RequestError(413, 'too-large')
}

/** Reject native and portable path aliases before writing anything to a staging directory. */
function uploadPath(path) {
  const parts = path.split('/')
  if (path.length > 500 || parts.length > 20 || parts.some(part =>
    part.length === 0 || part === '.' || part === '..' || part.length > 128 || /[\\<>:"|?*\p{Cc}]|[. ]$/u.test(part)
    || DEVICE_NAME.test(part))) {
    throw new RequestError(400, 'invalid-file-path', path)
  }
  const root = parts[0].toLowerCase()
  if (root === DISABLED_DOCUMENT || root === SKILL_DOCUMENT.toLowerCase() && path !== SKILL_DOCUMENT) {
    throw new RequestError(400, 'invalid-file-path', path)
  }
  return parts
}

/** Parse one browser-selected folder, with bounded bytes and unique portable paths. */
export async function readSkillUpload(request, signal) {
  const type = request.headers.get('content-type')
  if (!type?.toLowerCase().startsWith('multipart/form-data;')) throw new RequestError(415, 'invalid-request')
  const bytes = await boundedBody(request, MAX_UPLOAD_BYTES + 512 * 1024, signal)
  let form
  try {
    form = await new Response(bytes, { headers: { 'content-type': type } }).formData()
  } catch (_error) {
    throw new RequestError(400, 'invalid-request')
  }
  const [folder, ...extras] = form.getAll('folder')
  requireSkillName(folder)
  if (extras.length !== 0) throw new RequestError(400, 'invalid-request')

  const files = new Map()
  const seen = new Map()
  let size = 0
  for (const [key, file] of form) {
    if (key === 'folder') continue
    if (!key.startsWith('file:') || typeof file === 'string') throw new RequestError(400, 'invalid-request')
    const path = key.slice('file:'.length)
    const parts = uploadPath(path)
    let prefix = ''
    for (const [index, part] of parts.entries()) {
      prefix += index === 0 ? part : `/${part}`
      const canonical = prefix.normalize('NFC').toLowerCase()
      const directory = index < parts.length - 1
      const prior = seen.get(canonical)
      if (prior !== undefined && (!directory || !prior.directory || prior.prefix !== prefix)) {
        throw new RequestError(400, 'invalid-file-path', path)
      }
      seen.set(canonical, { directory, prefix })
    }
    size += file.size
    if (files.size >= MAX_UPLOAD_FILES || size > MAX_UPLOAD_BYTES) throw new RequestError(413, 'too-large')
    files.set(path, file)
  }
  const main = files.get(SKILL_DOCUMENT)
  if (main === undefined) throw new RequestError(400, 'invalid-skill')
  if (main.size > MAX_DOCUMENT_BYTES) throw new RequestError(413, 'too-large')
  try {
    checkDocument(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await main.arrayBuffer()))
  } catch (error) {
    if (error instanceof RequestError) throw error
    throw new RequestError(400, 'invalid-skill')
  }
  return { files, folder }
}

async function info(path) {
  try {
    return await lstat(path, { bigint: true })
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return undefined
    throw error
  }
}

async function directory(path, create = false) {
  if (create) {
    try {
      await mkdir(path, { mode: 0o700 })
    } catch (error) {
      if (error.code !== 'EEXIST') throw error
    }
  }
  const stat = await info(path)
  if (stat === undefined) return false
  if (!stat.isDirectory()) throw new RequestError(409, 'skill-storage')
  return true
}

async function entries(path) {
  try {
    return await readdir(path, { withFileTypes: true })
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }
}

/** Store complete Skill directories under one profile. Disablement renames only the instruction file. */
export class SkillStore {
  constructor(parent, { atomics, parse, invalidate, logger }) {
    this.parent = parent
    this.root = join(parent, 'skills')
    this.atomics = atomics
    this.parse = parse
    this.invalidate = invalidate
    this.logger = logger
  }

  async hasRoot() {
    return await directory(this.parent) && await directory(this.root)
  }

  async state(name) {
    const folder = join(this.root, name)
    if (!await this.hasRoot() || !await directory(folder)) return undefined
    const files = await entries(folder)
    const instructions = files.filter(file => file.name === SKILL_DOCUMENT || file.name === DISABLED_DOCUMENT)
    if (instructions.length === 0) return undefined
    if (instructions.length !== 1 || !instructions[0].isFile()) throw new RequestError(409, 'skill-storage')
    const file = join(folder, instructions[0].name)
    const stat = await info(file)
    if (stat === undefined) return undefined
    if (!stat.isFile() || stat.size > BigInt(MAX_DOCUMENT_BYTES)) throw new RequestError(409, 'skill-storage')
    const enabled = instructions[0].name === SKILL_DOCUMENT
    const revision = createHash('sha256').update(`${file}\0${stat.ino}\0${stat.size}\0${stat.mtimeNs}\0${stat.ctimeNs}`).digest('hex')
    return { folder, file, enabled, revision }
  }

  /** Ensure native discovery resolved a real directory owned by this store. */
  async owns(candidate) {
    if (!validSkillName(candidate.name) || candidate.resourceBase?.kind !== 'directory') return false
    if (candidate.resourceBase.path !== join(this.root, candidate.name)) return false
    const item = await this.state(candidate.name)
    if (!item?.enabled) return false
    return candidate.path === join(await realpath(this.root), candidate.name, SKILL_DOCUMENT)
  }

  async list() {
    if (!await this.hasRoot()) return []
    const files = await entries(this.root)
    const result = []
    for (const item of files) {
      if (!item.isDirectory() || !validSkillName(item.name)) continue
      const state = await this.state(item.name)
      if (state !== undefined) result.push({ name: item.name, enabled: state.enabled, revision: state.revision })
    }
    return result.sort((left, right) => left.name.localeCompare(right.name))
  }

  async document(name, signal) {
    requireSkillName(name)
    const item = await this.state(name)
    if (item === undefined) throw new RequestError(404, 'not-found')
    let document
    try {
      document = await readFile(item.file, { encoding: 'utf8', signal })
    } catch (error) {
      if (error.code === 'ENOENT') throw new RequestError(409, 'conflict')
      throw error
    }
    if ((await this.state(name))?.revision !== item.revision) throw new RequestError(409, 'conflict')
    return { document, revision: item.revision }
  }

  async write(signal, run) {
    signal.throwIfAborted()
    await directory(this.parent, true)
    return this.atomics.withFileLock(join(this.parent, 'skills'), async () => {
      signal.throwIfAborted()
      await directory(this.root, true)
      return run()
    }, { signal })
  }

  async withStage(run, parent = this.parent) {
    const stage = await mkdtemp(join(parent, '.stage-'))
    try {
      return await run(stage, join(stage, 'draft'))
    } finally {
      try {
        await rm(stage, { recursive: true, force: true, maxRetries: 2 })
      } catch (error) {
        this.logger.warn('mcp-skill-manager: could not remove staging directory %s (%s)', stage, error.code)
      }
    }
  }

  async stagedSkill(files, expectedName, signal, finish) {
    return this.withStage(async (stage, draft) => {
      await mkdir(draft, { mode: 0o700 })
      for (const [path, data] of files) {
        signal.throwIfAborted()
        const file = join(draft, ...uploadPath(path))
        await mkdir(dirname(file), { recursive: true, mode: 0o700 })
        const bytes = typeof data === 'string' ? data : Buffer.from(await data.arrayBuffer())
        await writeFile(file, bytes, { flag: 'wx', mode: 0o600, signal })
      }
      const skill = await this.parse(stage, signal)
      if (skill === undefined || !validSkillName(skill.name) || skill.description.trim() === '' || [...skill.description].length > 1024) {
        throw new RequestError(400, 'invalid-skill')
      }
      if (expectedName !== undefined && skill.name !== expectedName) throw new RequestError(400, 'skill-name-mismatch', expectedName)
      signal.throwIfAborted()
      const result = await finish(draft, skill.name)
      this.invalidate()
      return result
    })
  }

  async import(files, expectedName, signal) {
    return this.write(signal, () => this.stagedSkill(files, expectedName, signal, async (draft, name) => {
      const destination = join(this.root, name)
      if (await info(destination) !== undefined) throw new RequestError(409, 'name-taken')
      await rename(draft, destination)
      return { name }
    }))
  }

  async change(body, signal) {
    const { action, name, document, revision } = body
    if (action === 'create') {
      checkDocument(document)
      return this.import([[SKILL_DOCUMENT, document]], undefined, signal)
    }
    requireSkillName(name)
    if (typeof revision !== 'string') throw new RequestError(400, 'invalid-request')
    return this.write(signal, async () => {
      const item = await this.state(name)
      if (item === undefined) throw new RequestError(404, 'not-found')
      if (item.revision !== revision) throw new RequestError(409, 'conflict')
      signal.throwIfAborted()
      switch (action) {
        case 'save':
          checkDocument(document)
          return this.stagedSkill([[SKILL_DOCUMENT, document]], name, signal, async () => {
            if ((await this.state(name))?.revision !== revision) throw new RequestError(409, 'conflict')
            signal.throwIfAborted()
            await this.atomics.writeFileAtomic(item.file, document, { mode: 0o600 })
            return { name }
          })
        case 'enable': {
          if (typeof body.enabled !== 'boolean') throw new RequestError(400, 'invalid-request')
          if (item.enabled === body.enabled) return { name }
          await rename(item.file, join(item.folder, body.enabled ? SKILL_DOCUMENT : DISABLED_DOCUMENT))
          this.invalidate()
          return { name }
        }
        case 'remove':
          return this.withStage(async (_stage, draft) => {
            if ((await this.state(name))?.revision !== revision) throw new RequestError(409, 'conflict')
            signal.throwIfAborted()
            await rename(item.folder, draft)
            this.invalidate()
            return { name }
          })
        default:
          throw new RequestError(400, 'invalid-request')
      }
    })
  }
}

function validInstallation(id) {
  return typeof id === 'string' && id.length > 0 && id.length <= 255
    && id.toLowerCase() !== '.system' && !/[\\/:\p{Cc}]|[. ]$/u.test(id) && !DEVICE_NAME.test(id)
}

async function canonicalPath(path) {
  try {
    return await realpath(path)
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR' || error.code === 'ELOOP') return undefined
    throw error
  }
}

function skillCandidateKey(directory, path) {
  return `${directory}\0${path}`
}

function installedCandidates(candidates) {
  const entries = new Map()
  for (const item of candidates) {
    if (item.source === 'user-dsh' && item.resourceBase?.kind === 'directory' && item.path !== undefined) {
      entries.set(skillCandidateKey(item.resourceBase.path, item.path), item)
    }
  }
  return entries
}

function candidateFor(item, candidates) {
  for (const base of [item.base, item.canonicalBase]) {
    for (const path of [item.instruction, item.documentPath]) {
      const candidate = candidates.get(skillCandidateKey(base, path))
      if (candidate !== undefined) return candidate
    }
  }
}

function installationRevision(path, entry, target, document) {
  const bits = [entry, document].flatMap(stat => [stat.dev, stat.ino, stat.size, stat.mtimeNs, stat.ctimeNs])
  return createHash('sha256').update([path, target, ...bits].join('\0')).digest('hex')
}

/** Manage entries that DSH's native provider discovers in the user DSH skill directory. */
export class InstalledSkillStore extends SkillStore {
  async installation(id) {
    if (!validInstallation(id)) return undefined
    const entryPath = join(this.root, id)
    const entry = await info(entryPath)
    if (entry === undefined) return undefined
    const target = await canonicalPath(entryPath)
    if (target === undefined) return undefined
    const targetInfo = entry.isSymbolicLink() ? await info(target) : entry
    const folder = targetInfo?.isDirectory() === true
    if (!folder && (!id.endsWith('.md') || !targetInfo?.isFile())) return undefined

    const instruction = folder ? join(entryPath, SKILL_DOCUMENT) : entryPath
    const documentPath = await canonicalPath(instruction)
    if (documentPath === undefined) return undefined
    const document = await info(documentPath)
    if (!document?.isFile()) return undefined
    const base = folder ? entryPath : this.root
    const canonicalBase = folder ? target : await canonicalPath(this.root)
    const linkedEntry = entry.isSymbolicLink()
    const linkedSource = linkedEntry || (folder && (await info(instruction))?.isSymbolicLink() === true)
    return {
      id, entryPath, instruction, documentPath, base, canonicalBase, linkedEntry, linkedSource,
      revision: installationRevision(entryPath, documentPath, entry, document),
      size: document.size,
      mode: Number(document.mode & 0o777n),
    }
  }

  async listInstalled(candidates, signal) {
    if (!await this.hasRoot()) return []
    const discovered = installedCandidates(candidates)
    const installed = []
    for (const entry of await entries(this.root)) {
      signal.throwIfAborted()
      const item = await this.installation(entry.name)
      if (item === undefined) continue
      const candidate = candidateFor(item, discovered)
      if (candidate === undefined) continue
      installed.push({
        name: candidate.name, description: candidate.description, installation: item.id, revision: item.revision,
        linkedEntry: item.linkedEntry,
      })
    }
    return installed.sort((left, right) => left.name.localeCompare(right.name) || left.installation.localeCompare(right.installation))
  }

  async requireInstallation(id, observe, signal) {
    if (!validInstallation(id)) throw new RequestError(400, 'invalid-request')
    if (!await this.hasRoot()) throw new RequestError(404, 'not-found')
    const candidates = installedCandidates(await observe(signal))
    const item = await this.installation(id)
    const candidate = item === undefined ? undefined : candidateFor(item, candidates)
    if (candidate === undefined) throw new RequestError(404, 'not-found')
    return { ...item, name: candidate.name }
  }

  async installedDocument(id, observe, signal) {
    const item = await this.requireInstallation(id, observe, signal)
    if (item.size > BigInt(MAX_DOCUMENT_BYTES)) throw new RequestError(413, 'too-large')
    let document
    try {
      document = await readFile(item.documentPath, { encoding: 'utf8', signal })
    } catch (error) {
      if (error.code === 'ENOENT') throw new RequestError(409, 'conflict')
      throw error
    }
    if ((await this.installation(id))?.revision !== item.revision) throw new RequestError(409, 'conflict')
    return { document, revision: item.revision, name: item.name, linkedSource: item.linkedSource ? item.documentPath : undefined }
  }

  async changeInstalled(body, observe, signal) {
    const { action, installation, document, revision } = body
    if (!validInstallation(installation) || typeof revision !== 'string' || !['save', 'remove'].includes(action)) {
      throw new RequestError(400, 'invalid-request')
    }
    return this.write(signal, async () => {
      const item = await this.requireInstallation(installation, observe, signal)
      if (item.revision !== revision) throw new RequestError(409, 'conflict')
      if (action === 'remove') {
        return this.withStage(async (_stage, stagedEntry) => {
          if ((await this.installation(installation))?.revision !== revision) throw new RequestError(409, 'conflict')
          signal.throwIfAborted()
          await rename(item.entryPath, stagedEntry)
          this.invalidate()
          return { name: item.name }
        }, this.root)
      }
      checkDocument(document)
      if (item.linkedSource && body.writeLinkedSource !== true) throw new RequestError(409, 'linked-skill-confirm')
      return this.stagedSkill([[SKILL_DOCUMENT, document]], item.name, signal, async () => {
        if ((await this.installation(installation))?.revision !== revision) throw new RequestError(409, 'conflict')
        signal.throwIfAborted()
        await this.atomics.writeFileAtomic(item.documentPath, document, { mode: item.mode })
        return { name: item.name }
      })
    })
  }
}
