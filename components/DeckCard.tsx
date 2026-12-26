// A presentation in the log: the player of star particles, its controls, its sizes and the outline. The frame takes no pointer,
// so the log scrolls over it; the buttons move it. The slide is laid out at the size it will be saved in and only shown
// smaller. Films and pictures are taken by a second, unseen frame of the same page (deck.html?film=); printing opens ?print.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Deck } from '../lib/homeDeck'
import { SHORT_SIDE, SIZES, type Lang, type Words } from '../lib/homeChat.gen'
import { capability } from '../lib/homeAgent'
import { zip } from '../lib/zip'

type Size = (typeof SIZES)[number]
type File = { name: string; blob: Blob }
type Job = { what: string; done: number }
const board = (s: Size) => { const k = SHORT_SIDE / Math.min(s.w, s.h); return { w: s.w * k, h: s.h * k } }
const link = (f: File) => { const a = document.createElement('a'), u = URL.createObjectURL(f.blob); a.href = u; a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000) }
/** On claude.ai a page may not start a download by itself: the host saves the file and asks the viewer. */
async function save(f: File) {
  const d = (await capability('downloads')) as { save?: (x: { filename: string; data: Blob }) => Promise<unknown> } | null
  if (d?.save) await d.save({ filename: f.name, data: f.blob }); else link(f)
}
const plain = (s: string) => s.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 48) || 't27'

