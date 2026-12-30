# t27-chat

The course chat (course-chat / «Помощник курса») as an embeddable module: one
source of truth for chat logic, built for embedding anywhere — an iframe in any
static host, or a React component inside a host app.

## Layout

```
components/   CourseChat, CourseChatComposer, ChatAgentStrip
lib/          courseChat.gen (words/CSS/API), courseLadder, ecsmHudApp, kitAgent*
specs/chat/   the .t27 law files the generator lowers
src/          embed.tsx (iframe entry), index.tsx (library entry)
tests/        embed.spec.ts — the iframe regression test
INTEGRATION.md  the host contract (params, postMessage events, rules)
```

## Develop

```bash
npm install
npm run dev          # preview at http://127.0.0.1:5273/embed.html?v=blackglass2&bg=1&lang=ru#/course-chat?course=vibecoding&lessonNo=1
npm run lint         # react-hooks rules-of-hooks: error (guards the #321 class of bug)
npm test             # Playwright: chat mounts in an iframe, no console errors
npm run check:embed  # the built embed is complete (no partial copy)
npm run build:embed  # dist/embed/t27-chat-embed.html + bundle for hosts
npm run build:lib    # dist/lib/t27-chat.js for React hosts
```

## The main page (`home/`)

A press on the logo of t27.ai opens it: the input stands in the middle, moves to
the bottom when the reader writes, and the agent answers with parts of the Kit.
Its first job is a presentation in star dust: every slide at once, a picture
drawn by the agent on each, eight sizes, MP4, PNG and PDF.

| Law | What it holds |
| --- | --- |
| `specs/chat/home-chat.t27` | words (EN, RU), sizes, CSS |
| `specs/chat/home-agent.t27` | the rungs of the T27 ladder, models, prompts, limits |
| `specs/chat/home-drawings.t27` | the set of drawings for a slide the agent did not draw |

```bash
npm run gen:home     # the three specs -> lib/*.gen.ts, server/gate.json (T27_SITE = trinity/apps/website)
npm run build:home   # dist/home/{index.html,home.js}
npm run test:home    # the rules and the gate (needs python3)
```

`server/agent-gate.py` is the door between the page and the models. It takes a
subject, never a prompt, walks NVIDIA, Zen, RealLM and Z.ai in the order of
`t27os-ladder`, and binds to 127.0.0.1:8093; the web server must hand it
`/api/agent/*`. The ladder itself stays loopback only. It reads
`NVIDIA_API_KEY`, `REAL_LM_API_KEY` and `GLM_API_KEY` from its environment; a rung
without its key sleeps, Zen needs none. It is not installed anywhere yet: until
it is, the page asks the course helper for the text and wears the set's drawings.

The host adds its facts and the slide player: `scripts/home-chat-build.mjs` in
`trinity/apps/website`.

## Hard-won rules (kept here on purpose)

- Hooks are never nested in hooks — `eslint react-hooks/rules-of-hooks: error`
  and `tests/embed.spec.ts` exist because a nested `useEffect` crashed the
  framed chat with React #321 while the standalone page stayed green.
- The framed entry removes `html.chat-boot` on mount; without that the boot
  spinner covers the chat forever.
- Deploys copy **all** build output, never just the entry chunk: the chat is
  code-split and a partial copy 404s its route chunks.

## The .t27 core (new logic, only .t27)

New chat logic is written in `specs/chat/*.t27` with `test` blocks and compiled
to `gen/` by `scripts/build-from-specs.mjs`. Each generated file header records
the sha256 of the `t27_compiler.wasm` used. `gen/` is never edited by hand.

```
specs/chat/
  limits.t27        MAX_STORED_MESSAGES, MAX_ATTACHMENTS, MAX_ATTACHMENT_BYTES,
                    PAGE, MSG_MAX, ANSWER_MAX, TITLE_MAX; msg_ok / attachments_ok /
                    attachment_size_ok
  thread.t27        THREAD_SELF / CLIENT / AGENT / AGENT_CONV / TASK / ROOM;
                    thread_kind(); is_busy()
  history.t27       should_adopt_history(); same_conversation() (parallel arrays;
                    no structs -- see docs/LIMITS.md)
  queue.t27         SEND_EMPTY / SENT / QUEUED; send_or_queue(); should_drain();
                    should_clear_queue_on_stop()
  room_lines.t27    merge_and_trim() -- dedup by line number n, keep last PAGE*4
  ndjson.t27        NDJSON_INVALID / DELTA / OK_TRUE / OK_FALSE; classify()
gen/                compiler output only (never edited by hand)
host/               thin loader (no chat logic)
scripts/
  build-from-specs.mjs   t27_compiler.wasm -> gen/, records wasm sha256
  check-only-t27.mjs     the "only .t27" gate
docs/T27_MAP.md     what existing .t27 specs define and what chat can reuse
docs/LIMITS.md      what the language cannot do; the thin host layer
```

### Rules for the .t27 core

1. New chat logic goes into `specs/chat/*.t27` with `test` blocks.
2. `node scripts/build-from-specs.mjs` compiles specs to `gen/`; `--check` fails
   if any generated file is stale.
3. `node scripts/check-only-t27.mjs` fails on new hand-written `.ts` / `.tsx` /
   `.js` outside `host/`.
4. Every slice has a parity test against the old TypeScript until the old code
   is removed.
5. No deploy, no merge before an independent review. Draft PRs from `main`.

### Developing

```bash
# Compile all specs to gen/ (vendored toolchain by default; T27_SITE overrides)
node scripts/build-from-specs.mjs

# Check no hand-written TS/JS outside host/ or tests/
node scripts/check-only-t27.mjs

# Verify generated files are up to date
node scripts/build-from-specs.mjs --check
```

## Status

Slice 1: `history.t27` (`should_adopt_history`) — spec + test blocks verified by
the compiler. `queue.t27`, `room_lines.t27` (count-only, reduced), `ndjson.t27`,
`thread.t27`, `limits.t27` — all compiled, all test blocks pass.

**Known gaps (see docs/LIMITS.md):**
- `constsOf()` emits `pub const` only, not `pub fn` — `gen/` has constants but
  no callable functions yet. `host/index.html` mirrors the functions as plain JS
  until the compiler emits them.
- `room_lines.t27` is count-only dedup/trim; full dedup-by-`n` on line objects
  is not yet expressible.

Parity tests against the old TypeScript: `tests/parity.test.mjs` (18 passed,
0 failed; room_lines gap documented as count-only vs old dedup).

## Not in this PR

- No deploy, no merge before independent review.
- The player (`src/vendor/t27-chat/`) is not touched.
- The old TypeScript stays until each slice is replaced and parity-tested.
- `c7429a8` (unpushed `fix/chat-local-changes`) is not touched — separate review item.
