# T27 map for the chat

What existing `.t27` specs define, and whether the chat can take it as is.
Scanned from `999-multibots-telegraf`, `t27-chat`, `t27`, `good-time-agency`.

## Already in t27-chat (specs/chat/*)

| File | Defines | Reusable for chat |
|---|---|---|
| `course-chat.t27` | course helper: CHAT_ROUTE, CHAT_COURSES, REASON_*, ACT_*, send_plan, client_reason, probe_reason, gate_reason, system_prompt, CSS constants, test blocks | **Partially** — the reason codes, send_plan, and offline-sentence logic map 1:1 to the chat core. The CSS and course-context chip are course-page specific. |
| `course_avatar_lipsync.t27` | avatar/lip-sync constants | No — course-page UI only. |
| `home-chat.t27` | main-page agent: MODES, SLIDES, STAR_*, WORDS_RU/EN, facts | No — presentation deck, not chat. |
| `home-agent.t27` | ladder rungs, models, tasks, limits, TELL_* prompts | No — agent gateway, not chat logic. |
| `home-drawings.t27` | drawing names/calls/strokes | No — drawing set. |

## chat-keep.t27 (999-multibots-telegraf/vibee-atoms/src/spec/)

Defines how long chat history is kept and how it's trimmed. The local-storage
100-message trim in `atoms/agentChat.ts` matches this. **Reusable** as `limits.t27`
content (MAX_STORED_MESSAGES = 100).

## team-rooms.t27 (999-multibots-telegraf/vibee-atoms/src/spec/)

Defines `SEEDS = ["builder", "givel", "good-time-agency"]` and room shape
(id, name, place, role, people). **Reusable** for the room model, but the room
API (`GET /api/rooms/:id`, `say`/`unsay`) is in `src/lib/rooms.ts` TS, not .t27.

## room-project.t27, room-tools.t27, tool-groups.t27 (999-multibots-telegraf/)

Room project bounds, tool groups. Not directly chat logic; **not reusable** for
the chat core slice.

## chat-studio.t27, kanban-card-chat.t27 (999-multibots-telegraf/)

Studio automation chat and kanban card chat. These are higher-layer features
built on the chat core, not the core itself. **Not reusable** for slice 1.

## bot-agent-stream.t27, bot-agent-memory.t27 (999-multibots-telegraf/src/spec/)

Agent stream and memory specs. Related to `agentStream.ts` / `agentChat.ts` but
these are operational specs (gates, functions), not the pure logic the chat core
needs. **Not reusable** as-is.

## Good Time Agency .t27 (good-time-agency/.agents/worktrees/*)

`turbobot_concierge.t27`, `unified_core.t27`, `whitelabel_engine.t27`, etc. —
whitelabel bot logic. **Not reusable** for the open chat core.

## Bottom line

No existing `.t27` spec contains the full chat core (history merge, send queue,
room-line dedup, thread keys) as pure functions. `course-chat.t27` provides the
reason codes and send plan pattern; `chat-keep.t27` provides the message trim
limit. Everything else in `specs/chat/*.t27` is new ground written for this
repo.

## What is NOT in .t27 yet

- The NDJSON stream parser (only envelope classification in `ndjson.t27`; full
  `JSON.parse` of `{"delta":"..."}` needs the host layer).
- Message struct (no structs in the language; parallel arrays in `history.t27`).
- Actual fetch/XHR, DOM, localStorage, jotai atoms — all host layer.
