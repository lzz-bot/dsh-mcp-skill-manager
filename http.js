/** Owner-only Connection Fetch routes share a small JSON error format. */
export class RequestError extends Error {
  constructor(status, code, detail) {
    super(detail ?? code)
    this.status = status
    this.code = code
    this.detail = detail
  }
}

export function json(payload, status = 200) {
  return Response.json(payload, { status, headers: { 'cache-control': 'no-store' } })
}

export function isRecord(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

/** Read at most the feature's limit. The Connection bridge closes an unread HTTP request. */
export async function boundedBody(request, limit, signal) {
  if (Number(request.headers.get('content-length')) > limit) throw new RequestError(413, 'too-large')
  if (request.body === null) throw new RequestError(400, 'invalid-request')
  signal.throwIfAborted()
  const reader = request.body.getReader()
  // Releasing rejects a pending read and leaves the Connection bridge in charge of closing the HTTP request.
  const onAbort = () => reader.releaseLock()
  signal.addEventListener('abort', onAbort, { once: true })
  const chunks = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      signal.throwIfAborted()
      if (done) break
      size += value.byteLength
      if (size > limit) throw new RequestError(413, 'too-large')
      chunks.push(value)
    }
    return Buffer.concat(chunks, size)
  } catch (error) {
    signal.throwIfAborted()
    throw error
  } finally {
    signal.removeEventListener('abort', onAbort)
    reader.releaseLock()
  }
}

export async function readJson(request, signal) {
  const type = request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase()
  if (type !== 'application/json') throw new RequestError(415, 'invalid-request')
  const bytes = await boundedBody(request, 512 * 1024, signal)
  let body
  try {
    body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  } catch (_error) {
    throw new RequestError(400, 'invalid-json')
  }
  if (!isRecord(body)) throw new RequestError(400, 'invalid-request')
  return body
}

/** Fetch route registration is owned by the plugin fiber. Connection admits only owner peers. */
export function route(ctx, lifetime, path, methods, handler) {
  ctx.effect(() => ctx.connection.fetch.register({
    path: `/api/mcp-skill-manager/${path}`,
    methods,
    requestBody: methods.includes('GET') ? 'buffered' : 'streaming',
    async fetch(request) {
      if (lifetime.aborted) return json({ code: 'unavailable' }, 503)
      const signal = AbortSignal.any([lifetime, request.signal])
      try {
        return json(await handler(request, signal))
      } catch (error) {
        if (error instanceof RequestError) return json({ code: error.code, detail: error.detail }, error.status)
        if (signal.aborted) return json({ code: 'unavailable' }, 503)
        ctx.logger.warn('mcp-skill-manager %s failed: %s', path, error instanceof Error ? error.code ?? error.name : 'unknown error')
        return json({ code: 'operation-failed' }, 500)
      }
    },
  }), `mcp-skill-manager: ${path}`)
}
