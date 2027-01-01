import { ApiError, type ApiConfig, type EmiApi, type Entry, type Tag, type Week } from './types'

async function request<T>(cfg: ApiConfig, path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(cfg.baseUrl.replace(/\/$/, '') + path, {
    ...init,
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