export function DeckCard({ deck, code, words: w, lang, base = '', film = false, onSize }: { deck: Deck; code: string; words: Words; lang: Lang; base?: string; film?: boolean; onSize?: (id: string) => void }) {
  const frame = useRef<HTMLIFrameElement | null>(null), box = useRef<HTMLDivElement | null>(null), stage = useRef<HTMLDivElement | null>(null), stop = useRef<(() => void) | null>(null), begun = useRef(false)
  const [at, setAt] = useState(0), [note, setNote] = useState(''), [room, setRoom] = useState({ w: 640, h: 360 }), [job, setJob] = useState<Job | null>(null)
  const size = SIZES.find((s) => s.id === deck.size) ?? SIZES[0], b = board(size), fit = Math.min(room.w / b.w, room.h / b.h)
  const N = deck.slides.length, url = new URL(`${base}deck.html#${code}`, location.href).href, name = plain(deck.slides[0].t)
  useEffect(() => {
    const on = (e: MessageEvent) => { if (e.source === frame.current?.contentWindow && e.data?.type === 't27-deck:at') setAt(Number(e.data.i) || 0) }
    addEventListener('message', on)
    return () => removeEventListener('message', on)
  }, [])
  useEffect(() => { const el = stage.current; if (!el) return; const ro = new ResizeObserver(() => { if (el.clientWidth && el.clientHeight) setRoom({ w: el.clientWidth, h: el.clientHeight }) }); ro.observe(el); return () => ro.disconnect() }, [])
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(''), 9000); return () => clearTimeout(t) }, [note])
  useEffect(() => () => stop.current?.(), [])
  const go = (i: number) => frame.current?.contentWindow?.postMessage({ type: 't27-deck:go', i: Math.min(N - 1, Math.max(0, i)) }, '*')
  const full = () => { const el = box.current; if (el?.requestFullscreen) el.requestFullscreen().catch(() => window.open(url, '_blank', 'noopener')); else window.open(url, '_blank', 'noopener') }
  const copy = async () => { try { await navigator.clipboard.writeText(url); setNote(w.linked) } catch { setNote(w.notCopied) } }

  // one run of the unseen frame: it answers with its files, or with null when it was stopped or could not
  const shoot = useCallback((s: Size, kind: 'video' | 'images', tell: (p: number) => void) => new Promise<{ files?: File[]; error?: string }>((done) => {
    const el = document.createElement('iframe'), l = board(s)
    const end = (r: { files?: File[]; error?: string }) => { removeEventListener('message', on); el.remove(); stop.current = null; done(r) }
    const on = (e: MessageEvent) => {
      if (e.source !== el.contentWindow || e.data?.type !== 't27-deck:film') return
      if (e.data.files || e.data.error) end(e.data); else tell(Number(e.data.p) || 0)
    }
    addEventListener('message', on)
    stop.current = () => end({})
    el.className = 'home-film'; el.tabIndex = -1; el.setAttribute('aria-hidden', 'true')
    el.style.cssText = `width:${l.w}px;height:${l.h}px;transform:scale(.02)`
    el.src = `${base}deck.html?film=${kind}&size=${s.w}x${s.h}#${code}`
    document.body.append(el)
  }), [base, code])
  const take = useCallback(async (kind: 'video' | 'images', sizes: readonly Size[]) => {
    const files: File[] = [], what = kind === 'video' ? w.filming : w.shooting
    setNote('')
    for (const [i, s] of sizes.entries()) {
      const label = `${what} ${s.id}`, tag = `${name}-${s.w}x${s.h}`
      setJob({ what: label, done: i / sizes.length })
      const r = await shoot(s, kind, (p) => setJob({ what: label, done: (i + p) / sizes.length }))
      if (!r.files) { setJob(null); if (r.error) setNote(r.error === 'codec' ? w.noVideo : r.error); return }
      files.push(...r.files.map((f) => ({ name: `${tag}${f.name}`, blob: f.blob })))
    }
    try { await save(files.length === 1 ? files[0] : { name: `${name}-${kind === 'video' ? 'video' : `${sizes[0].w}x${sizes[0].h}`}.zip`, blob: await zip(files) }) } catch (e) { setJob(null); setNote(String((e as Error).message || w.stop)); return }
    setJob(null); setNote(kind === 'video' ? `${w.saved}. ${w.noSound}` : `${w.saved}.`)
  }, [name, shoot, w])
  useEffect(() => { if (film && !begun.current) { begun.current = true; void take('video', [size]) } }, [film, size, take])
  // the pages are laid out in a frame of their own and the browser's own dialog saves them
  const print = () => { const el = document.createElement('iframe'); el.className = 'home-film'; el.tabIndex = -1; el.src = `${base}deck.html?print&size=${size.w}x${size.h}#${code}`; document.body.append(el); setTimeout(() => el.remove(), 180000) }
  const act = (label: string, on: () => void) => <button type="button" className="home-act" disabled={!!job} onClick={on}>{label}</button>

  return (
    <>
      <div className="home-deck" ref={box} data-testid="deck" onKeyDown={(e) => { if (e.key === 'ArrowRight') go(at + 1); if (e.key === 'ArrowLeft') go(at - 1) }}>
        <div className="home-stage" ref={stage} style={{ aspectRatio: `${size.w} / ${size.h}` }}>
          <iframe ref={frame} key={`${size.id} ${code}`} src={`${base}deck.html?size=${size.w}x${size.h}#${code}${at ? `~${at + 1}` : ''}`} title={deck.slides[0].t} tabIndex={-1} style={{ width: b.w, height: b.h, left: (room.w - b.w * fit) / 2, top: (room.h - b.h * fit) / 2, transform: `scale(${fit})` }} />
        </div>
        <div className="home-bar">
          <button type="button" className="home-act" disabled={at === 0} onClick={() => go(at - 1)}>{w.prev}</button>
          <span className="n">{at + 1} / {N}</span>
          <button type="button" className="home-act" disabled={at === N - 1} onClick={() => go(at + 1)}>{w.next}</button>
          <span className="sp" />
          {act(w.full, full)}{act(w.link, () => { void copy() })}
        </div>
        <div className="home-sizes" role="group" aria-label={w.format}>
          {SIZES.map((s) => <button key={s.id} type="button" className="home-act" aria-pressed={s.id === size.id} disabled={!!job} title={s[lang]} onClick={() => onSize?.(s.id)}>{s.id}</button>)}
          <p>{size.w} × {size.h} · {size[lang]}</p>
        </div>
        <div className="home-sizes">
          {job ? <><span className="home-quiet" role="status">{job.what} · {Math.round(job.done * 100)}%</span><button type="button" className="home-act" onClick={() => stop.current?.()}>{w.stop}</button></>
            : <>{act(w.video, () => { void take('video', [size]) })}{act(w.everySize, () => { void take('video', SIZES) })}{act(w.images, () => { void take('images', [size]) })}{act(w.pdf, print)}</>}
        </div>
        {job && <div className="home-reel" aria-hidden="true"><i style={{ transform: `scaleX(${job.done})` }} /></div>}
      </div>
      {note && <p className="home-quiet" role="status">{note}</p>}
      <ol className="home-plan">
        {deck.slides.map((s, i) => (
          <li key={i}><button type="button" aria-current={i === at} aria-label={`${w.slide} ${i + 1}: ${s.t}`} onClick={() => go(i)}><i>{i + 1}</i><b>{i ? s.h : s.t}</b><span>{i ? s.t : ''}</span></button></li>
        ))}
      </ol>
    </>
  )
}
