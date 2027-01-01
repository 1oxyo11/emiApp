import { ApiError, type EmiApi, type Entry, type Tag, type Week } from './types.ts'
import { addDays, mondayOf, shanghaiDate } from '../dates.ts'

/**
 * 演示模式：不依赖后端与令牌，数据存 localStorage。
 * 规则与服务端一致：未授权返回 403；1–5 分映射 0/25/50/75/100；按 Asia/Shanghai 自然日聚合。
 */
const KEY = 'emi.mock.v1'

interface MockState {
  consented: boolean
  entries: Entry[]
}

function load(): MockState {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as MockState
  } catch {
    /* 忽略损坏数据 */
  }
  return { consented: false, entries: [] }
}

function save(state: MockState) {
  localStorage.setItem(KEY, JSON.stringify(state))
}

function guard(state: MockState) {
  if (!state.consented) throw new ApiError(403, 'Forbidden')
}

export const mockApi: EmiApi = {
  async grantConsent() {
    const s = load()
    s.consented = true
    save(s)
  },

  async revokeConsent() {
    const s = load()
    s.consented = false
    save(s)
  },

  async createCheckIn(rating: number, tags: Tag[]) {
    const s = load()
    guard(s)
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new ApiError(400, 'Bad Request')
    if (tags.length === 0) throw new ApiError(400, 'Bad Request')
    const entry: Entry = {
      id: crypto.randomUUID(),
      energy: (rating - 1) * 25,
      tags: [...tags],
      createdAt: new Date().toISOString(),
    }
    s.entries.push(entry)
    save(s)
    return entry
  },

  async listCheckIns(from: string, until: string) {
    const s = load()
    guard(s)
    if (until <= from || until > addDays(from, 31)) throw new ApiError(400, "Bad Request")
    return s.entries
      .filter((e) => {
        const d = shanghaiDate(e.createdAt)
        return d >= from && d < until
      })
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  },

  async deleteCheckIn(id: string) {
    const s = load()
    // 与真实后端一致：撤销授权后仍允许删除本人记录。
    const before = s.entries.length
    s.entries = s.entries.filter((e) => e.id !== id)
    if (s.entries.length === before) throw new ApiError(404, 'Not Found')
    save(s)
  },

  async getWeekly(start: string): Promise<Week> {
    const s = load()
    guard(s)
    if (mondayOf(start) !== start) throw new ApiError(400, "Bad Request")
    const days = Array.from({ length: 7 }, (_, i) => {
      const date = addDays(start, i)
      const scores = s.entries.filter((e) => shanghaiDate(e.createdAt) === date).map((e) => e.energy)
      const meanEnergy = scores.length === 0 ? null : scores.reduce((a, b) => a + b, 0) / scores.length
      return { date, count: scores.length, meanEnergy }
    })
    return { start, count: days.reduce((a, d) => a + d.count, 0), days }
  },
}
