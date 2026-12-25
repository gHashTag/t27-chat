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
Its first job is a presentation in star dust.

```bash
npm run gen:home     # specs/chat/home-chat.t27 -> lib/homeChat.gen.ts (T27_SITE = trinity/apps/website)
npm run build:home   # dist/home/{index.html,home.js}
npm run test:home    # the rules: topic, slide count, edits, fallback
```

The host adds its facts and the slide player: `scripts/home-chat-build.mjs` in
`trinity/apps/website`. When the free model is silent, a deck is built from whole
sentences of the site, with their sources.

## Hard-won rules (kept here on purpose)

- Hooks are never nested in hooks — `eslint react-hooks/rules-of-hooks: error`
  and `tests/embed.spec.ts` exist because a nested `useEffect` crashed the
  framed chat with React #321 while the standalone page stayed green.
- The framed entry removes `html.chat-boot` on mount; without that the boot
  spinner covers the chat forever.
- Deploys copy **all** build output, never just the entry chunk: the chat is
  code-split and a partial copy 404s its route chunks.