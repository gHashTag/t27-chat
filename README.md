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