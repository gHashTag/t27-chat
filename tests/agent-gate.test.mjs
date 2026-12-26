// The door of the agent against rungs that are made up here: node --test tests/agent-gate.test.mjs (needs python3)
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const seen = [], say = { nvidia: () => [500, {}], zen: (m) => [200, { choices: [{ message: { content: `<think>x</think>zen ${m}` } }] }], zai: (m) => [200, { choices: [{ message: { content: `zai ${m}` } }] }], reallm: () => [404, {}] }
const upstream = createServer((q, r) => { let b = ''; q.on('data', (c) => { b += c }); q.on('end', () => { const j = JSON.parse(b), id = q.url.slice(1); seen.push({ id, model: j.model, text: j.messages[0].content, key: q.headers.authorization }); const [s, o] = say[id](j.model); r.writeHead(s, { 'content-type': 'application/json' }); r.end(JSON.stringify(o)) }) })
const PORT = 18093, BASE = `http://127.0.0.1:${PORT}/api/agent`, SITE = 'https://t27.ai'
let gate, log = ''
const post = (job, origin = SITE, more = {}) => fetch(`${BASE}/run`, { method: 'POST', headers: { 'content-type': 'application/json', ...(origin ? { origin } : {}), ...more }, body: typeof job === 'string' ? job : JSON.stringify(job) })
before(async () => {
  await new Promise((done) => upstream.listen(18094, '127.0.0.1', done))
  const env = { PATH: process.env.PATH, PORT: String(PORT), NVIDIA_API_KEY: 'test-n', GLM_API_KEY: 'test-g', ...Object.fromEntries(Object.keys(say).map((id) => [`GATE_URL_${id.toUpperCase()}`, `http://127.0.0.1:18094/${id}`])) }
  gate = spawn('python3', ['-I', fileURLToPath(new URL('../server/agent-gate.py', import.meta.url))], { env }); gate.stdout.on('data', (x) => { log += x })
  for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/health`)).ok) return } catch { await new Promise((d) => setTimeout(d, 100)) } }
  throw new Error('the gate did not start')
})
after(() => { gate.kill(); upstream.close() })

test('auto walks the ladder in its order and says who answered', async () => {
  const j = await (await post({ task: 'plan', lang: 'ru', topic: 'Full Moon', n: 6, model: 'auto' })).json()
  assert.deepEqual(j, { ok: true, text: 'zen deepseek-v4.1-flash-free', model: 'DeepSeek V4.1 Flash', rung: 'zen' })
  assert.deepEqual(seen.map((x) => x.id), ['nvidia', 'zen']); assert.equal(seen[0].key, 'Bearer test-n'); assert.equal(seen[1].key, undefined)
  assert.match(seen[1].text, /Subject: Full Moon/); assert.match(seen[1].text, /exactly 6 slides/); assert.match(seen[1].text, /in Russian/)
})
test('a chosen model is asked first', async () => {
  const j = await (await post({ task: 'ask', lang: 'en', topic: 'hi', model: 'glm-4.7-flash' })).json()
  assert.equal(j.rung, 'zai'); assert.equal(seen.at(-1).model, 'glm-4.7-flash')
})
test('a rung that refused twice rests, and a rung without a key is not up', async () => {
  await post({ task: 'ask', lang: 'en', topic: 'again', model: 'auto' })
  const j = await (await fetch(`${BASE}/models`)).json(), up = Object.fromEntries(j.models.map((m) => [m.id, m.up]))
  assert.equal(up.auto, true); assert.equal(up['nvidia/nemotron-3.5-super-vl-120b-a12b'], false); assert.equal(up['swift15-xxs'], false); assert.equal(up['deepseek-v4.1-flash-free'], true)
})
test('only the site may ask, and only the four jobs', async () => {
  const n = seen.length
  assert.equal((await post({ task: 'ask', topic: 'x' }, 'https://evil.example')).status, 403); assert.equal((await post({ task: 'ask', topic: 'x' }, '')).status, 403)
  assert.equal((await post({ task: 'anything', topic: 'x' })).status, 400); assert.equal((await post('{')).status, 400); assert.equal((await post({ task: 'ask', topic: ' ' })).status, 400)
  assert.equal((await post({ task: 'ask', topic: 'x'.repeat(30000) })).status, 413)
  assert.equal(seen.length, n)
})
test('one reader has a limit, and a forged address does not lift it', async () => {
  let last = 200
  for (let i = 0; i < 62; i++) last = (await post({ task: 'ask', lang: 'en', topic: 'x', model: 'deepseek-v4.1-flash-free' }, SITE, { 'x-forwarded-for': `10.0.0.${i}, 9.9.9.9` })).status
  assert.equal(last, 429)
})
test('the log holds no words of a reader and no key', () => { assert.ok(log.includes('"rung"')); assert.ok(!/Full Moon|test-n|test-g|9\.9\.9/.test(log)) })
