import { isRecord, RequestError } from './http.js'

const NAMESPACE = 'mcp-manager'
const SERVER_NAME = /^[A-Za-z0-9_-]{1,32}$/
const RESERVED = new Set(['__jsExpr', '__proto__', 'constructor', 'prototype'])
const ENTRY_FIELDS = new Set([
  'transport', 'command', 'args', 'env', 'cwd', 'url', 'headers', 'oauth', 'enabled', 'toolCallTimeoutMs',
  'startupTimeoutMs', 'closeTimeoutMs', 'reconnect', 'toolLoading',
])

function has(map, key) {
  return isRecord(map) && Object.hasOwn(map, key)
}

function literal(value, depth = 0, ancestors = new Set()) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return true
  if (typeof value === 'number') return Number.isFinite(value)
  if (depth >= 16 || ancestors.has(value) || !(Array.isArray(value) || isRecord(value))) return false
  ancestors.add(value)
  const valid = Object.entries(value).every(([key, item]) => !RESERVED.has(key) && literal(item, depth + 1, ancestors))
  ancestors.delete(value)
  return valid
}

function validName(name) {
  return typeof name === 'string' && SERVER_NAME.test(name) && !RESERVED.has(name)
}

function validateConfig(config) {
  if (!isRecord(config) || !literal(config)) throw new RequestError(400, 'invalid-mcp-config')
  const unknown = Object.keys(config).find(key => !ENTRY_FIELDS.has(key))
  if (unknown !== undefined) throw new RequestError(400, 'invalid-mcp-config', `Unknown field ${unknown.slice(0, 80)}`)
  if (config.transport === 'stdio' && typeof config.command === 'string' && config.command.trim() !== '') return
  if (config.transport === 'streamable-http' && typeof config.url === 'string' && config.url.trim() !== '') return
  throw new RequestError(400, 'invalid-mcp-config')
}

function editableConfig(raw) {
  return isRecord(raw) && literal(raw) && Object.keys(raw).every(key => ENTRY_FIELDS.has(key))
}

/** Use Settings for revision checks and persistence, and raw Loader values to keep expressions and credentials intact. */
function read(ctx) {
  const descriptor = ctx.settings.describe({ redactSecrets: true }).find(form => form.ns === NAMESPACE)
  const entry = ctx.configEditor.entries().find(item => item.options.id === NAMESPACE)
  const raw = entry?.options.config?.servers
  const settings = descriptor?.value?.servers
  const base = descriptor?.base?.servers
  const runtime = new Map(ctx.mcpManager.list().map(item => [item.name, item]))
  const writable = descriptor !== undefined && ctx.settings.writable && entry !== undefined
    && (raw === undefined || isRecord(raw) && !has(raw, '__jsExpr'))
  const names = new Set([...Object.keys(settings ?? {}), ...runtime.keys()])
  const servers = [...names].sort().map(name => {
    const native = runtime.get(name)
    const configured = has(settings, name)
    const rawEntry = has(raw, name) ? raw[name] : undefined
    const editable = writable && configured && validName(name) && editableConfig(rawEntry)
    return {
      name,
      source: configured ? 'settings' : 'registration',
      transport: configured ? settings[name].transport : undefined,
      enabled: configured ? settings[name].enabled : undefined,
      editable,
      removable: editable && !has(base, name),
      testable: native?.configured === true,
      restartable: native?.configured === true && native?.status.state !== 'disabled',
      status: native?.status ?? { state: 'pending' },
      oauth: configured && settings[name].oauth !== undefined && settings[name].enabled !== false,
      authorization: authorizationView(native?.authorization),
    }
  })
  return { servers, raw, revision: descriptor?.revision, writable }
}

function authorizationView(auth) {
  if (auth === undefined) return undefined
  const url = typeof auth.authorizationUrl === 'string' ? URL.parse(auth.authorizationUrl) : null
  const safeUrl = url !== null && ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password
  return { id: auth.id, phase: auth.phase, lastError: auth.lastError, ...safeUrl && { url: url.href } }
}

