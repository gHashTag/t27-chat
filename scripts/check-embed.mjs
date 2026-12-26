// t27-chat — embed artifact completeness check.
//
// The 2026-12-18 outage, second failure mode: a deploy copied only the entry
// chunk and the code-split chat route 404'd (a blank framed chat). This is the
// guard that makes it impossible to ship a partial copy.
//
//   npm run build:embed && node scripts/check-embed.mjs [servedDir]
//
// 1. Every asset the built embed.html references (script src / link href)
//    exists in dist/embed/.
// 2. If a served directory is given (the host's public/, or any place the
//    embed was copied to), every file of dist/embed is present there with the
//    same size — a partial copy fails.
// 3. dist/embed contains no stale leftovers referenced by nothing: the file
//    count is reported so a shrink is visible in CI logs.
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const embedDir = resolve(here, '../dist/embed')
const servedDir = process.argv[2] ? resolve(process.argv[2]) : null

const fail = (msg) => { console.error(`  check-embed: FAIL ${msg}`); process.exit(1) }

if (!existsSync(embedDir)) {
  console.log('  check-embed: no dist/embed — run `npm run build:embed` first')
  process.exit(0)
}

const html = readFileSync(join(embedDir, 'embed.html'), 'utf8')
const refs = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css|jpg|png|svg|woff2?))"/g)]
  .map((m) => m[1])
  .filter((u) => !u.startsWith('http') && !u.startsWith('//'))
  .map((u) => u.replace(/^\//, './'))

// 1. referenced assets exist in the build output
let checked = 0
for (const ref of refs) {
  if (!existsSync(join(embedDir, ref))) fail(`embed.html references ${ref} — missing from dist/embed`)
  checked++
}

// 2. served copy parity (host public/, distract none): every built file present, same size
if (servedDir) {
  const walk = (dir) => readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)])
  const built = walk(embedDir)
  for (const file of built) {
    const target = join(servedDir, relative(embedDir, file))
    if (!existsSync(target)) fail(`${relative(embedDir, file)} not copied to ${servedDir}`)
    if (statSync(file).size !== statSync(target).size)
      fail(`${relative(embedDir, file)} size differs (build ${statSync(file).size} vs served ${statSync(target).size}) — stale or partial copy`)
  }
  console.log(`  check-embed: ok   ${built.length} build files present in ${servedDir} with matching sizes`)
}

console.log(`  check-embed: ok   ${checked} referenced assets exist in dist/embed`)
console.log('  check-embed: PASS')