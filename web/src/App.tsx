import { useMemo, useState } from 'react'
import { createApi } from './api/client'
import { mockApi } from './api/mock'
import { RATING_LABEL, TAGS, TAG_LABEL } from './api/types'
import { formatDateTime } from './dates'
import { useMood } from './useMood'

type Mode = 'mock' | 'real'

interface Config {
  mode: Mode
  baseUrl: string
  token: string
}

const CFG_KEY = 'emi.cfg.v1'
const DEFAULT_CFG: Config = { mode: 'mock', baseUrl: '/api/v1', token: '' }
const WEEKDAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']

function loadConfig(): Config {
  // Drop any token retained by earlier builds. Real credentials live only in memory.
  try { localStorage.removeItem(CFG_KEY) } catch { /* storage may be disabled */ }
  return DEFAULT_CFG
}

export default function App() {
  const [cfg, setCfg] = useState<Config>(loadConfig)
  const [draft, setDraft] = useState<Config>(cfg)
  const [showSettings, setShowSettings] = useState(false)

  const api = useMemo(
    () => (cfg.mode === 'mock' ? { ...mockApi } : createApi({ baseUrl: cfg.baseUrl, token: cfg.token })),
    [cfg],
  )

  const {
    weekStart, weekEnd, isCurrentWeek, consented, week, entries, rating, setRating,
    tags, toggleTag, busy, loading, error, toast, changeWeek, refresh, grant, revoke,
    submitCheckIn, removeEntry, resetSession,
  } = useMood(api)

  function applyConfig() {
    if (busy) return
    const next = draft.mode === 'mock' ? { ...DEFAULT_CFG } : {
      ...draft, baseUrl: draft.baseUrl.trim() || '/api/v1',
      token: draft.token.trim().replace(/^Bearer\s+/i, ''),
    }
    resetSession()
    setDraft(next)
    setCfg(next)
    setShowSettings(false)
  }

  return (
    <div className="page">
      <header className="topbar">
        <div className="brand">
          <span className="brand-dot" aria-hidden />
          <div>
            <h1>轻舟</h1>
            <p>情绪自评 · 周报</p>
          </div>
        </div>
        <div className="topbar-right">
          <span className={`badge ${cfg.mode === 'mock' ? 'badge-mock' : 'badge-real'}`}>
            {cfg.mode === 'mock' ? '本地演示' : '真实后端'}
          </span>
          <button
            type="button"
            className="ghost"
            aria-expanded={showSettings}
            onClick={() => {
              setDraft(cfg)
              setShowSettings((v) => !v)
            }}
          >
            连接设置
          </button>
        </div>
      </header>

      {showSettings && (
        <section className="card settings">
          <h2>连接设置</h2>
          <div className="field">
            <span className="label">数据来源</span>
            <div className="segmented" role="radiogroup" aria-label="数据来源">
              <button
                type="button"
                role="radio"
                aria-checked={draft.mode === 'mock'}
                className={draft.mode === 'mock' ? 'active' : ''}
                onClick={() => setDraft({ ...draft, mode: 'mock' })}
              >
                本地演示（无需后端）
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={draft.mode === 'real'}
                className={draft.mode === 'real' ? 'active' : ''}
                onClick={() => setDraft({ ...draft, mode: 'real' })}
              >
                真实后端
              </button>
            </div>
          </div>
          {draft.mode === 'real' && (
            <>
              <label className="field">
                <span className="label">接口地址</span>
                <input
                  value={draft.baseUrl}
                  onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
                  placeholder="/api/v1"
                  autoComplete="off"
                />
                <span className="hint">开发环境由 Vite 代理到 127.0.0.1:8080；生产环境同域转发。</span>
              </label>
              <label className="field">
                <span className="label">访问令牌（JWT）</span>
                <textarea
                  value={draft.token}
                  onChange={(e) => setDraft({ ...draft, token: e.target.value })}
                  placeholder="粘贴由签发方签发的 Bearer Token"
                  rows={3}
                  spellCheck={false}
                />
                <span className="hint">令牌仅保存在页面内存中，刷新即清除。请核对服务地址。</span>
              </label>
            </>
          )}
          <div className="actions">
            <button type="button" className="primary" disabled={busy || (draft.mode === 'real' && !draft.token.trim())} onClick={applyConfig}>
              保存并应用
            </button>
            <button type="button" className="ghost" onClick={() => { setDraft(cfg); setShowSettings(false) }}>
              取消
            </button>
          </div>
        </section>
      )}

      {error && (
        <div className="banner banner-error" role="alert">
          {error} <button className="ghost" type="button" disabled={busy || loading} onClick={() => void refresh()}>重试读取</button>
        </div>
      )}

      {consented === null && !error && <div className="card muted-card">正在加载…</div>}

      {consented === false && (
        <section className="card consent">
          <h2>开启情绪记录</h2>
          <p>
            情绪打卡与周报只记录你主动填写的自评（评分与标签），用于生成个人情绪时间线。演示数据保存在当前浏览器，请勿填写真实隐私信息，可随时撤销授权；撤销后停止读取与新增，历史记录保留且仍可删除。
          </p>
          <p className="hint">本页只做自评统计，不提供诊断或治疗建议。</p>
          <button type="button" className="primary" disabled={busy || loading} onClick={grant}>
            {busy ? '处理中…' : '同意并开启'}
          </button>
        </section>
      )}

      {consented === true && (
        <>
          <section className="card">
            <div className="card-head">
              <h2>今天感觉怎么样？</h2>
              {loading && <span className="hint">同步中…</span>}
            </div>

            <div className="rating" role="radiogroup" aria-label="心情评分">
              {RATING_LABEL.map((label, i) => {
                const value = i + 1
                const active = rating === value
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`rating-item ${active ? 'active' : ''}`}
                    disabled={busy || loading} onClick={() => setRating(value)}
                  >
                    <span className="rating-num">{value}</span>
                    <span className="rating-label">{label}</span>
                  </button>
                )
              })}
            </div>

            <div className="tags" role="group" aria-label="情绪标签">
              {TAGS.map((tag) => {
                const active = tags.includes(tag)
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={active}
                    className={`chip ${active ? 'active' : ''}`}
                    disabled={busy || loading} onClick={() => toggleTag(tag)}
                  >
                    {TAG_LABEL[tag]}
                  </button>
                )
              })}
            </div>

            <div className="actions">
              <button
                type="button"
                className="primary"
                disabled={busy || loading || rating === null || tags.length === 0}
                onClick={submitCheckIn}
              >
                {busy ? '提交中…' : '记录一下'}
              </button>
              {rating !== null && <span className="hint">将记为能量 {(rating - 1) * 25}</span>}
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <h2>情绪周报</h2>
              <div className="week-nav">
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="上一周" disabled={busy || loading}
                  onClick={() => changeWeek(-7)}
                >
                  ‹
                </button>
                <span className="week-range">
                  {weekStart.slice(5)} ~ {weekEnd.slice(5)}
                </span>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="下一周"
                  disabled={busy || loading || isCurrentWeek}
                  onClick={() => changeWeek(7)}
                >
                  ›
                </button>
              </div>
            </div>

            {week && (
              <>
                <div className="week-summary">
                  <span>
                    {isCurrentWeek ? '本周记录' : '所选周记录'} <strong>{week.count}</strong> 条
                  </span>
                  <span className="hint">柱高 = 当日平均能量（0–100），空日显示 —</span>
                </div>
                <div className="bars" role="img" aria-label="所选周每日平均能量柱状图">
                  {week.days.map((day, i) => {
                    const value = day.meanEnergy
                    const pct = value === null ? 0 : Math.max(4, Math.round(value))
                    return (
                      <div className="bar-col" key={day.date}>
                        <span className="bar-value">{value === null ? '—' : Math.round(value)}</span>
                        <div className="bar-track">
                          <div
                            className={`bar-fill ${value === null ? 'empty' : ''}`}
                            style={{ height: `${value === null ? 0 : pct}%` }}
                          />
                        </div>
                        <span className="bar-day">{WEEKDAYS[i]}</span>
                        <span className="bar-date">{day.date.slice(5)}</span>
                        <span className="bar-count">{day.count > 0 ? `${day.count} 条` : '\u00a0'}</span>
                      </div>
                    )
                  })}
                </div>
                {week.count === 0 && <p className="empty">这一周还没有记录，从上面打卡开始吧。</p>}
              </>
            )}
          </section>

          <section className="card">
            <div className="card-head">
              <h2>{isCurrentWeek ? '本周记录' : '所选周记录'}</h2>
              <span className="hint">{entries.length} 条</span>
            </div>
            {entries.length === 0 ? (
              <p className="empty">暂无记录。</p>
            ) : (
              <ul className="records">
                {[...entries].reverse().map((entry) => (
                  <li key={entry.id} className="record">
                    <div className="record-main">
                      <span className="energy" title="能量值">
                        {entry.energy}
                      </span>
                      <div>
                        <div className="record-tags">
                          {entry.tags.map((t) => (
                            <span key={t} className="tag-pill">
                              {TAG_LABEL[t]}
                            </span>
                          ))}
                        </div>
                        <span className="record-time">{formatDateTime(entry.createdAt)}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="danger-link"
                      disabled={busy || loading}
                      onClick={() => removeEntry(entry.id)}
                    >
                      删除
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="footer-actions">
            <button type="button" className="danger-ghost" disabled={busy || loading} onClick={revoke}>
              撤销情绪数据授权
            </button>
            <span className="hint">撤销后停止读取与新增，历史数据保留。</span>
          </div>
        </>
      )}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  )
}
