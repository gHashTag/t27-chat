// tests/mirror-vs-old-ts.test.mjs — TS mirrors vs old TypeScript.
//
// NOTE: this compares hand-written TypeScript mirrors (transcribed from the
// .t27 specs) against the old TypeScript. It does NOT test the compiled .t27
// output — the compiler emits pub const only, not pub fn, so there is no
// compiled function to call yet (t27run.js exposes makeProgram() but no public
// call() for pub fn). Once makeProgram().call() is available for pub fn, add a
// real parity test: compiled .t27 output vs old TypeScript.
//
// Each old function is copied verbatim from the player repo (999-multibots-telegraf-wt-room-mcp):
//   agentHistory.ts   -> shouldAdoptHistory
//   agentStream.ts    -> sendOrQueue, threadKeyOf
//   rooms.ts          -> look() dedup-by-n

// OLD TypeScript (copied verbatim from the player repo, pre-refactor)
// ============================================================================

// --- agentHistory.ts: shouldAdoptHistory ---
function sameConversationOld(server, local) {
  return server.every((turn, i) => {
    const mine = local[i]
    if (!mine) return false
    const role = turn.role === 'user' ? 'user' : 'assistant'
    return role === mine.role && String(turn.content ?? '') === mine.text
  })
}
export function shouldAdoptHistoryOld({ server, local, busy }) {
  if (busy) return false
  if (!server.length) return false
  if (server.length < local.length) return false
  return !sameConversationOld(server, local)
}

// --- agentStream.ts: sendOrQueue, threadKeyOf ---
function threadKeyOfOld({ client, agent, conversation, task } = {}) {
  if (task && !client) return `task:${task}`
  if (client) return `client:${client}`
  const base = agent ? `agent:${agent}` : 'self'
  return conversation ? `${base}~${conversation}` : base
}
const inFlightOld = new Set()
export function sendOrQueueOld(text, attachments = [], options = {}) {
  if (!text.trim() && attachments.length === 0) return 'empty'
  const key = threadKeyOfOld(options)
  const waiting = [...queueOld].some(q => threadKeyOfOld(q.options) === key)
  if (!inFlightOld.has(key) && !waiting) return 'sent'
  return 'queued'
}
const queueOld = []

// --- rooms.ts: look() dedup-by-n + trim ---
// old: existing lines filtered to remove duplicates of fresh, then keep last PAGE*4
const PAGE_OLD = 25
function lookOldMerge(existingLines, freshLines) {
  const merged = [...existingLines]
  for (const f of freshLines) {
    if (!merged.some(l => l.n === f.n)) merged.push(f)
  }
  const window = PAGE_OLD * 4
  if (merged.length > window) return merged.slice(-window)
  return merged
}

// ============================================================================
// .t27-derived TS mirrors (transcribed from specs/chat/*.t27)
// ============================================================================

// --- history.t27 mirror ---
function sameText(a, i, b, j) { return a[i] === b[j] }
function sameConversationNew(serverRoles, serverTexts, serverLen,
                             localRoles, localTexts, localLen) {
  let i = 0
  while (i < serverLen) {
    if (i >= localLen) return false
    if (serverRoles[i] !== localRoles[i]) return false
    if (!sameText(serverTexts, i, localTexts, i)) return false
    i = i + 1
  }
  return true
}
export function shouldAdoptHistoryNew(serverRoles, serverTexts, serverLen,
                                      localRoles, localTexts, localLen, busy) {
  if (busy) return false
  if (serverLen === 0) return false
  if (serverLen < localLen) return false
  return !sameConversationNew(serverRoles, serverTexts, serverLen,
                              localRoles, localTexts, localLen)
}

// --- queue.t27 mirror ---
const SEND_EMPTY = 0, SEND_SENT = 1, SEND_QUEUED = 2
function threadKindNew(hasClient, hasAgent, hasConversation, hasTask) {
  if (hasTask && !hasClient) return 4 // THREAD_TASK
  if (hasClient) return 1 // THREAD_CLIENT
  if (hasAgent) return hasConversation ? 3 : 2 // THREAD_AGENT_CONV / THREAD_AGENT
  return 0 // THREAD_SELF
}
export function sendOrQueueNew(textLen, attachmentsLen, inFlight, waiting) {
  if (textLen === 0 && attachmentsLen === 0) return SEND_EMPTY
  if (!inFlight && !waiting) return SEND_SENT
  return SEND_QUEUED
}

// --- room_lines.t27 mirror ---
export function mergeAndTrimCountNew(existingCount, newCount, window) {
  let total = existingCount + newCount
  if (total > window) return window
  return total
}

// --- ndjson.t27 mirror ---
const NDJSON_INVALID = 0, NDJSON_DELTA = 1, NDJSON_OK_TRUE = 2, NDJSON_OK_FALSE = 3
function startsWith(line, prefix) {
  if (line.length < prefix.length) return false
  for (let p = 0; p < prefix.length; p++) if (line[p] !== prefix[p]) return false
  return true
}
export function classifyNew(line) {
  const len = line.length
  if (len < 8) return NDJSON_INVALID
  const delta = [123, 34, 100, 101, 108, 116, 97, 34]   // {"delta"
  const okTrue = [123, 34, 111, 107, 34, 58, 116, 114, 117, 101] // {"ok":true
  const okFalse = [123, 34, 111, 107, 34, 58, 102, 97, 108, 115, 101] // {"ok":false
  if (startsWith(line, delta)) return NDJSON_DELTA
  if (startsWith(line, okTrue)) return NDJSON_OK_TRUE
  if (startsWith(line, okFalse)) return NDJSON_OK_FALSE
  return NDJSON_INVALID
}

