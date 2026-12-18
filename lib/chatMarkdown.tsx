// Markdown-lite for chat bubbles: bold, italic, inline code, fenced code,
// lists, headings, rules, links. Answers arrive as LLM markdown ("**слово**")
// and must render as formatting, never as literal asterisks.
//
// Safety: output is React elements built from string children — React escapes
// text nodes, so no HTML (and no <script>/onerror=) can be injected; there is
// no dangerouslySetInnerHTML anywhere. Links are restricted to http(s) and get
// rel=noopener; a javascript: URL degrades to plain text.
import { Fragment, type ReactNode } from 'react'

const LINK_RE = /^https?:\/\//i

function inline(text: string, keyBase: string): ReactNode[] {
  // Order matters: code spans win, then bold, then italic, then links.
  const RE = /`([^`\n]+)`|\*\*([^*\n]+)\*\*|__([^_\n]+)__|\*([^*\n]+)\*|\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/g
  const out: ReactNode[] = []
  let last = 0
  let m: RegExpExecArray | null
  let i = 0
  while ((m = RE.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const k = `${keyBase}-i${i++}`
    if (m[1] !== undefined) out.push(<code key={k} className="cc-code">{m[1]}</code>)
    else if (m[2] !== undefined) out.push(<strong key={k}>{m[2]}</strong>)
    else if (m[3] !== undefined) out.push(<strong key={k}>{m[3]}</strong>)
    else if (m[4] !== undefined) out.push(<em key={k}>{m[4]}</em>)
    else if (m[5] !== undefined && LINK_RE.test(m[6]))
      out.push(<a key={k} href={m[6]} target="_blank" rel="noopener noreferrer">{m[5]}</a>)
    else if (m[5] !== undefined) out.push(m[5])
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

function block(lines: string[], keyBase: string): ReactNode {
  const first = lines[0]
  const listMatch = /^\s*(?:[-*]|\d+[.)])\s+/.test(first)
  if (listMatch) {
    const ordered = /^\s*\d+[.)]\s+/.test(first)
    const items = lines.map((l, i) => {
      const body = l.replace(/^\s*(?:[-*]|\d+[.)])\s+/, '')
      return <li key={`${keyBase}-l${i}`}>{inline(body, `${keyBase}-l${i}`)}</li>
    })
    return ordered ? <ol key={keyBase}>{items}</ol> : <ul key={keyBase}>{items}</ul>
  }
  if (lines.length === 1) {
    const h = /^(#{1,4})\s+(.*)$/.exec(first)
    if (h) return <p key={keyBase} className="cc-h">{inline(h[2], keyBase)}</p>
    if (/^(---+|\*\*\*+|___+)$/.test(first)) return <hr key={keyBase} className="cc-hr" />
  }
  return <p key={keyBase}>{inline(lines.join('\n'), keyBase)}</p>
}

/** Render assistant text as markdown-lite React nodes (XSS-safe by construction). */
export function ChatMarkdown({ text }: { text: string }) {
  const out: ReactNode[] = []
  const lines = text.split('\n')
  let i = 0
  let b = 0
  while (i < lines.length) {
    const line = lines[i]
    if (/^\s*```/.test(line)) {
      const lang = line.replace(/^\s*```/, '').trim()
      const body: string[] = []
      i++
      while (i < lines.length && !/^\s*```/.test(lines[i])) { body.push(lines[i]); i++ }
      i++
      out.push(
        <pre key={`b${b}`} className="cc-pre" data-lang={lang || undefined}>
          <code>{body.join('\n')}</code>
        </pre>,
      )
      b++
      continue
    }
    if (line.trim() === '') { i++; continue }
    if (/^(?:#{1,4}\s|---+$|\*\*\*+$|___+$)/.test(line)) { out.push(block([line], `b${b}`)); b++; i++; continue }
    if (/^\s*(?:[-*]|\d+[.)])\s+/.test(line)) {
      const group: string[] = []
      while (i < lines.length && /^\s*(?:[-*]|\d+[.)])\s+/.test(lines[i])) { group.push(lines[i]); i++ }
      out.push(block(group, `b${b}`))
      b++
      continue
    }
    const para: string[] = []
    while (i < lines.length && lines[i].trim() !== '' && !/^\s*(?:[-*]|\d+[.)])\s+/.test(lines[i]) && !/^\s*```/.test(lines[i])) {
      para.push(lines[i])
      i++
    }
    out.push(block(para, `b${b}`))
    b++
  }
  return <Fragment>{out}</Fragment>
}