import { ApiError, type ApiConfig, type EmiApi, type Entry, type Tag, type Week } from './types.ts'

async function request<T>(cfg: ApiConfig, path: string, init?: RequestInit): Promise<T> {
  if (!cfg.token.trim()) throw new ApiError(401, 'Missing token')
  const base = new URL(cfg.baseUrl, window.location.origin)
  if (base.origin !== window.location.origin && base.protocol !== 'https:' &&
      !(base.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname))) {
    throw new Error('请使用同源路径、HTTPS 地址或本机开发服务。')
  }
  const res = await fetch(base.href.replace(/\/$/, '') + path, {
    ...init,
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${cfg.token}`,
      ...init?.headers,
    },
  })
  if (res.status === 204) return undefined as T
  if (!res.ok) throw new ApiError(res.status, res.statusText)
  return (await res.json()) as T
}

export function createApi(cfg: ApiConfig): EmiApi {
  return {
    grantConsent: () => request<void>(cfg, '/consents/emotion', { method: 'PUT' }),

    revokeConsent: () => request<void>(cfg, '/consents/emotion', { method: 'DELETE' }),

    createCheckIn: (rating: number, tags: Tag[]) =>
      request<Entry>(cfg, '/check-ins', {
        method: 'POST',
        body: JSON.stringify({ rating, tags }),
      }),

    listCheckIns: (from: string, until: string) =>
      request<Entry[]>(cfg, `/check-ins?from=${encodeURIComponent(from)}&until=${encodeURIComponent(until)}`),

    deleteCheckIn: (id: string) =>
      request<void>(cfg, `/check-ins/${encodeURIComponent(id)}`, { method: 'DELETE' }),

    getWeekly: (start: string) => request<Week>(cfg, `/weekly?start=${encodeURIComponent(start)}`),
  }
}
