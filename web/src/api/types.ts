export type Tag = 'HAPPY' | 'CALM' | 'ANXIOUS' | 'SAD' | 'TIRED' | 'ANGRY'

export const TAGS: Tag[] = ['HAPPY', 'CALM', 'ANXIOUS', 'SAD', 'TIRED', 'ANGRY']

export const TAG_LABEL: Record<Tag, string> = {
  HAPPY: '开心',
  CALM: '平静',
  ANXIOUS: '焦虑',
  SAD: '难过',
  TIRED: '疲惫',
  ANGRY: '生气',
}

/** 与服务端 Mood.energy 一致：1–5 分线性映射为 0/25/50/75/100。 */
export const RATING_LABEL = ['很糟', '低落', '一般', '不错', '很好'] as const

export interface Entry {
  id: string
  energy: number
  tags: Tag[]
  createdAt: string
}

export interface Day {
  date: string
  count: number
  meanEnergy: number | null
}

export interface Week {
  start: string
  count: number
  days: Day[]
}

export interface ApiConfig {
  baseUrl: string
  token: string
}

/** 真实后端与本地演示共用同一套接口，组件不关心数据来自哪里。 */
export interface EmiApi {
  grantConsent(): Promise<void>
  revokeConsent(): Promise<void>
  createCheckIn(rating: number, tags: Tag[]): Promise<Entry>
  listCheckIns(from: string, until: string): Promise<Entry[]>
  deleteCheckIn(id: string): Promise<void>
  getWeekly(start: string): Promise<Week>
}

export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
    this.name = 'ApiError'
  }
}

export function describeError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401) return '登录凭证无效或已过期，请在「连接设置」中更新令牌。'
    if (err.status === 403) return '尚未授权情绪数据，请先同意授权。'
    if (err.status === 404) return '记录不存在或不属于当前用户。'
    if (err.status === 400) return '请求参数不合法（评分 1–5、至少一个标签、日期范围不超过 31 天）。'
    return `请求失败（${err.status}）`
  }
  if (err instanceof TypeError) return '无法连接服务端，请检查后端是否启动、地址是否正确。'
  return err instanceof Error ? err.message : '未知错误'
}