/** List native states, or read one profile entry for the owner editing it. */
export function readMcp(ctx, name) {
  const state = read(ctx)
  if (name === null) return { servers: state.servers, revision: state.revision, writable: state.writable }
  const row = state.servers.find(item => item.name === name)
  if (row === undefined) throw new RequestError(404, 'not-found')
  if (!row.editable) throw new RequestError(409, 'read-only')
  return { config: state.raw[name], revision: state.revision }
}

/** Run a native MCP operation or change just one entry of the Settings dictionary. */
export async function changeMcp(ctx, body, signal) {
  const { action, name, revision, config } = body
  if (!validName(name)) throw new RequestError(400, 'invalid-mcp-name')
  const state = read(ctx)
  const row = state.servers.find(item => item.name === name)
  switch (action) {
    case 'probe':
      if (!row?.testable) throw new RequestError(409, 'unavailable')
      return native(() => ctx.mcpManager.probe(name, { signal }), 'mcp-action-failed')
    case 'restart':
      if (!row?.restartable) throw new RequestError(409, 'unavailable')
      await native(() => ctx.mcpManager.restart(name), 'mcp-action-failed')
      return { name }
    case 'authorize':
      if (!row?.oauth) throw new RequestError(409, 'unavailable')
      return authorizationView(await native(() => ctx.mcpManager.startAuthorization(name), 'mcp-action-failed'))
    case 'cancel-authorization': {
      const attempt = ctx.mcpManager.list().find(item => item.name === name)?.authorization
      if (!row?.oauth || attempt === undefined) throw new RequestError(409, 'unavailable')
      if (attempt.id !== body.attemptId) throw new RequestError(409, 'conflict')
      await native(() => ctx.mcpManager.cancelAuthorization(name, attempt.id), 'mcp-action-failed')
      return { name }
    }
    case 'sign-out':
      if (!row?.oauth) throw new RequestError(409, 'unavailable')
      if (revision !== state.revision) throw new RequestError(409, 'conflict')
      await native(() => ctx.mcpManager.signOut(name), 'mcp-action-failed')
      return { name }
    case 'create':
    case 'save':
    case 'enable':
    case 'remove':
      break
    default:
      throw new RequestError(400, 'invalid-request')
  }
  if (!state.writable) throw new RequestError(409, 'read-only')
  if (!Number.isSafeInteger(revision)) throw new RequestError(400, 'invalid-request')
  if (revision !== state.revision) throw new RequestError(409, 'conflict')

  const path = ['servers', name]
  let op
  if (action === 'create') {
    if (row !== undefined) throw new RequestError(409, 'name-taken')
    validateConfig(config)
    op = { op: 'set', path, value: config }
  } else {
    if (row === undefined) throw new RequestError(404, 'not-found')
    if (!row.editable) throw new RequestError(409, 'read-only')
    if (action === 'remove') {
      if (!row.removable) throw new RequestError(409, 'read-only')
      op = { op: 'unset', path }
    } else if (action === 'enable') {
      if (typeof body.enabled !== 'boolean') throw new RequestError(400, 'invalid-request')
      op = { op: 'set', path: [...path, 'enabled'], value: body.enabled }
    } else {
      validateConfig(config)
      op = { op: 'set', path, value: config }
    }
  }
  signal.throwIfAborted()
  await native(() => ctx.settings.mutate(NAMESPACE, [op], revision), 'mcp-config-rejected')
  return { name }
}

async function native(run, code) {
  try {
    return await run()
  } catch (error) {
    if (error?.code === 'SETTINGS_CONFLICT') throw new RequestError(409, 'conflict')
    const detail = error instanceof Error ? error.message.slice(0, 600) : undefined
    throw new RequestError(422, code, detail)
  }
}
