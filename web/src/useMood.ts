import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError, describeError, type EmiApi, type Entry, type Tag, type Week } from './api/types'
import { addDays, mondayOf, todayShanghai } from './dates'

export function useMood(api: EmiApi) {
  const [weekStart, setWeekStart] = useState(() => mondayOf(todayShanghai()))
  const [consented, setConsented] = useState<boolean | null>(null)
  const [week, setWeek] = useState<Week | null>(null)
  const [entries, setEntries] = useState<Entry[]>([])

  const [rating, setRating] = useState<number | null>(null)
  const [tags, setTags] = useState<Tag[]>([])
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')


  const sequence = useRef(0)
  const writing = useRef(false)
  const thisMonday = mondayOf(todayShanghai())

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 2400)
    return () => window.clearTimeout(timer)
  }, [toast])

  const clear = useCallback(() => {
    setWeek(null)
    setEntries([])
  }, [])

  const fail = useCallback((err: unknown) => {
    clear()
    const denied = err instanceof ApiError && err.status === 403
    setConsented(denied ? false : null)
    setError(denied ? '' : describeError(err))
  }, [clear])

  const refresh = useCallback(async () => {
    const task = ++sequence.current
    setLoading(true)
    setError('')
    try {
      const [report, list] = await Promise.all([
        api.getWeekly(weekStart),
        api.listCheckIns(weekStart, addDays(weekStart, 7)),
      ])
      if (task !== sequence.current) return
      setWeek(report)
      setEntries(list)
      setConsented(true)
    } catch (err) {
      if (task === sequence.current) fail(err)
    } finally {
      if (task === sequence.current) setLoading(false)
    }
  }, [api, weekStart, fail])

  useEffect(() => {
    void refresh()
    return () => { sequence.current++ }
  }, [refresh])

  function resetSession() {
    sequence.current++
    clear()
    setConsented(null)
    setRating(null)
    setTags([])
    setToast('')
    setError('')
    setWeekStart(mondayOf(todayShanghai()))
  }

  async function run(action: () => Promise<void>, message?: string) {
    if (writing.current || loading) return
    writing.current = true
    setBusy(true)
    setError('')
    try {
      await action()
      if (message) setToast(message)
      await refresh()
    } catch (err) {
      if (err instanceof ApiError && (err.status === 403 || err.status === 401)) fail(err)
      else setError(describeError(err))
    } finally {
      writing.current = false
      setBusy(false)
    }
  }

  function grant() {
    void run(() => api.grantConsent(), '已开启情绪记录')
  }

  function revoke() {
    if (!window.confirm('撤销后将停止读取和新增，原有记录仍会保留。确认撤销？')) return
    void run(async () => {
      await api.revokeConsent()
      clear()
      setRating(null)
      setTags([])
      setConsented(false)
    }, '已撤销授权')
  }

  function submitCheckIn() {
    if (rating === null || !tags.length) return
    const score = rating
    void run(async () => {
      const entry = await api.createCheckIn(score, [...tags])
      setRating(null)
      setTags([])
      setToast(`已记录 · 能量 ${entry.energy}`)
    })
  }

  function removeEntry(id: string) {
    if (window.confirm('永久删除这条打卡记录？')) void run(() => api.deleteCheckIn(id), '已删除该条记录')
  }

  function toggleTag(tag: Tag) {
    setTags(cur => cur.includes(tag) ? cur.filter(t => t !== tag) : [...cur, tag])
  }

  function changeWeek(offset: -7 | 7) {
    const next = addDays(weekStart, offset)
    if (busy || next > thisMonday) return
    sequence.current++
    clear()
    setWeekStart(next)
  }

  return {
    weekStart, weekEnd: addDays(weekStart, 6), isCurrentWeek: weekStart === thisMonday,
    consented, week, entries, rating, setRating, tags, toggleTag, busy, loading,
    error, toast, changeWeek, refresh, grant, revoke, submitCheckIn, removeEntry, resetSession,
  }
}
