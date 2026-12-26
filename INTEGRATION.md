# t27-chat — integration contract

The chat lives here, once. Hosts (`trinity-lesson`, `t27-uikit`, `t27-ui-kit`,
any future app) do **not** copy chat files and do not hand-edit them. They embed
one of two artefacts built from this repo, pinned to a version.

## Two ways to embed

### A. iframe (zero coupling — used by the course pages)

```html
<iframe
  style="width:min(340px,calc(100vw - 32px));height:min(520px,calc(100dvh - 96px));border:0"
  src="/path/to/embed/t27-chat-embed.html?v=blackglass2&bg=1&lang=ru#/course-chat?course=vibecoding&lessonNo=1"
></iframe>
```

Serve `embed.html` + `dist/embed/` from any static path (the bundle is
self-contained except React, which is bundled in). The hash carries the lesson
context; `?v=blackglass2&bg=1&lang=ru` selects the black-glass skin and language.

**Params** (in the `#/course-chat?…` hash): `course`, `lessonNo`, `lesson`,
`title`, `goal`, `lessonText`, `lang`.

**Events** (posted to `window.parent`, origin-checked):

| message | when |
|---------|------|
| `{ type: 't27-chat:ready', href }` | the chat mounted |
| `{ type: 't27-chat:lesson', href }` | the chat followed a parent `hashchange` |
| `{ type: 't27-chat:open' }` / `{ type: 't27-chat:close' }` | panel state (hosts may mirror it) |

The host may close the chat by posting `{ type: 't27-chat:shut' }` into the
iframe's `contentWindow`.

### B. React component (for hosts already running React)

```bash
npm install github:gHashTag/t27-chat#v0.1.0
```

```tsx
import { CourseChat } from 't27-chat'
<CourseChat course="vibecoding" lessonNo={1} embed />
```

### C. The main page (`dist/home`)

Serve `dist/home/*` next to `facts.<lang>.json`, `plates.json` and `deck.html`.
Frame it as `index.html?lang=ru|en`. The page sets `window.t27hold = true` once a
conversation exists: a host that turns pages on scroll must then stay. A link
inside an answer calls `parent.t27Go(view, id)` when the host has it.

## Rules for hosts

1. **One source of truth.** Chat fixes land in `t27-chat` (here), never in the
   host's copy. A host that needs a chat change opens a PR here.
2. **Version pin.** iframe hosts serve a tagged build; React hosts install a git
   tag. `latest` is never consumed directly.
3. **No shared files with the host** except the package version. The chat
   bundles its styles (`lib/courseChat.gen.ts` holds the CSS string) and its
   agent-kit molecules; nothing is imported from the host.
4. **Backend endpoints are config, not code.** `lib/courseChat.gen.ts` reads the
   API base from the build environment; secrets never enter this repo.
5. **Gate before merge:** `npm run lint` (react-hooks `rules-of-hooks: error`,
   run locally by the lefthook pre-commit on staged files), `npm test` (the
   iframe test in `tests/embed.spec.ts` must pass), `npm run check:embed`
   (every asset the built embed references exists, and any served copy of
   `dist/embed` matches it file-for-file — the partial-copy guard). All three
   also run in CI (`.github/workflows/ci.yml`).

## What moved here (from t27-uikit-dd5ffc664, history preserved)

| path here | was |
|-----------|-----|
| `components/CourseChat.tsx` | `apps/website/src/components/CourseChat.tsx` |
| `components/CourseChatComposer.tsx` | `apps/website/src/components/CourseChatComposer.tsx` |
| `components/ChatAgentStrip.tsx` | `apps/website/src/components/ChatAgentStrip.tsx` |
| `lib/courseChat.gen.ts` | `apps/website/src/lib/courseChat.gen.ts` (words, numbers, CSS, API client) |
| `lib/courseLadder.generated.ts` | `apps/website/src/lib/courseLadder.generated.ts` |
| `lib/ecsmHudApp.ts` | `apps/website/src/lib/ecsmHudApp.ts` (event/state layer) |
| `lib/kitAgent.tsx`, `lib/kitAgent.gen.ts`, `lib/kitMetal.ts`, `lib/kitTokens.ts` | the agent-kit molecules the chat footer renders |
| `specs/chat/course-chat.t27`, `specs/chat/course_avatar_lipsync.t27` | the law files the generator lowers |

Extraction kept authorship and dates (`git filter-repo --path …`), so
`git log -- components/CourseChat.tsx` shows the chat's whole history.