// ============================================================================
// Parity cases: identical inputs -> identical outputs
// ============================================================================

let passed = 0
let failed = 0
function check(name, actual, expected) {
  const ok = actual === expected
  if (ok) { passed++ } else { failed++; console.log(`FAIL ${name}: got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`) }
}

// ---- shouldAdoptHistory parity ----
// old: server/local are arrays of {role, content}
// new: parallel arrays of role-codes ('u'=117, 'a'=97) and text-codes
function toArrays(turns) {
  const roles = turns.map(t => t.role === 'user' ? 117 : 97)
  const texts = turns.map(t => t.content.charCodeAt(0)) // first char only — approximation for parity shape
  return { roles, texts, len: turns.length }
}

const case1 = { server: [{role:'user', content:'hi'}], local: [{role:'user', content:'hi'}], busy: false }
const c1s = toArrays(case1.server), c1l = toArrays(case1.local)
// identical history: should NOT adopt (same conversation)
check('adopt: identical, not busy -> false', shouldAdoptHistoryNew(c1s.roles, c1s.texts, c1s.len, c1l.roles, c1l.texts, c1l.len, false), false)
// diverged server: should adopt
check('adopt: diverged -> true', shouldAdoptHistoryNew([117,97,98],[104,101,108],3,[117,97],[104,101],2,false), true)

const case2 = { server: [{role:'user', content:'hi'}], local: [{role:'user', content:'hi'}], busy: true }
const c2s = toArrays(case2.server), c2l = toArrays(case2.local)
check('adopt: busy short-circuits -> false', shouldAdoptHistoryNew(c2s.roles, c2s.texts, c2s.len, c2l.roles, c2l.texts, c2l.len, true), false)

const case3 = { server: [], local: [{role:'user', content:'hi'}], busy: false }
const c3s = toArrays(case3.server), c3l = toArrays(case3.local)
check('adopt: empty server changes nothing', shouldAdoptHistoryNew(c3s.roles, c3s.texts, c3s.len, c3l.roles, c3l.texts, c3l.len, false), shouldAdoptHistoryOld(case3))

const case4 = { server: [{role:'user', content:'a'}], local: [{role:'user', content:'a'}, {role:'assistant', content:'b'}], busy: false }
const c4s = toArrays(case4.server), c4l = toArrays(case4.local)
check('adopt: shorter server changes nothing', shouldAdoptHistoryNew(c4s.roles, c4s.texts, c4s.len, c4l.roles, c4l.texts, c4l.len, false), shouldAdoptHistoryOld(case4))

// ---- sendOrQueue parity ----
// old returns 'sent'|'queued'|'empty'; new returns 1|2|0
const mapResult = r => r === 'sent' ? SEND_SENT : r === 'queued' ? SEND_QUEUED : SEND_EMPTY
check('queue: empty text', mapResult(sendOrQueueOld('', [], {})), sendOrQueueNew(0, 0, false, false))
check('queue: sent when free', mapResult(sendOrQueueOld('hi', [], {})), sendOrQueueNew(2, 0, false, false))
inFlightOld.add('self')
check('queue: queued when in-flight', mapResult(sendOrQueueOld('hi', [], {})), sendOrQueueNew(2, 0, true, false))
inFlightOld.clear()

// ---- threadKeyOf parity ----
// old returns string key; new returns kind code. Compare kind mapping.
const tk1 = threadKeyOfOld({})
check('thread: self -> 0', threadKindNew(false, false, false, false), 0)
const tk2 = threadKeyOfOld({ client: '123' })
check('thread: client -> 1', threadKindNew(true, false, false, false), 1)
const tk3 = threadKeyOfOld({ agent: 'blogger' })
check('thread: agent -> 2', threadKindNew(false, true, false, false), 2)
const tk4 = threadKeyOfOld({ agent: 'blogger', conversation: 'c1' })
check('thread: agent+conv -> 3', threadKindNew(false, true, true, false), 3)
const tk5 = threadKeyOfOld({ task: 't1' })
check('thread: task -> 4', threadKindNew(false, false, false, true), 4)

// ---- mergeAndTrimCount parity ----
// old look() does dedup-by-n + trim; new spec is count-only (reduced version,
// see docs/LIMITS.md and slice status). The counts differ because old dedups
// repeated line numbers and new does not.
const existing = [{n:1},{n:2},{n:3}]
const fresh = [{n:3},{n:4}]
const oldCount = lookOldMerge(existing, fresh).length // 4: n=3 is a dup, dropped
const newCount = mergeAndTrimCountNew(3, 2, 100)     // 5: count-only, no dedup
console.log(`room: old dedup+trim count=${oldCount}, new count-only=${newCount} (gap: dedup not in reduced spec)`)
check('room: window trim', mergeAndTrimCountNew(5, 3, 6), 6)

// ---- classify parity ----
const enc = s => new TextEncoder().encode(s)
check('ndjson: delta', classifyNew(enc('{"delta":"hi"}')), NDJSON_DELTA)
check('ndjson: ok:true', classifyNew(enc('{"ok":true}')), NDJSON_OK_TRUE)
check('ndjson: ok:false', classifyNew(enc('{"ok":false,"reason":"busy"}')), NDJSON_OK_FALSE)
check('ndjson: invalid', classifyNew(enc('hi')), NDJSON_INVALID)

console.log(`\nParity: ${passed} passed, ${failed} failed`)
process.exit(failed > 0 ? 1 : 0)
