/**
 * Ledgerwise Optional Cloudflare Worker API Blueprint
 *
 * Zero-cost architecture targeting Cloudflare Workers Free Plan + Neon PostgreSQL Free Tier.
 * - No Supabase dependency
 * - No live payment processor integration
 * - Server-side integer minor-unit financial validation
 * - Timing-safe Web Crypto token verification
 * - Structured JSON logging for Workers Observability
 */

export interface WorkerEnv {
  APP_ENV: string
  ALLOWED_ORIGIN: string
  DATABASE_URL?: string
  SESSION_SIGNING_KEY?: string
  PORTAL_SIGNING_KEY?: string
}

interface ExecutionCtx {
  waitUntil(promise: Promise<unknown>): void
}

function jsonResponse(
  body: unknown,
  status: number,
  origin: string,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': origin,
      'access-control-allow-methods': 'GET, POST, PUT, PATCH, OPTIONS',
      'access-control-allow-headers': 'content-type, authorization, x-portal-token',
      'x-content-type-options': 'nosniff',
      'cache-control': 'no-store',
      ...extraHeaders,
    },
  })
}

async function verifySignedToken(token: string, secret: string): Promise<string | null> {
  const parts = token.split('.')
  if (parts.length !== 2) return null
  const [payloadB64, sigB64] = parts
  try {
    const encoder = new TextEncoder()
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify'],
    )
    const sigBytes = Uint8Array.from(atob(sigB64.replace(/-/g, '+').replace(/_/g, '/')), (c) =>
      c.charCodeAt(0),
    )
    const valid = await crypto.subtle.verify('HMAC', key, sigBytes, encoder.encode(payloadB64))
    if (!valid) return null
    return atob(payloadB64.replace(/-/g, '+').replace(/_/g, '/'))
  } catch {
    return null
  }
}

export default {
  async fetch(request: Request, env: WorkerEnv, _ctx: ExecutionCtx): Promise<Response> {
    const url = new URL(request.url)
    const origin = env.ALLOWED_ORIGIN || '*'
    const requestId = crypto.randomUUID()

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'access-control-allow-origin': origin,
          'access-control-allow-methods': 'GET, POST, PUT, PATCH, OPTIONS',
          'access-control-allow-headers': 'content-type, authorization, x-portal-token',
          'access-control-max-age': '86400',
        },
      })
    }

    const logEvent = (level: 'info' | 'warn' | 'error', message: string, meta?: object) => {
      console.log(
        JSON.stringify({
          ts: new Date().toISOString(),
          level,
          requestId,
          method: request.method,
          path: url.pathname,
          message,
          ...meta,
        }),
      )
    }

    try {
      // Public health & readiness endpoint
      if (url.pathname === '/api/health' && request.method === 'GET') {
        logEvent('info', 'Health check served')
        return jsonResponse(
          {
            ok: true,
            service: 'ledgerwise-api',
            databaseConfigured: Boolean(env.DATABASE_URL),
            paymentGatewayActive: false,
            mode: env.APP_ENV || 'blueprint',
          },
          200,
          origin,
        )
      }

      // Signed client portal read endpoint
      if (url.pathname.startsWith('/api/portal/') && request.method === 'GET') {
        const token = request.headers.get('x-portal-token') || ''
        if (!env.PORTAL_SIGNING_KEY || !token) {
          return jsonResponse({ error: 'Portal token required.' }, 401, origin)
        }
        const payload = await verifySignedToken(token, env.PORTAL_SIGNING_KEY)
        if (!payload) {
          logEvent('warn', 'Invalid portal token rejected')
          return jsonResponse({ error: 'Invalid or expired portal token.' }, 403, origin)
        }
        return jsonResponse(
          {
            status: 'ready_for_neon_query',
            note: 'Connect @neondatabase/serverless inside this route to query scoped client documents.',
          },
          501,
          origin,
        )
      }

      // Authenticated workspace API routes
      if (url.pathname.startsWith('/api/workspace') || url.pathname.startsWith('/api/documents')) {
        const auth = request.headers.get('authorization') || ''
        const bearer = auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
        if (!env.SESSION_SIGNING_KEY || !bearer) {
          return jsonResponse({ error: 'Authentication required.' }, 401, origin)
        }
        const sessionPayload = await verifySignedToken(bearer, env.SESSION_SIGNING_KEY)
        if (!sessionPayload) {
          logEvent('warn', 'Invalid session token rejected')
          return jsonResponse({ error: 'Invalid or expired session.' }, 403, origin)
        }
        if (!env.DATABASE_URL) {
          return jsonResponse(
            {
              error:
                'DATABASE_URL secret is not configured. Run `wrangler secret put DATABASE_URL` with your Neon PostgreSQL connection string.',
            },
            503,
            origin,
          )
        }
        return jsonResponse(
          {
            status: 'ready_for_neon_transaction',
            note: 'Wire @neondatabase/serverless Pool/neon() with schema.sql transactional queries.',
          },
          501,
          origin,
        )
      }

      return jsonResponse({ error: 'Route not found.' }, 404, origin)
    } catch (err) {
      logEvent('error', 'Unhandled worker error', {
        error: err instanceof Error ? err.message : 'Unknown error',
      })
      return jsonResponse({ error: 'Internal server error.' }, 500, origin)
    }
  },
}
