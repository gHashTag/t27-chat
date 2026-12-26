// The main page of t27.ai: one input in the middle; after the first message it stands at the bottom and the agent answers
// above it. Law: specs/chat/home-chat.t27. Every row of the agent is the Kit's: AgPlanCard, AgToolCallRow, AgStatusLine,
// AgPill; the input is the composer of the course chat.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ChatMarkdown } from '../lib/chatMarkdown'
import * as G from '../lib/courseChat.gen'
import { findDoor, lastResort, readDrawings, readPlan, run, type Door, type Reply } from '../lib/homeAgent'
import { LIMITS, MODELS } from '../lib/homeAgent.gen'
import { HOME_CSS, SLIDES, TEXT_MAX, TURNS_MAX, WORDS, type Lang, type Words } from '../lib/homeChat.gen'
import { asJson, askPlan, askQuestion, countOf, deckFromPlan, deckFromSite, deckFromText, edit, factsOf, find, findAll, indexOf, isPaste, pack, planOf, shapeAsk, sizeOf, sourceOf, topicOf, wantsDeck, wantsNew, type Deck, type Fact, type Index, type Source } from '../lib/homeDeck'
import { AgPill, AgPlanCard, AgStatusLine, AgToolCallRow, ensureAgentKitCss, type AgState } from '../lib/kitAgent'
import { CourseChatComposer, SEND_MARK } from './CourseChatComposer'
import { DeckCard } from './DeckCard'
import { StarField } from './StarField'

type Bot = { who: 'bot'; id: number; steps?: { text: string; state: AgState }[]; wait?: boolean; found?: Source[]; text?: string; note?: string; by?: string; drawing?: boolean; drew?: string; retry?: string; deck?: Deck; code?: string; film?: boolean; src?: Source[]; tip?: boolean }
type Line = { who: 'you'; id: number; text: string } | Bot
const ASKS = /^(?:что|кто|как|где|когда|почему|зачем|сколько|чем|расскажи|объясни|what|who|how|where|when|why|which|explain|is|are|can|does|do)(?!\p{L})/iu // cyrillic-ok
type Mode = 'auto' | 'deck' | 'ask'
declare global { interface Window { t27hold?: boolean } }

