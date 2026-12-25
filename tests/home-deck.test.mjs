// The rules of the main page without a browser: node --test tests/home-deck.test.mjs (needs esbuild; ESBUILD overrides it)
// cyrillic-ok: the inputs are what a Russian reader types
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const esbuild = createRequire(import.meta.url)(process.env.ESBUILD ?? 'esbuild')
const out = await esbuild.build({ entryPoints: [fileURLToPath(new URL('../lib/homeDeck.ts', import.meta.url))], bundle: true, write: false, format: 'esm', target: 'es2022' })
const H = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`)
const fact = (id, t, g, i = '', more = {}) => ({ id, view: 'course', kind: 'lesson', t, g, i, p: `course/${id}`, ...more })
const facts = [
  fact('lut', 'Один LUT вблизи', 'LUT хранит таблицу ответов на все входы.', 'У него шесть входов. Ответ лежит в памяти. Он готов за один шаг.'),
  fact('clock', 'Тактовый сигнал', 'Такт задаёт общий шаг для всех триггеров.', 'Один фронт меняет все регистры сразу.', { o: 'Разброс такта на других платах не измерен.' }),
  fact('trit', 'Трит', 'Трит хранит минус один, ноль или один.', 'Три трита дают двадцать семь слов.'),
  ...Array.from({ length: 14 }, (_, i) => fact(`x${i}`, `Урок ${i}`, `Запасной рассказ номер ${i}.`)),
]
const index = H.indexOf(facts)

test('a request is told from its subject and its number of slides', () => {
  assert.equal(H.topicOf('Сделай презентацию на 5 слайдов о троичных компьютерах'), 'О троичных компьютерах')
  assert.equal(H.topicOf('Презентация: сильные и слабые стороны проекта'), 'Сильные и слабые стороны проекта')
  assert.equal(H.topicOf('Make a presentation about the clock'), 'About the clock')
  assert.equal(H.countOf('на 5 слайдов'), 5)
  assert.equal(H.countOf('на 99 слайдов'), 12)
  assert.equal(H.countOf('о чипах'), 7)
  assert.ok(H.wantsDeck('нужна презентация')); assert.ok(!H.wantsDeck('что такое трит?'))
})
test('the search finds the subject and refuses what the site does not know', () => {
  assert.equal(H.find(index, 'что такое LUT')[0].id, 'lut')
  assert.equal(H.find(index, 'про триты')[0].id, 'trit')
  assert.deepEqual(H.find(index, 'рецепт борща на зиму'), [])
})
test('a deck from the site says only what the site says, with sources and no drawing twice', () => {
  const hits = [facts[1], facts[0]], deck = H.deckFromSite('Такт', hits, 7, 'ru', index), all = facts.map((f) => `${f.g} ${f.i} ${f.o ?? ''}`).join(' ')
  assert.ok(deck.slides.length >= 4 && deck.slides.length <= 7)
  for (const s of deck.slides.slice(1)) for (const x of H.sentences(s.t)) assert.ok(all.includes(x), x)
  assert.equal(new Set(deck.slides.map((s) => s.p)).size, deck.slides.length)
  assert.equal(deck.slides.at(-1).h, 'Что не доказано')
  assert.equal(deck.src.length, 2)
})
test('the reader’s own text keeps its words', () => {
  const text = `Наша кофейня\n${'Мы открылись весной. Варим кофе из своих зёрен. Цена: чашка стоит двести рублей. К нам приходят студенты и врачи. Летом поставим столы на улице. '.repeat(2)}`
  assert.ok(H.isPaste(text))
  const deck = H.deckFromText(text, 7, 'ru', index)
  assert.equal(deck.slides[0].t, 'Наша кофейня')
  assert.ok(deck.slides.length >= 4 && deck.slides.length <= 12)
  for (const s of deck.slides.slice(1)) for (const x of H.sentences(s.t)) assert.ok(text.toLowerCase().includes(x.toLowerCase().replace(/…$/, '')), x)
})
test('the agent writes every slide, each wears a picture of its own, and none wears the logo', () => {
  const plan = { title: 'Full Moon Phangan', slides: [{ h: 'Пляж', t: 'Вечеринка идёт на песке у моря.' }, { h: 'Музыка', t: 'Диджеи играют до рассвета.' }, { h: 'Когда', t: 'Дату смотрят по календарю полнолуний.' }] }
  const d = H.deckFromPlan('Full Moon Phangan', plan, [], 'ru')
  assert.equal(d.slides.length, 4); assert.equal(new Set(d.slides.map((s) => s.p)).size, 4)
  assert.ok(d.slides.every((s) => s.p.startsWith('~M'))); assert.ok(!JSON.stringify(d).includes('trinity/what'))
  const again = H.deckFromPlan('x', { ...plan, slides: plan.slides.slice(1) }, [], 'ru', d.slides); assert.equal(again.slides[1].p, d.slides[2].p)
})
test('the plan of the model is read line by line; prose is not a plan', () => {
  const p = H.planOf('План:\n1. **Что это** | Язык для программ и схем.\n- Зачем: | Одна спека вместо семи.\nКак | Компилятор пишет код сам.', 7)
  assert.deepEqual(p.map((x) => x.h), ['Что это', 'Зачем', 'Как'])
  assert.equal(H.planOf('Я не знаю ответа на этот вопрос.', 7), null)
})
test('what goes to the route fits its limit', () => {
  const long = facts.map((f) => ({ ...f, g: f.g.repeat(9) }))
  for (const lang of ['ru', 'en']) { assert.ok(H.askPlan('т'.repeat(300), long, 12, lang).length <= 600); assert.ok(H.askQuestion('т'.repeat(900), long, lang).length <= 600); assert.ok(H.askQuestion('Что такое LUT?', long, lang).length <= 600) }
})
test('a deck is changed in words', () => {
  const deck = H.deckFromText('Такт\nПервый. '+['Один фронт меняет все регистры сразу и без задержки, это главное правило','Разброс измерен на одной плате, другие платы никто пока не проверял вовсе','Такт задаёт общий шаг для всех триггеров, поэтому схема остаётся понятной','Частота выбрана с запасом, чтобы схема работала и в жару, и в холод'].map((x)=>x+'. '+x+' всегда').join('. ')+'.', 6, 'ru', index), T = (d) => d.slides.map((s) => s.t)
  assert.equal(H.edit(deck, 'удали слайд 3', index).deck.slides.length, 5)
  assert.deepEqual(H.edit(deck, 'удали слайд 9', index), { say: 'noSlide', n: 6 })
  assert.equal(H.edit(deck, 'слайд 2: Новый текст', index).deck.slides[1].t, 'Новый текст')
  const s = H.edit(deck, 'поменяй 2 и 3', index).deck
  assert.deepEqual([T(s)[1], T(s)[2]], [T(deck)[2], T(deck)[1]])
  assert.match(H.edit(deck, 'добавь слайд про триты', index).deck.slides.at(-1).t, /^Трит хранит/)
  assert.equal(H.edit(deck, 'добавь слайд: свой текст', index).deck.slides.at(-1).t, 'Свой текст')
  assert.deepEqual(H.edit(deck, 'добавь слайд про борщ', index), { say: 'noTopic' })
  assert.equal(H.edit(deck, 'назови «Часы чипа»', index).deck.slides[0].t, 'Часы чипа')
  assert.ok(H.edit(deck, 'короче', index).deck.slides.length < 6)
  assert.equal(H.edit(deck, 'Сделай презентацию о тритах', index), null)
})
test('a deck survives its link', async () => {
  const deck = H.deckFromSite('Такт', [facts[1]], 4, 'ru', index), code = await H.pack(deck)
  assert.match(code, /^[A-Za-z0-9_-]+$/)
  const raw = Uint8Array.from(Buffer.from(code, 'base64url')), row = JSON.parse(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text())
  assert.deepEqual(row[2].map((x) => x[1]), deck.slides.map((s) => s.t))
})

test('a network or a shape chooses the size and leaves the topic', () => {
  assert.equal(H.sizeOf('Презентация о рое агентов для TikTok'), '9:16'); assert.equal(H.topicOf('Презентация о рое агентов для TikTok'), 'О рое агентов')
  assert.equal(H.sizeOf('сделай презентацию 9:16 о спеках'), '9:16'); assert.equal(H.topicOf('Вертикальная презентация о чипах'), 'О чипах')
  assert.equal(H.sizeOf('Презентация про TikTok'), undefined); assert.equal(H.topicOf('Презентация про TikTok'), 'TikTok')
})
test('words under a deck change its size or start a film, and nothing else is taken for that', () => {
  assert.deepEqual(H.shapeAsk('для сторис'), { size: '9:16', film: false }); assert.deepEqual(H.shapeAsk('видео для YouTube'), { size: '16:9', film: true })
  assert.deepEqual(H.shapeAsk('сделай видео'), { size: undefined, film: true })
  assert.equal(H.shapeAsk('удали слайд 2'), null); assert.equal(H.shapeAsk('что такое видео кодек'), null)
})
