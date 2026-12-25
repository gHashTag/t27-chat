// The main page of t27.ai: one input in the middle; after the first message it stands at the bottom and the agent answers
// above it. Law: specs/chat/home-chat.t27. Every row of the agent is the Kit's: AgPlanCard, AgToolCallRow, AgStatusLine,
// AgPill; the input is the composer of the course chat.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ChatMarkdown } from '../lib/chatMarkdown'
import * as G from '../lib/courseChat.gen'
import { ask } from '../lib/homeApi'
import { HOME_CSS, SLIDES, TEXT_MAX, TURNS_MAX, WORDS, type Lang, type Words } from '../lib/homeChat.gen'
import { askPlan, askQuestion, countOf, deckBare, deckFromPlan, deckFromSite, deckFromText, edit, find, findAll, indexOf, isPaste, pack, planOf, sourceOf, topicOf, wantsDeck, type Deck, type Fact, type Index, type Source } from '../lib/homeDeck'
import { AgPill, AgPlanCard, AgStatusLine, AgToolCallRow, ensureAgentKitCss, type AgState } from '../lib/kitAgent'
import { CourseChatComposer, SEND_MARK } from './CourseChatComposer'
import { DeckCard } from './DeckCard'

type Bot = { who: 'bot'; id: number; steps?: { text: string; state: AgState }[]; wait?: boolean; found?: Source[]; text?: string; note?: string; deck?: Deck; code?: string; src?: Source[]; tip?: boolean }
type Line = { who: 'you'; id: number; text: string } | Bot
type Mode = 'deck' | 'ask'
declare global { interface Window { t27hold?: boolean } }

