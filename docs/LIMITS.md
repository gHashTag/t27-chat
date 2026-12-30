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

4. **No JSON parser.** `ndjson.t27` can classify line shapes (`{"delta":…}`,
   `{"ok":true}`, `{"ok":false}`) but cannot extract the delta string. The host
   layer runs `JSON.parse` on lines the spec has already classified.

5. **No function emission.** `constsOf()` extracts `pub const` values only, not
   `pub fn` function bodies. The pure functions (`should_adopt_history`,
   `send_or_queue`, `thread_kind`, `merge_and_trim_count`, `classify`) are
   compiled and their `test` blocks run by `t27run.js`, but they are NOT emitted
   to `gen/`. `chat_history.gen.ts`, `chat_room_lines.gen.ts` are header-only;
   `chat_queue.gen.ts`, `chat_thread.gen.ts`, `chat_ndjson.gen.ts`,
   `chat_limits.gen.ts` contain constants only. The host invokes them through
   `makeProgram().call()` on the compiled AST JSON from `gen/` (see
   `host/index.html`) until the compiler emits them.

   **Compiler change required:** the `t27run.js` evaluator must expose a
   `call(fnName, ...args)` method on the program object returned by
   `makeProgram(ast)` (52 lines added in `scripts/vendor/t27run.js`). This
   enables the host to invoke compiled `.t27` functions at runtime. The
   evaluator source lives in `Trinity-S-AI-DNA/trinity` at
   `apps/website/public/play/t27run.js`; the compiler source (Rust) lives in
   `gHashTag/t27` (`bootstrap/src/compiler.rs`, `compiler/`). The patched file
   The patched file sha256 is `ccf21ff74c67206eed815a6f1532120f8809b50a70a2ec2bd5bac1ce3ef4dea4`.
   A draft PR with the same diff should be opened against
   `Trinity-S-AI-DNA/trinity` and linked here once it exists.

6. **Reduced room_lines spec.** `room_lines.t27` is a count-only dedup/trim
   (`merge_and_trim_count` returns the line count, not the merged list). It does
   not perform true dedup-by-`n` on actual line objects. Full dedup requires
   array/list emission the language does not yet support.

7. **No mutable shared state.** Functions are pure; there is no in-spec queue or
   in-flight map. The host layer holds the jotai atoms and the `inFlight` map.

## The minimum non-.t27 host layer

Everything that touches the outside world goes into `host/` (and, during the
transition period, the existing TS under `src/`/`components/`/`lib/` — until each
slice is replaced). The host layer may:

- Load the compiled `.gen.ts` and `.ast.json` from `gen/`.
- Run `fetch` to `/api/agent/chat`, `/api/rooms/:id`, etc.
- Read/write `localStorage` and jotai atoms.
- Parse NDJSON lines (after `ndjson.t27` classifies them).
- Build DOM, render bubbles, run the composer.
- Assemble Message objects from parallel arrays returned by `history.t27`.

The host layer **must not** contain chat logic: no `shouldAdoptHistory`,
`sendOrQueue`, `threadKeyOf`, dedup-by-n, or reason-code decisions. Those live
in `.t27` and are called by the host layer as pure functions.

## host/index.html breakdown (161 total lines, 137 non-empty)

The script block (lines 36–196) splits into:

- **Type adapters** (~28 lines): `strToCodes`, `boolToU8`, `u8ToBool` — convert
  host strings/booleans to the `[]const u8` / `bool` the .t27 functions take.
  Not chat logic; only a type boundary.
- **Function wrappers** (~28 lines): `shouldAdoptHistory`, `sendOrQueue`,
  `threadKind`, `mergeAndTrimCount`, `classify` — each is a 1–4 line pass-
  through to `program.call('fnName', …)`. No decision trees, no mirrors.
- **UI wiring + demo** (~81 lines): DOM refs, `append()`, `onSend()` with mock
  API fetch, event listeners, and demo output that exercises each compiled
  function.

All chat logic lives in `specs/chat/*.t27` and is invoked via compiled ASTs in
`gen/`. The host holds zero chat logic.

## What a parity test proves

For each `.t27` slice there is a TS test that calls the old TypeScript and the
compiled `.t27` output on identical inputs and asserts identical outputs. The
slice is done when the parity test passes on every input pair in the suite. Only
then is the old TS removed for that slice.

## Wasm hash

`scripts/build-from-specs.mjs` records the sha256 of
`t27_compiler.wasm` in every generated file header and in `gen/WASM_SHA256`.
The same wasm bytes are used by the browser at runtime.

## Pinning the dependency

The player depends on `gHashTag/t27-chat` pinned by commit SHA. Current pin:
`781d763` ("feat: real parity test + docs + screenshots plan"). To update,
change the pin and re-run `node scripts/build-from-specs.mjs` to regenerate
`gen/` from the new specs.

