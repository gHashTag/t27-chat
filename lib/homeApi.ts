// One question to the route of the course helper: POST CHAT_ROUTE, JSON or NDJSON back. The free tier only; the limits
// are the route's own. Anything but an answer is null: the page then speaks with the words of the site.
import { chatConfig } from '../src/config'
import * as G from './courseChat.gen'
import { TIMEOUT_MS } from './homeChat.gen'

// The route knows one course by name and answers no other.
export async function ask(message: string, title: string, turn: number, outer?: AbortSignal): Promise<string | null> {
  if (chatConfig.offline) return null
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), TIMEOUT_MS), stop = () => ctl.abort()
  outer?.addEventListener('abort', stop)
  try {
    const r = await fetch(chatConfig.apiBase + G.CHAT_ROUTE, { method: 'POST', credentials: 'omit', headers: { 'content-type': 'application/json' }, signal: ctl.signal,
      body: JSON.stringify({ course: 'vibecoding', lesson: 'home', title: title.slice(0, G.CHAT_TITLE_MAX), message, turn }) })
    if (!r.ok) return null
    const lines = (await r.text()).split('\n').map((x) => x.trim()).filter(Boolean).map((x) => { try { return JSON.parse(x) as Record<string, unknown> } catch { return {} } })
    if (lines.some((x) => x.ok === false)) return null
    const text = lines.map((x) => (typeof x.answer === 'string' ? x.answer : typeof x.delta === 'string' ? x.delta : '')).join('').trim()
    return text || null
  } catch { return null } finally { clearTimeout(timer); outer?.removeEventListener('abort', stop) }
}