/** Links stay in the site's own frame: the HUD opens the lesson, a page by itself opens the address. */
function Links({ items, w }: { items: Source[]; w: Words }) {
  const web = (u: string) => /^https?:/.test(u)
  const open = (e: React.MouseEvent, u: string) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return
    const m = u.match(/[?]lesson=([^#]+)#v-(.+)$/)
    try { const top = window.parent as unknown as { t27Go?: (v: string, id: string) => boolean }; if (m && window.parent !== window && top.t27Go?.(m[2], m[1])) e.preventDefault() } catch { /* a foreign host: the plain link */ }
  }
  return <div className="home-src"><h2>{w.sources}</h2>{items.map((s) => <a key={s.u} href={s.u} target={web(s.u) ? '_blank' : '_top'} rel="noreferrer" onClick={(e) => open(e, s.u)}>{s.t}<small>{web(s.u) ? new URL(s.u).hostname : w.ofSite}</small></a>)}</div>
}

const ofHost = (door: Door) => (door === 'claude' ? [{ id: 'auto', name: 'Auto', rung: 'claude.ai' }, { id: 'deep', name: 'Claude, deeper', rung: 'claude.ai' }] : MODELS)

/** The choice of a model: Auto walks the rungs of the ladder; a name is asked first and the ladder goes on from it. */
function ModelPick({ w, model, onPick, door, up }: { w: Words; model: string; onPick: (id: string) => void; door: Door; up: Record<string, boolean> }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement | null>(null), list = ofHost(door), now = list.find((m) => m.id === model) ?? list[0]
  useEffect(() => {
    if (!open) return
    const off = (e: Event) => { if (!(e instanceof KeyboardEvent ? e.key !== 'Escape' : box.current?.contains(e.target as Node))) setOpen(false) }
    addEventListener('pointerdown', off); addEventListener('keydown', off)
    box.current?.querySelector<HTMLElement>('[aria-checked=true]')?.focus()
    return () => { removeEventListener('pointerdown', off); removeEventListener('keydown', off) }
  }, [open])
  const move = (e: React.KeyboardEvent) => { const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!step) return; e.preventDefault(); const all = [...(box.current?.querySelectorAll<HTMLElement>('li button:not(:disabled)') ?? [])], i = all.indexOf(document.activeElement as HTMLElement); all[(i + step + all.length) % all.length]?.focus() }
  return (
    <div className="home-pick" ref={box} onKeyDown={move}>
      <button type="button" className="home-act" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>{w.model}: {now.id === 'auto' ? w.modeAuto : now.name}</button>
      {open && <ul role="menu" aria-label={w.model}>{list.map((m) => {
        const asleep = m.id !== 'auto' && (door === 'none' || (door === 'gate' && !up[m.id]))
        return <li key={m.id} role="none"><button type="button" role="menuitemradio" aria-checked={m.id === now.id} disabled={asleep} onClick={() => { onPick(m.id); setOpen(false) }}><span>{m.id === 'auto' ? w.modelAuto : m.name}</span><small>{asleep ? w.asleep : m.id === 'auto' ? '' : m.rung}</small></button></li>
      })}</ul>}
    </div>
  )
}

export function HomeChat({ lang, base = '' }: { lang: Lang; base?: string }) {
  const w: Words = WORDS[lang]
  const [lines, setLines] = useState<Line[]>([]), [text, setText] = useState(''), [mode, setMode] = useState<Mode>('auto'), [model, setModel] = useState('auto'), [gate, setGate] = useState<{ door: Door; up: Record<string, boolean> }>({ door: 'gate', up: {} }), [busy, setBusy] = useState(false)
  const box = useRef<HTMLTextAreaElement | null>(null), log = useRef<HTMLDivElement | null>(null), dock = useRef<HTMLDivElement | null>(null)
  const id = useRef(0), turn = useRef(0), index = useRef<Promise<Index | null> | null>(null), was = useRef<number | null>(null), alive = useRef(0)
  useMemo(ensureAgentKitCss, [])
  const empty = lines.length === 0
  useEffect(() => { let on = true; void findDoor().then((d) => { if (on) setGate(d) }); return () => { on = false } }, [])
  useEffect(() => { document.documentElement.lang = lang }, [lang])
  useEffect(() => { window.t27hold = !empty }, [empty])
  // a pointer that is a mouse means a keyboard: the input is ready at once; on a phone the keyboard stays down
  useEffect(() => { if (matchMedia('(pointer: fine)').matches) box.current?.focus({ preventScroll: true }) }, [])

  // the composer glides from the middle to the bottom: measured before the first line, played after it
  useLayoutEffect(() => {
    const el = dock.current
    if (!el || was.current === null || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const dy = was.current - el.getBoundingClientRect().top
    was.current = null
    el.style.transition = 'none'; el.style.transform = `translateY(${dy}px)`
    void el.offsetHeight
    el.style.transition = ''; el.style.transform = ''
  }, [empty])
  // the input grows with the text
  useLayoutEffect(() => { const el = box.current; if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px` } }, [text, empty])
  // the reader's last words stand at the top of the log, the answer grows under them
  const last = lines.at(-1), grown = last?.who === 'bot' ? `${last.id}${last.deck ? 'd' : ''}${last.text ? 't' : ''}` : ''
  useEffect(() => { const el = log.current, mine = el?.querySelectorAll<HTMLElement>('.home-you'), top = mine?.[mine.length - 1]?.offsetTop; if (el && top !== undefined) el.scrollTo({ top: Math.max(0, top - 16), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }, [grown])

  const load = () => (index.current ??= fetch(`${base}facts.${lang}.json`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))).then((f: Fact[]) => indexOf(f)).catch(() => { index.current = null; return null }))
  const patch = (k: number, more: Partial<Bot>) => setLines((l) => l.map((x) => (x.id === k && x.who === 'bot' ? { ...x, ...more } : x)))
  const lastDeck = () => [...lines].reverse().find((x): x is Bot => x.who === 'bot' && !!x.deck)?.deck

  const byOf = (r: Reply) => [r.model, r.rung].filter(Boolean).join(' · ')
  /** The pictures come after the slides: the deck can be read while they are drawn. */
  async function illustrate(k: number, deck: Deck, topic: string, me: number, only?: number[]) {
    const which = only ?? deck.slides.map((_, i) => i), told = JSON.stringify(which.map((i) => ({ head: deck.slides[i].h || deck.slides[i].t, text: i ? deck.slides[i].t : '' })))
    if (!which.length) return
    patch(k, { drawing: true })
    const r = await run({ task: 'draw', lang, topic: topic.slice(0, 400), n: which.length, deck: told }, model), list = r ? readDrawings(r.text) : []
    if (me !== alive.current) return
    const slides = deck.slides.map((s, i) => { const p = list[which.indexOf(i)]; return which.includes(i) && p ? { ...s, p } : s }), n = list.slice(0, which.length).filter(Boolean).length
    if (!n) { patch(k, { drawing: false, drew: w.noDraw }); return }
    const next = { ...deck, slides }, code = await pack(next)
    if (me === alive.current) setLines((l) => l.map((x) => (x.id === k && x.who === 'bot' && x.deck ? { ...x, deck: { ...next, size: x.deck.size }, code, drawing: false, drew: `${w.drew}: ${n} / ${which.length}` } : x)))
  }
  async function makeDeck(k: number, said: string, me: number) {
    const names = [w.search, w.plan, w.build], step = (n: number) => patch(k, { steps: names.map((t, i) => ({ text: t, state: i < n ? 'done' : i === n ? 'ongoing' : 'idle' })) })
    step(0)
    const know = await load(), n = countOf(said), paste = isPaste(said), topic = topicOf(said)
    if (me !== alive.current) return
    const hits = know && !paste ? findAll(know, topic, 6) : [], src = hits.map((f) => sourceOf(f, lang))
    if (hits.length) patch(k, { found: src })
    step(1)
    let deck: Deck | null = null, by = ''
    if (paste) deck = deckFromText(said, said.match(/\d{1,2}\s*(?:слайд|slide)/iu) ? n : Math.max(n, SLIDES), lang, know) // cyrillic-ok
    else {
      // every slide at once; an answer that holds too few is asked for again, once
      for (let turn_ = 0; turn_ < 2; turn_++) {
        const r = await run({ task: 'plan', lang, topic, n: n - 1, facts: factsOf(hits, LIMITS.FACTS_MAX) }, model), plan = r && readPlan(r.text)
        if (me !== alive.current) return
        if (plan && (!deck || plan.slides.length >= deck.slides.length)) { deck = deckFromPlan(topic, { ...plan, slides: plan.slides.slice(0, n - 1) }, [...src, ...r!.sources], lang); by = byOf(r!) }
        if (!r || (deck && deck.slides.length >= n)) break
      }
      if (!deck && gate.door !== 'claude' && turn.current < TURNS_MAX) { const old = await lastResort(askPlan(topic, hits, n, lang), topic, turn.current++), plan = old && planOf(old, n); if (plan) { deck = deckFromPlan(topic, { title: topic, slides: plan }, src, lang); by = 'GLM' } }
      if (me !== alive.current) return
      if (!deck && hits.length && know) deck = deckFromSite(topic, hits, n, lang, know)
    }
    if (!deck) { patch(k, { steps: undefined, note: w.noAgent, retry: said }); return }
    deck.size = sizeOf(said)
    step(2)
    const code = await pack(deck)
    if (me !== alive.current) return
    step(3)
    patch(k, { deck, code, by, src: deck.src, tip: true, note: { model: deck.src.length ? w.byModel : w.byModelOnly, site: w.bySite, text: w.byText }[deck.from] })
    if (gate.door !== 'none') await illustrate(k, deck, topic, me)
    else if (deck.from === 'model') patch(k, { drew: w.noDraw })
  }
  async function answer(k: number, said: string, me: number) {
    patch(k, { wait: true })
    const know = await load(), hits = know ? find(know, said, 4) : [], src = hits.map((f) => sourceOf(f, lang))
    const r = await run({ task: 'ask', lang, topic: said, facts: factsOf(hits, LIMITS.FACTS_MAX) }, model)
    const got = r?.text ?? (gate.door !== 'claude' && turn.current < TURNS_MAX ? await lastResort(askQuestion(said, hits, lang), WORDS[lang].modeAsk, turn.current++) : null)
    if (me !== alive.current) return
    if (got) patch(k, { wait: false, text: got, by: r ? byOf(r) : 'GLM', src: [...src, ...(r?.sources ?? [])] })
    else patch(k, { wait: false, src, retry: said, note: hits.length ? w.offline : know ? w.nothing : w.noFacts, text: hits.slice(0, 2).map((f) => `**${f.t.replace(/\*/g, '')}**\n\n${f.g}`).join('\n\n') })
  }
  async function change(k: number, deck: Deck, said: string, me: number): Promise<boolean> {
    const shape = shapeAsk(said)
    if (shape) { const next = { ...deck, size: shape.size ?? deck.size }; patch(k, { text: w.changed, deck: next, code: await pack(next), src: next.src, film: shape.film }); return true }
    const r = edit(deck, said, await load())
    if (me !== alive.current) return true
    if (!r || ('say' in r && r.say === 'noTopic')) {
      // in the author's own words: the agent makes the change, and draws only what is new
      if (gate.door === 'none' || wantsNew(said) || /\?\s*$/.test(said)) { if (r && 'say' in r) { patch(k, { text: w[r.say] }); return true } return false }
      patch(k, { wait: true })
      const reply = await run({ task: 'revise', lang, topic: said, deck: asJson(deck) }, model), plan = reply && readPlan(reply.text)
      if (me !== alive.current) return true
      if (!plan) { patch(k, { wait: false, note: w.noAgent, retry: said }); return true }
      const next = { ...deckFromPlan(deck.slides[0].t, plan, deck.src, deck.lang, deck.slides), size: deck.size }, code = await pack(next)
      patch(k, { wait: false, text: w.changed, by: byOf(reply!), deck: next, code, src: next.src })
      const had = new Set(deck.slides.map((s) => s.p)); await illustrate(k, next, next.slides[0].t, me, next.slides.flatMap((s, i) => (had.has(s.p) ? [] : [i])))
      return true
    }
    if ('say' in r) patch(k, { text: r.n ? `${w[r.say]} ${r.n}.` : w[r.say] })
    else { const code = await pack(r.deck); if (me === alive.current) patch(k, { text: w.changed, deck: r.deck, code, src: r.deck.src }) }
    return true
  }
  async function send(raw = text, as: Mode = mode) {
    const said = raw.trim()
    if (!said || busy) return
    const me = ++alive.current, you = ++id.current, k = ++id.current, deck = lastDeck()
    if (empty) was.current = dock.current?.getBoundingClientRect().top ?? null
    setBusy(true); setText('')
    setLines((l) => [...l, { who: 'you', id: you, text: said }, { who: 'bot', id: k }])
    try {
      if (deck && !isPaste(said) && await change(k, deck, said, me)) return
      const question = !wantsDeck(said) && (as === 'ask' || (as === 'auto' && (/\?\s*$/.test(said) || ASKS.test(said))))
      if (isPaste(said) || !question) await makeDeck(k, said, me)
      else await answer(k, said, me)
    } finally { if (me === alive.current) { setBusy(false); box.current?.focus({ preventScroll: true }) } }
  }
  const again = (said: string) => { void send(said, mode) }
  const fresh = () => { alive.current++; turn.current = 0; setLines([]); setBusy(false); setText(''); box.current?.focus() }

  const place = { auto: w.placeAuto, deck: w.placeDeck, ask: w.placeAsk }[mode]
  return (
    <>
    <StarField back={!empty} />
    <div className={empty ? 'home is-empty' : 'home'} lang={lang}>
      <style>{G.CHAT_CSS + G.CHAT_CSS_GLASS + HOME_CSS}</style>
      <div className="home-log" ref={log}>
        <div className="home-in" aria-live="polite">
          {lines.map((l) => l.who === 'you' ? <div key={l.id} className="home-you">{l.text}</div> : (
            <div key={l.id} className="home-bot agent-zen">
              {l.steps && !l.deck && <AgPlanCard title={w.modeDeck} steps={l.steps} />}
              {l.found && l.found.length > 0 && <AgToolCallRow phase="result" tool={w.found} summary={l.found.map((s) => s.t).join(' · ')} meta={String(l.found.length)}>{l.found.map((s) => s.t).join('\n')}</AgToolCallRow>}
              {l.wait && <AgStatusLine action={w.thinking} />}
              {l.by && <AgToolCallRow phase="result" tool={w.answered} summary={l.by} />}
              {l.note && <p className="home-quiet">{l.note}</p>}
              {l.text && <div className="home-text"><ChatMarkdown text={l.text} /></div>}
              {l.deck && l.code && <DeckCard deck={l.deck} code={l.code} lang={lang} words={w} base={base} film={l.film} onSize={(size) => patch(l.id, { deck: { ...l.deck!, size } })} />}
              {l.drawing && <AgStatusLine action={w.draw} />}
              {l.drew && <p className="home-quiet">{l.drew}</p>}
              {l.retry && <div><button type="button" className="home-act" disabled={busy} onClick={() => again(l.retry!)}>{w.retry}</button></div>}
              {l.src && l.src.length > 0 && <Links items={l.src} w={w} />}
              {l.tip && <p className="home-quiet">{w.edits}</p>}
            </div>
          ))}
        </div>
      </div>
      {empty && (
        <div className="home-hero">
          <svg className="home-mark" viewBox="281.493 192.704 526.108 526.108" fill="#f8f8f8" aria-hidden="true">{SEND_MARK.map((d, i) => <path key={d} d={d} style={{ animationDelay: `${(i % 9) * -0.36}s` }} />)}</svg>
          <h1>{w.title}</h1>
          <p>{w.lead}</p>
        </div>
      )}
      <div className="home-dock" ref={dock}>
        <div className="cc" onFocus={() => { void load() }}>
          <CourseChatComposer text={text} maxLength={TEXT_MAX} placeholder={place} label={place} sendLabel={w.send} box={box} onText={setText} onSubmit={() => { void send() }} />
        </div>
        <div className="home-modes" role="group">
          <AgPill active={mode === 'auto'} onClick={() => setMode('auto')}>{w.modeAuto}</AgPill>
          <AgPill active={mode === 'deck'} onClick={() => setMode('deck')}>{w.modeDeck}</AgPill>
          <AgPill active={mode === 'ask'} onClick={() => setMode('ask')}>{w.modeAsk}</AgPill>
          <span className="sp" />
          <ModelPick w={w} model={model} onPick={setModel} door={gate.door} up={gate.up} />
          {!empty && <button type="button" className="home-act" onClick={fresh}>{w.fresh}</button>}
        </div>
        {empty && <div className="home-try">{([[w.try1, 'deck'], [w.try2, 'deck'], [w.try3, 'ask']] as const).map(([t, m]) => <button key={t} type="button" onClick={() => { void send(t, m) }}>{t}</button>)}</div>}
        {empty && <p className="home-note">{w.privacy}</p>}
      </div>
    </div>
    </>
  )
}
