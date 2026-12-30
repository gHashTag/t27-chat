# Limits of the .t27 language and the host layer

## What the language cannot do (today)

1. **Specs are English-only.** `build.rs` on `gHashTag/t27` fails the build on any
   Cyrillic in specs. Cyrillic may appear only inside string literals, and even
   then the toolchain is English-first. All spec identifiers, comments and docs:
   English.

2. **No structs.** There is no `struct`/`record` type. A message (role + text +
   attachments + surface + thinking + tools) cannot be one value. Workaround:
   parallel arrays (roles[], texts[], …) as in `history.t27`. The host layer
   assembles real Message objects from them.

3. **No I/O, no network, no DOM.** No `fetch`, no `localStorage`, no `document`,
   no `window`, no file system access. A `.t27` spec is pure computation over
   passed-in values.

5. **No JSON parser.** `ndjson.t27` can classify line shapes (`{"delta":…}`,
   `{"ok":true}`, `{"ok":false}`) but cannot extract the delta string. The host
   layer runs `JSON.parse` on lines the spec has already classified.

7. **No function emission.** `constsOf()` extracts `pub const` values only, not
   `pub fn` function bodies. The pure functions (`should_adopt_history`,
   `send_or_queue`, `thread_kind`, `merge_and_trim_count`, `classify`) are
   compiled and their `test` blocks run by `t27run.js`, but they are NOT emitted
   to `gen/`. `chat_history.gen.ts`, `chat_room_lines.gen.ts` are header-only;
   `chat_queue.gen.ts`, `chat_thread.gen.ts`, `chat_ndjson.gen.ts`,
   `chat_limits.gen.ts` contain constants only. The host layer mirrors these
   functions as plain JS (see `host/index.html`) until the compiler emits them.

   **Compiler change required:** the `t27run.js` evaluator must expose a
   `call(fnName, ...args)` method on the program object returned by
   `makeProgram(ast)` (52 lines added in `scripts/vendor/t27run.js`). This
   enables the host to invoke compiled `.t27` functions at runtime. The
   upstream location for the evaluator is `t27-cc-verify/apps/website/public/play/t27run.js`;
   the compiler source lives in `gHashTag/t27` (`bootstrap/src/compiler.rs`,
   `compiler/`). The patched file sha256 is `8df6382360a665ae3496bd501993c33f70aaf39bc1a28621151c56140072560c`.

7. **Reduced room_lines spec.** `room_lines.t27` is a count-only dedup/trim
   (`merge_and_trim_count` returns the line count, not the merged list). It does
   not perform true dedup-by-`n` on actual line objects. Full dedup requires
   array/list emission the language does not yet support.

5. **No mutable shared state.** Functions are pure; there is no in-spec queue or
   in-flight map. The host layer holds the jotai atoms and the `inFlight` map.

## The minimum non-.t27 host layer

Everything that touches the outside world goes into `host/` (and, during the
transition period, the existing TS under `src/`/`components/`/`lib/` — until each
slice is replaced). The host layer may:

- Load the compiled `.gen.ts` from `gen/`.
- Run `fetch` to `/api/agent/chat`, `/api/rooms/:id`, etc.
- Read/write `localStorage` and jotai atoms.
- Parse NDJSON lines (after `ndjson.t27` classifies them).
- Build DOM, render bubbles, run the composer.
- Assemble Message objects from parallel arrays returned by `history.t27`.

The host layer **must not** contain chat logic: no `shouldAdoptHistory`,
`sendOrQueue`, `threadKeyOf`, dedup-by-n, or reason-code decisions. Those live
in `.t27` and are called by the host layer as pure functions.

## What a parity test proves

For each `.t27` slice there is a TS test that calls the old TypeScript and the
generated `.gen.ts` on identical inputs and asserts identical outputs. The slice
is done when the parity test passes on every input pair in the suite. Only then
is the old TS removed for that slice.

## Wasm hash

`scripts/build-from-specs.mjs` records the sha256 of
`t27_compiler.wasm` in every generated file header and in `gen/WASM_SHA256`.
The same wasm bytes are used by the browser at runtime.
