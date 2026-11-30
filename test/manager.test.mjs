import assert from 'node:assert/strict'
import { lstat, mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { boundedBody } from '../http.js'
import { changeMcp, readMcp } from '../mcp.js'
import { InstalledSkillStore, readSkillUpload, SkillStore } from '../skills.js'

const signal = new AbortController().signal
const name = 'project-summary'
const document = `---\nname: ${name}\ndescription: Summarize projects.\n---\nRead references/example.md.\n`

function formRequest(paths, folder = name) {
  const form = new FormData()
  form.set('folder', folder)
  for (const [path, value] of Object.entries(paths)) form.append(`file:${path}`, new Blob([value]), 'data')
  return new Request('http://example.test/api/mcp-skill-manager/skill-import', { method: 'POST', body: form })
}

test('a settings change addresses one MCP entry and keeps the settings revision', async () => {
  const calls = []
  const servers = { local: { transport: 'stdio', command: 'node' } }
  const ctx = {
    configEditor: { entries: () => [{ options: { id: 'mcp-manager', config: { servers } } }] },
    settings: {
      writable: true,
      describe: () => [{ ns: 'mcp-manager', revision: 4, value: { servers }, base: { servers: {} } }],
      mutate: async (...args) => { calls.push(args) },
    },
    mcpManager: { list: () => [{ name: 'local', status: { state: 'connected', toolCount: 1 }, configured: true }] },
  }
  assert.deepEqual(readMcp(ctx, 'local'), { config: servers.local, revision: 4 })
  await changeMcp(ctx, { name: 'local', action: 'enable', revision: 4, enabled: false }, signal)
  assert.deepEqual(calls, [['mcp-manager', [{ op: 'set', path: ['servers', 'local', 'enabled'], value: false }], 4]])
  await assert.rejects(changeMcp(ctx, { name: 'local', action: 'remove', revision: 3 }, signal), { code: 'conflict' })
  await assert.rejects(changeMcp(ctx, {
    name: 'remote', action: 'create', revision: 4,
    config: { transport: 'streamable-http', url: 'https://example.test/mcp', headers: { __jsExpr: '1' } },
  }, signal), { code: 'invalid-mcp-config' })
  assert.equal(calls.length, 1)
})

test('MCP inventory lists registrations and keeps interpolated entries read-only', () => {
  const ctx = {
    configEditor: { entries: () => [{ options: { id: 'mcp-manager', config: { servers: { derived: { __jsExpr: 'value' } } } } }] },
    settings: {
      writable: true,
      describe: () => [{ ns: 'mcp-manager', revision: 2, value: { servers: { derived: { transport: 'stdio', command: 'private' } } } }],
    },
    mcpManager: { list: () => [{ name: 'plugin-remote', status: { state: 'connecting' }, configured: true }] },
  }
  const { servers } = readMcp(ctx, null)
  assert.deepEqual(servers.map(row => [row.name, row.source, row.editable]), [
    ['derived', 'settings', false], ['plugin-remote', 'registration', false],
  ])
  assert.throws(() => readMcp(ctx, 'derived'), { code: 'read-only' })
  assert.doesNotMatch(JSON.stringify(servers), /private/)
})

test('folder upload rejects traversal, case aliases, and the disablement marker', async () => {
  for (const paths of [
    { 'SKILL.md': document, '../outside': 'bad' },
    { 'SKILL.md': document, 'references/one': 'a', 'References/two': 'b' },
    { 'SKILL.md': document, '.DSH-DISABLED-SKILL.MD': 'bad' },
    { 'SKILL.md': document, 'references\\outside': 'bad' },
  ]) {
    await assert.rejects(readSkillUpload(formRequest(paths), signal), { code: 'invalid-file-path' })
  }
})

test('canceling an upload releases a reader waiting on the body', { timeout: 1000 }, async () => {
  const abort = new AbortController()
  const body = new ReadableStream()
  const read = boundedBody({ headers: new Headers(), body }, 1024, abort.signal)
  assert.equal(body.locked, true)
  abort.abort()
  await assert.rejects(read, { name: 'AbortError' })
  assert.equal(body.locked, false)
})

test('a skill bundle keeps resources across disablement and an edit while disabled', async t => {
  const temp = await mkdtemp(join(tmpdir(), 'dsh-mcp-skill-manager-test-'))
  t.after(() => rm(temp, { recursive: true, force: true }))
  let invalidations = 0
  const store = new SkillStore(join(temp, 'manager'), {
    // DSH provides and tests locking and atomic writes. Here the store has a single writer.
    atomics: { withFileLock: (_path, run) => run(), writeFileAtomic: writeFile },
    parse: async stage => {
      const text = await readFile(join(stage, 'draft', 'SKILL.md'), 'utf8')
      return { name: /^name: (.+)$/m.exec(text)?.[1], description: 'Summarize projects.' }
    },
    invalidate: () => { invalidations++ },
    logger: { warn: assert.fail },
  })
  const request = formRequest({ 'SKILL.md': document, 'references/example.md': 'sample' })
  const { files, folder } = await readSkillUpload(request, signal)
  await assert.rejects(store.import(files, 'other-name', signal), { code: 'skill-name-mismatch' })
  assert.deepEqual(await store.list(), [])
  assert.deepEqual(await store.import(files, folder, signal), { name })
  await assert.rejects(store.import(files, folder, signal), { code: 'name-taken' })
  const [initial] = await store.list()
  assert.equal(initial.enabled, true)
  await store.change({ action: 'enable', name, revision: initial.revision, enabled: false }, signal)
  await assert.rejects(store.change({ action: 'remove', name, revision: initial.revision }, signal), { code: 'conflict' })
  const disabled = await store.document(name, signal)
  const edited = document.replace('Read references', 'Consult references')
  await store.change({ action: 'save', name, revision: disabled.revision, document: edited }, signal)
  const [updated] = await store.list()
  assert.equal(updated.enabled, false)
  assert.equal(await readFile(join(store.root, name, 'references/example.md'), 'utf8'), 'sample')
  await store.change({ action: 'enable', name, revision: updated.revision, enabled: true }, signal)
  const active = await store.document(name, signal)
  assert.equal(active.document, edited)
  await store.change({ action: 'remove', name, revision: active.revision }, signal)
  assert.deepEqual(await store.list(), [])
  assert.equal(invalidations, 5)
})

test('saving a managed Skill preserves edits made elsewhere during validation', async t => {
  const temp = await mkdtemp(join(tmpdir(), 'dsh-skill-conflict-test-'))
  t.after(() => rm(temp, { recursive: true, force: true }))
  const installed = join(temp, 'skills', name, 'SKILL.md')
  const elsewhere = document.replace('Read references', 'Use the updated references')
  let editDuringValidation = false
  const store = new SkillStore(temp, {
    atomics: { withFileLock: (_path, run) => run(), writeFileAtomic: writeFile },
    parse: async () => {
      if (editDuringValidation) await writeFile(installed, elsewhere)
      return { name, description: 'Summarize projects.' }
    },
    invalidate() {},
    logger: { warn: assert.fail },
  })
  await store.change({ action: 'create', document }, signal)
  const { revision } = await store.document(name, signal)
  editDuringValidation = true
  const save = { action: 'save', name, revision, document: document.replace('Read references', 'Review references') }
  await assert.rejects(store.change(save, signal), { code: 'conflict' })
  assert.equal(await readFile(installed, 'utf8'), elsewhere)
})

test('installed Skill edits and removals address the native installation and respect symbolic links', async t => {
  const temp = await realpath(await mkdtemp(join(tmpdir(), 'dsh-installed-skills-test-')))
  t.after(() => rm(temp, { recursive: true, force: true }))
  const root = join(temp, 'skills')
  const source = join(temp, 'shared-bundle')
  await mkdir(root)
  await mkdir(source)
  const linkedDocument = join(source, 'SKILL.md')
  const flat = 'legacy.md'
  await writeFile(linkedDocument, document)
  await symlink(source, join(root, name), 'dir')
  await writeFile(join(root, flat), document.replace(name, 'local-summary'))
  await writeFile(join(root, 'unlisted.md'), document)

  const options = {
    atomics: { withFileLock: (_path, run) => run(), writeFileAtomic: writeFile },
    parse: async stage => {
      const text = await readFile(join(stage, 'draft', 'SKILL.md'), 'utf8')
      return { name: /^name: (.+)$/m.exec(text)?.[1], description: 'Summarize projects.' }
    },
    invalidate() {},
    logger: { warn: assert.fail },
  }
  const store = new InstalledSkillStore(temp, options)
  const observation = [
    { source: 'user-dsh', name, description: 'Linked instructions', path: linkedDocument, resourceBase: { kind: 'directory', path: join(root, name) } },
    { source: 'user-dsh', name: 'local-summary', description: 'A flat file', path: join(root, flat), resourceBase: { kind: 'directory', path: root } },
  ]
  const observe = async () => observation

  assert.deepEqual((await store.listInstalled(observation, signal)).map(row => [row.installation, row.linkedEntry]), [[flat, false], [name, true]])
  await assert.rejects(store.installedDocument('unlisted.md', observe, signal), { code: 'not-found' })
  await assert.rejects(store.installedDocument('../shared-bundle', observe, signal), { code: 'invalid-request' })
  const linked = await store.installedDocument(name, observe, signal)
  assert.equal(linked.linkedSource, linkedDocument)
  const edited = document.replace('Read references', 'Consult references')
  const write = { action: 'save', installation: name, revision: linked.revision, document: edited }
  await assert.rejects(store.changeInstalled(write, observe, signal), { code: 'linked-skill-confirm' })
  assert.equal(await readFile(linkedDocument, 'utf8'), document)
  await store.changeInstalled({ ...write, writeLinkedSource: true }, observe, signal)
  assert.equal(await readFile(linkedDocument, 'utf8'), edited)
  assert.equal((await lstat(join(root, name))).isSymbolicLink(), true)
  await assert.rejects(store.changeInstalled({ ...write, action: 'remove' }, observe, signal), { code: 'conflict' })
  const current = await store.installedDocument(name, observe, signal)
  await store.changeInstalled({ action: 'remove', installation: name, revision: current.revision }, observe, signal)
  await assert.rejects(lstat(join(root, name)), { code: 'ENOENT' })
  assert.equal(await readFile(linkedDocument, 'utf8'), edited)

  const local = await store.installedDocument(flat, observe, signal)
  assert.equal(local.linkedSource, undefined)
  const localEdit = local.document.replace('Read references', 'Consult references')
  await store.changeInstalled({ action: 'save', installation: flat, revision: local.revision, document: localEdit }, observe, signal)
  assert.equal(await readFile(join(root, flat), 'utf8'), localEdit)
  const latest = await store.installedDocument(flat, observe, signal)
  await store.changeInstalled({ action: 'remove', installation: flat, revision: latest.revision }, observe, signal)
  assert.deepEqual(await store.listInstalled(observation, signal), [])
})
