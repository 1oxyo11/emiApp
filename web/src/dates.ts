const SHANGHAI_DATE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** ISO 时间戳 → Asia/Shanghai 自然日 YYYY-MM-DD（与服务端 Mood.ZONE 一致）。 */
export function shanghaiDate(iso: string): string {
  return SHANGHAI_DATE.format(new Date(iso))
}

export function todayShanghai(): string {
  return shanghaiDate(new Date().toISOString())
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** 所在周的周一（与 GET /weekly 的 start 要求一致）。 */
export function mondayOf(date: string): string {
  const d = new Date(`${date}T00:00:00Z`)
  const offset = (d.getUTCDay() + 6) % 7
  return addDays(date, -offset)
}

const TIME_FMT = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

export function formatDateTime(iso: string): string {
  return TIME_FMT.format(new Date(iso)).replace(/\//g, '-')
}
