// A presentation in the log: the player in star dust, its controls and the outline. The frame takes no pointer, so the
// log scrolls over it; the buttons move it. Printing opens the same page with ?print.
import { useEffect, useRef, useState } from 'react'
import type { Deck } from '../lib/homeDeck'
import type { Words } from '../lib/homeChat.gen'

const STAGE_PX = 720

export function DeckCard({ deck, code, words: w, base = '' }: { deck: Deck; code: string; words: Words; base?: string }) {
  const frame = useRef<HTMLIFrameElement | null>(null), box = useRef<HTMLDivElement | null>(null), stage = useRef<HTMLDivElement | null>(null)
  const [at, setAt] = useState(0), [note, setNote] = useState(''), [fit, setFit] = useState(0.5)
  const N = deck.slides.length, url = new URL(`${base}deck.html#${code}`, location.href).href
  useEffect(() => {
    const on = (e: MessageEvent) => { if (e.source === frame.current?.contentWindow && e.data?.type === 't27-deck:at') setAt(Number(e.data.i) || 0) }
    addEventListener('message', on)
    return () => removeEventListener('message', on)
  }, [])
  // a small stage shows the whole slide smaller, not a slide without its drawing
  useEffect(() => { const el = stage.current; if (!el) return; const ro = new ResizeObserver(() => setFit(Math.min(1, Math.max(0.25, el.clientHeight / STAGE_PX)))); ro.observe(el); return () => ro.disconnect() }, [])
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(''), 2600); return () => clearTimeout(t) }, [note])
  const go = (i: number) => frame.current?.contentWindow?.postMessage({ type: 't27-deck:go', i: Math.min(N - 1, Math.max(0, i)) }, '*')
  const full = () => { const el = box.current; if (el?.requestFullscreen) el.requestFullscreen().catch(() => window.open(url, '_blank', 'noopener')); else window.open(url, '_blank', 'noopener') }
  const copy = async () => { try { await navigator.clipboard.writeText(url); setNote(w.linked) } catch { setNote(w.notCopied) } }
  return (
    <>
      <div className="home-deck" ref={box} data-testid="deck" onKeyDown={(e) => { if (e.key === 'ArrowRight') go(at + 1); if (e.key === 'ArrowLeft') go(at - 1) }}>
        <div className="home-stage" ref={stage}><iframe ref={frame} key={code} src={`${base}deck.html#${code}`} title={deck.slides[0].t} tabIndex={-1} style={{ width: `${100 / fit}%`, height: `${100 / fit}%`, transform: `scale(${fit})` }} /></div>
        <div className="home-bar">
          <button type="button" className="home-act" disabled={at === 0} onClick={() => go(at - 1)}>{w.prev}</button>
          <span className="n">{at + 1} / {N}</span>
          <button type="button" className="home-act" disabled={at === N - 1} onClick={() => go(at + 1)}>{w.next}</button>
          <span className="sp" />
          <button type="button" className="home-act" onClick={full}>{w.full}</button>
          <button type="button" className="home-act" onClick={copy}>{w.link}</button>
          <button type="button" className="home-act" onClick={() => window.open(url.replace('deck.html#', 'deck.html?print#'), '_blank', 'noopener')}>{w.pdf}</button>
        </div>
      </div>
      <p className="home-quiet" role="status">{note}</p>
      <ol className="home-plan">
        {deck.slides.map((s, i) => (
          <li key={i}><button type="button" aria-current={i === at} aria-label={`${w.slide} ${i + 1}: ${s.t}`} onClick={() => go(i)}><i>{i + 1}</i><b>{i ? s.h : s.t}</b><span>{i ? s.t : ''}</span></button></li>
        ))}
      </ol>
    </>
  )
}
