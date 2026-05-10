import { useState } from 'react'

const TONES = [
  { id: 'professional', label: 'Professional' },
  { id: 'friendly',     label: 'Friendly' },
  { id: 'formal',       label: 'Formal' },
  { id: 'persuasive',   label: 'Persuasive' },
  { id: 'apologetic',   label: 'Apologetic' },
  { id: 'follow-up',    label: 'Follow-up' },
]

const FREE_LIMIT = 5
const STORAGE_KEY = 'maildraft_usage'

function getUsage(): { count: number; date: string } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { count: 0, date: new Date().toDateString() }
    return JSON.parse(raw)
  } catch { return { count: 0, date: new Date().toDateString() } }
}

function saveUsage(count: number) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ count, date: new Date().toDateString() }))
}

function getRemainingDrafts(): number {
  const usage = getUsage()
  if (usage.date !== new Date().toDateString()) return FREE_LIMIT
  return Math.max(0, FREE_LIMIT - usage.count)
}

function incrementUsage() {
  const usage = getUsage()
  const today = new Date().toDateString()
  const count = usage.date === today ? usage.count + 1 : 1
  saveUsage(count)
}

export default function App() {
  const [idea, setIdea] = useState('')
  const [recipient, setRecipient] = useState('')
  const [tone, setTone] = useState('professional')
  const [result, setResult] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [remaining, setRemaining] = useState(getRemainingDrafts)
  const [showPaywall, setShowPaywall] = useState(false)

  const handleDraft = async () => {
    if (!idea.trim()) { setError('Please describe what your email is about.'); return }
    if (remaining <= 0) { setShowPaywall(true); return }

    setError('')
    setResult('')
    setLoading(true)

    const prompt = `Write a ${tone} email${recipient ? ` to ${recipient}` : ''}.

The email is about: ${idea}

Write ONLY the email itself — subject line first, then a blank line, then the email body. No extra commentary. No "Here is your email:" preamble. Just the email.`

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 30000)

    try {
      const response = await fetch('/api/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model: 'claude-opus-4-6',
          max_tokens: 1000,
          messages: [{ role: 'user', content: prompt }],
        }),
      })

      clearTimeout(timeout)
      if (!response.ok) throw new Error('API error')

      const data = await response.json()
      const text = data.content?.[0]?.text
      if (!text) throw new Error('Empty response')

      setResult(text)
      incrementUsage()
      setRemaining(getRemainingDrafts())
    } catch (err: any) {
      clearTimeout(timeout)
      setError(err.name === 'AbortError'
        ? 'Request timed out. Please try again.'
        : 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(result)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleClear = () => {
    setResult('')
    setIdea('')
    setRecipient('')
    setTone('professional')
    setError('')
  }

  return (
    <div style={s.root}>
      {/* Header */}
      <header style={s.header}>
        <div style={s.logo}>
          <div style={s.logoIcon}>M</div>
          <span style={s.logoText}>MailDraft <span style={s.logoAI}>AI</span></span>
        </div>
        <div style={s.usagePill}>
          <span style={{ color: remaining > 1 ? '#16a34a' : '#dc2626' }}>●</span>
          &nbsp;{remaining} free draft{remaining !== 1 ? 's' : ''} left today
        </div>
      </header>

      <main style={s.main}>
        {/* Hero */}
        <div style={s.hero}>
          <h1 style={s.h1}>Write better emails.<br />In seconds.</h1>
          <p style={s.sub}>Describe what you need to say — MailDraft AI writes the perfect email for you.</p>
        </div>

        {/* Form */}
        <div style={s.card}>
          <div style={s.field}>
            <label style={s.label}>What is your email about? <span style={s.req}>*</span></label>
            <textarea
              value={idea}
              onChange={e => setIdea(e.target.value)}
              placeholder="e.g. Following up on a job application I sent last week, asking for an update politely"
              style={s.textarea}
              rows={3}
            />
          </div>

          <div style={s.row2}>
            <div style={{ ...s.field, flex: 1 }}>
              <label style={s.label}>Who are you writing to? <span style={s.opt}>(optional)</span></label>
              <input
                type="text"
                value={recipient}
                onChange={e => setRecipient(e.target.value)}
                placeholder="e.g. My manager, a client, HR team"
                style={s.input}
              />
            </div>

            <div style={s.field}>
              <label style={s.label}>Tone</label>
              <div style={s.toneGrid}>
                {TONES.map(t => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTone(t.id)}
                    style={{ ...s.toneBtn, ...(tone === t.id ? s.toneBtnActive : {}) }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {error && <p style={s.error}>{error}</p>}

          <button
            type="button"
            onClick={handleDraft}
            disabled={loading}
            style={{ ...s.btn, opacity: loading ? 0.7 : 1 }}
          >
            {loading
              ? <><span style={s.spinner} /> Drafting your email...</>
              : '✉ Draft my email'}
          </button>
        </div>

        {/* Result */}
        {result && (
          <div style={s.resultCard} className="fade-in">
            <div style={s.resultHeader}>
              <span style={s.resultTitle}>Your email is ready</span>
              <div style={s.resultActions}>
                <button type="button" onClick={handleCopy} style={s.copyBtn}>
                  {copied ? '✓ Copied!' : 'Copy'}
                </button>
                <button type="button" onClick={handleClear} style={s.clearBtn}>
                  New draft
                </button>
              </div>
            </div>
            <pre style={s.resultText}>{result}</pre>
          </div>
        )}

        {/* Paywall */}
        {showPaywall && (
          <div style={s.overlay}>
            <div style={s.modal} className="fade-in">
              <div style={s.modalIcon}>✉</div>
              <h2 style={s.modalTitle}>You've used your 5 free drafts today</h2>
              <p style={s.modalSub}>Upgrade to Pro for unlimited email drafts, priority speed, and more tones.</p>
              <div style={s.modalPlans}>
                <div style={s.plan}>
                  <div style={s.planName}>Free</div>
                  <div style={s.planPrice}>$0</div>
                  <div style={s.planDetail}>5 drafts / day</div>
                </div>
                <div style={{ ...s.plan, ...s.planPro }}>
                  <div style={s.planName}>Pro</div>
                  <div style={{ ...s.planPrice, color: '#2563eb' }}>$7<span style={{ fontSize: 14, fontWeight: 400 }}>/mo</span></div>
                  <div style={s.planDetail}>Unlimited drafts</div>
                </div>
              </div>
              <button type="button" style={s.upgradeBtn}>Upgrade to Pro — $7/month</button>
              <button type="button" style={s.dismissBtn} onClick={() => setShowPaywall(false)}>
                Come back tomorrow
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer style={s.footer}>
        <p>MailDraft AI · Write emails in seconds · <span style={{ color: '#2563eb' }}>Powered by Claude</span></p>
      </footer>
    </div>
  )
}

const s: Record<string, React.CSSProperties> = {
  root: { minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#f8fafc' },

  header: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '16px 32px', background: '#fff', borderBottom: '1px solid #e2e8f0',
    position: 'sticky', top: 0, zIndex: 10,
  },
  logo: { display: 'flex', alignItems: 'center', gap: 10 },
  logoIcon: {
    width: 32, height: 32, borderRadius: 8, background: '#2563eb',
    color: '#fff', fontWeight: 700, fontSize: 16,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  logoText: { fontWeight: 600, fontSize: 17, color: '#0f172a' },
  logoAI: { color: '#2563eb' },
  usagePill: {
    fontSize: 13, color: '#64748b', background: '#f1f5f9',
    padding: '6px 14px', borderRadius: 20, border: '1px solid #e2e8f0',
  },

  main: {
    flex: 1, maxWidth: 760, width: '100%', margin: '0 auto',
    padding: '48px 24px 64px',
  },
  hero: { textAlign: 'center', marginBottom: 40 },
  h1: { fontSize: 42, fontWeight: 600, lineHeight: 1.2, color: '#0f172a', marginBottom: 14 },
  sub: { fontSize: 18, color: '#64748b', fontWeight: 300, lineHeight: 1.6 },

  card: {
    background: '#fff', borderRadius: 16, padding: 32,
    border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: 24,
    boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
  },
  field: { display: 'flex', flexDirection: 'column', gap: 8 },
  label: { fontSize: 14, fontWeight: 500, color: '#374151' },
  req: { color: '#dc2626' },
  opt: { color: '#94a3b8', fontWeight: 400 },
  textarea: {
    border: '1px solid #e2e8f0', borderRadius: 10, padding: '12px 14px',
    fontSize: 15, color: '#0f172a', resize: 'vertical', outline: 'none',
    lineHeight: 1.6, transition: 'border-color 0.2s', minHeight: 80,
  },
  input: {
    border: '1px solid #e2e8f0', borderRadius: 10, padding: '11px 14px',
    fontSize: 15, color: '#0f172a', outline: 'none', transition: 'border-color 0.2s',
  },
  row2: { display: 'flex', flexDirection: 'column', gap: 24 },
  toneGrid: { display: 'flex', flexWrap: 'wrap', gap: 8 },
  toneBtn: {
    padding: '7px 16px', borderRadius: 8, border: '1px solid #e2e8f0',
    background: '#f8fafc', color: '#475569', fontSize: 13, fontWeight: 500,
    cursor: 'pointer', transition: 'all 0.15s',
  },
  toneBtnActive: {
    background: '#eff6ff', borderColor: '#2563eb', color: '#2563eb',
  },
  error: { fontSize: 14, color: '#dc2626', background: '#fef2f2', padding: '10px 14px', borderRadius: 8 },
  btn: {
    background: '#2563eb', color: '#fff', border: 'none', borderRadius: 10,
    padding: '14px 24px', fontSize: 16, fontWeight: 600, cursor: 'pointer',
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
    transition: 'background 0.2s',
  },
  spinner: {
    width: 16, height: 16, border: '2px solid rgba(255,255,255,0.3)',
    borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 0.7s linear infinite',
    display: 'inline-block',
  },

  resultCard: {
    marginTop: 24, background: '#fff', borderRadius: 16, border: '1px solid #e2e8f0',
    overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
  },
  resultHeader: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '16px 24px', borderBottom: '1px solid #f1f5f9', background: '#f8fafc',
  },
  resultTitle: { fontWeight: 600, fontSize: 14, color: '#0f172a' },
  resultActions: { display: 'flex', gap: 8 },
  copyBtn: {
    padding: '7px 16px', borderRadius: 8, border: '1px solid #2563eb',
    background: '#eff6ff', color: '#2563eb', fontSize: 13, fontWeight: 500, cursor: 'pointer',
  },
  clearBtn: {
    padding: '7px 16px', borderRadius: 8, border: '1px solid #e2e8f0',
    background: '#fff', color: '#64748b', fontSize: 13, fontWeight: 500, cursor: 'pointer',
  },
  resultText: {
    padding: 24, fontSize: 15, lineHeight: 1.8, color: '#1e293b',
    whiteSpace: 'pre-wrap', fontFamily: 'Inter, sans-serif',
  },

  overlay: {
    position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    zIndex: 100, padding: 24,
  },
  modal: {
    background: '#fff', borderRadius: 20, padding: 40, maxWidth: 440,
    width: '100%', textAlign: 'center', boxShadow: '0 20px 60px rgba(0,0,0,0.2)',
  },
  modalIcon: { fontSize: 40, marginBottom: 16 },
  modalTitle: { fontSize: 22, fontWeight: 600, color: '#0f172a', marginBottom: 10 },
  modalSub: { fontSize: 15, color: '#64748b', lineHeight: 1.6, marginBottom: 28 },
  modalPlans: { display: 'flex', gap: 16, marginBottom: 24 },
  plan: {
    flex: 1, border: '1px solid #e2e8f0', borderRadius: 12, padding: '20px 16px', textAlign: 'center',
  },
  planPro: { border: '2px solid #2563eb', background: '#eff6ff' },
  planName: { fontSize: 13, fontWeight: 600, color: '#64748b', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.05em' },
  planPrice: { fontSize: 28, fontWeight: 700, color: '#0f172a', marginBottom: 4 },
  planDetail: { fontSize: 13, color: '#94a3b8' },
  upgradeBtn: {
    width: '100%', background: '#2563eb', color: '#fff', border: 'none',
    borderRadius: 10, padding: '14px 24px', fontSize: 15, fontWeight: 600,
    cursor: 'pointer', marginBottom: 12,
  },
  dismissBtn: {
    width: '100%', background: 'none', color: '#94a3b8', border: 'none',
    fontSize: 14, cursor: 'pointer', padding: '8px',
  },

  footer: {
    textAlign: 'center', padding: '24px', fontSize: 13, color: '#94a3b8',
    borderTop: '1px solid #e2e8f0', background: '#fff',
  },
}