/** Links stay in the site's own frame: the HUD opens the lesson, a page by itself opens the address. */
function Links({ items, w }: { items: Source[]; w: Words }) {
  const open = (e: React.MouseEvent, u: string) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return
    const m = u.match(/[?]lesson=([^#]+)#v-(.+)$/)
    try { const top = window.parent as unknown as { t27Go?: (v: string, id: string) => boolean }; if (m && window.parent !== window && top.t27Go?.(m[2], m[1])) e.preventDefault() } catch { /* a foreign host: the plain link */ }
  }
  return <div className="home-src"><h2>{w.sources}</h2>{items.map((s) => <a key={s.u} href={s.u} target="_top" onClick={(e) => open(e, s.u)}>{s.t}<small>{w.ofSite}</small></a>)}</div>
}

export function HomeChat({ lang, base = '' }: { lang: Lang; base?: string }) {
  const w: Words = WORDS[lang]
  const [lines, setLines] = useState<Line[]>([]), [text, setText] = useState(''), [mode, setMode] = useState<Mode>('deck'), [busy, setBusy] = useState(false)
  const box = useRef<HTMLTextAreaElement | null>(null), log = useRef<HTMLDivElement | null>(null), dock = useRef<HTMLDivElement | null>(null)
  const id = useRef(0), turn = useRef(0), index = useRef<Promise<Index | null> | null>(null), was = useRef<number | null>(null), alive = useRef(0)
  useMemo(ensureAgentKitCss, [])
  const empty = lines.length === 0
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

  async function makeDeck(k: number, said: string, me: number) {
    const names = [w.search, w.plan, w.draw, w.build], step = (n: number) => patch(k, { steps: names.map((t, i) => ({ text: t, state: i < n ? 'done' : i === n ? 'ongoing' : 'idle' })) })
    step(0)
    const know = await load(), n = countOf(said), paste = isPaste(said), topic = topicOf(said)
    if (me !== alive.current) return
    let deck: Deck
    if (paste) { step(1); deck = deckFromText(said, said.match(/\d{1,2}\s*(?:слайд|slide)/iu) ? n : Math.max(n, SLIDES), lang, know) } // cyrillic-ok
    else {
      const hits = know ? findAll(know, topic, 6) : []
      patch(k, { found: hits.map((f) => sourceOf(f, lang)) })
      step(1)
      const answer = turn.current < TURNS_MAX ? await ask(askPlan(topic, hits, n, lang), topic, turn.current++) : null
      if (me !== alive.current) return
      const plan = answer ? planOf(answer, n) : null
      deck = plan ? deckFromPlan(topic, plan, hits, lang, know) : hits.length && know ? deckFromSite(topic, hits, n, lang, know) : deckBare(topic, n, lang, know)
    }
    step(3)
    const code = await pack(deck)
    if (me !== alive.current) return
    step(4)
    patch(k, { deck, code, src: deck.src, tip: true, note: { model: deck.src.length ? w.byModel : w.byModelOnly, site: w.bySite, text: w.byText, bare: w.bare }[deck.from] })
  }
  async function answer(k: number, said: string, me: number) {
    patch(k, { wait: true })
    const know = await load(), hits = know ? find(know, said, 4) : []
    const got = turn.current < TURNS_MAX ? await ask(askQuestion(said, hits, lang), WORDS[lang].modeAsk, turn.current++) : null
    if (me !== alive.current) return
    const src = hits.map((f) => sourceOf(f, lang))
    if (got) patch(k, { wait: false, text: got, src })
    else patch(k, { wait: false, src, note: hits.length ? w.offline : know ? w.nothing : w.noFacts, text: hits.slice(0, 2).map((f) => `**${f.t.replace(/\*/g, '')}**\n\n${f.g}`).join('\n\n') })
  }
  async function change(k: number, deck: Deck, said: string, me: number): Promise<boolean> {
    const r = edit(deck, said, await load())
    if (!r || me !== alive.current) return !!r
    if ('say' in r) patch(k, { text: r.n ? `${w[r.say]} ${r.n}.` : w[r.say] })
    else { const code = await pack(r.deck); if (me === alive.current) patch(k, { text: w.changed, deck: r.deck, code, src: r.deck.src }) }
    return true
  }
  async function send(raw = text, as = mode) {
    const said = raw.trim()
    if (!said || busy) return
    const me = ++alive.current, you = ++id.current, k = ++id.current, deck = lastDeck()
    if (empty) was.current = dock.current?.getBoundingClientRect().top ?? null
    setBusy(true); setText('')
    setLines((l) => [...l, { who: 'you', id: you, text: said }, { who: 'bot', id: k }])
    try {
      if (deck && !isPaste(said) && await change(k, deck, said, me)) return
      const question = /\?\s*$/.test(said) && !wantsDeck(said)
      if (isPaste(said) || wantsDeck(said) || (as === 'deck' && !question)) await makeDeck(k, said, me)
      else await answer(k, said, me)
    } finally { if (me === alive.current) { setBusy(false); box.current?.focus({ preventScroll: true }) } }
  }
  const fresh = () => { alive.current++; turn.current = 0; setLines([]); setBusy(false); setText(''); box.current?.focus() }

  return (
    <div className={empty ? 'home is-empty' : 'home'} lang={lang}>
      <style>{G.CHAT_CSS + G.CHAT_CSS_GLASS + HOME_CSS}</style>
      <div className="home-log" ref={log}>
        <div className="home-in" aria-live="polite">
          {lines.map((l) => l.who === 'you' ? <div key={l.id} className="home-you">{l.text}</div> : (
            <div key={l.id} className="home-bot agent-zen">
              {l.steps && !l.deck && <AgPlanCard title={w.modeDeck} steps={l.steps} />}
              {l.found && l.found.length > 0 && <AgToolCallRow phase="result" tool={w.found} summary={l.found.map((s) => s.t).join(' · ')} meta={String(l.found.length)}>{l.found.map((s) => s.t).join('\n')}</AgToolCallRow>}
              {l.wait && <AgStatusLine action={w.thinking} />}
              {l.note && <p className="home-quiet">{l.note}</p>}
              {l.text && <div className="home-text"><ChatMarkdown text={l.text} /></div>}
              {l.deck && l.code && <DeckCard deck={l.deck} code={l.code} words={w} base={base} />}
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
          <CourseChatComposer text={text} maxLength={TEXT_MAX} placeholder={mode === 'deck' ? w.placeDeck : w.placeAsk} label={mode === 'deck' ? w.placeDeck : w.placeAsk} sendLabel={w.send} box={box} onText={setText} onSubmit={() => { void send() }} />
        </div>
        <div className="home-modes" role="group">
          <AgPill active={mode === 'deck'} onClick={() => setMode('deck')}>{w.modeDeck}</AgPill>
          <AgPill active={mode === 'ask'} onClick={() => setMode('ask')}>{w.modeAsk}</AgPill>
          <span className="sp" />
          {!empty && <button type="button" className="home-act" onClick={fresh}>{w.fresh}</button>}
        </div>
        {empty && <div className="home-try">{([[w.try1, 'deck'], [w.try2, 'deck'], [w.try3, 'ask']] as const).map(([t, m]) => <button key={t} type="button" onClick={() => { setMode(m); void send(t, m) }}>{t}</button>)}</div>}
        {empty && <p className="home-note">{w.privacy}</p>}
      </div>
    </div>
  )
}
