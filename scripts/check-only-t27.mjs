#!/usr/bin/env node
// scripts/check-only-t27.mjs -- the "only .t27" gate.
//
// Fails if a new hand-written .ts / .tsx / .js file appears outside host/.
// Existing TypeScript stays until it is replaced by generated code slice by
// slice; this rule prevents the chat logic from creeping back into TS.
//
// Usage: node scripts/check-only-t27.mjs [--from-ref <ref>]
//
// Without --from-ref it compares the working tree against HEAD's tree.

import { execSync } from 'node:child_process'

const fail = (why) => { console.error(`check-only-t27: ${why}`); process.exit(1) }

function git(args) {
  return execSync(`git ${args.join(' ')}`, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim()
}

const fromRef = process.argv.includes('--from-ref')
  ? process.argv[process.argv.indexOf('--from-ref') + 1]
  : 'HEAD'

// Files added or modified in the working tree relative to the ref.
let listed
try {
  listed = git(['diff', '--name-only', '--diff-filter=AM', fromRef, '--'])
} catch {
  listed = git(['ls-files', '--others', '--exclude-standard', '--'])
}

const changed = listed.split('\n').filter(Boolean)
const bad = changed.filter(f => {
  if (!f.match(/\.(ts|tsx|js)$/)) return false
  // host/ is the thin loader layer: no chat logic allowed there either, but it's
  // the only place non-.t27 code may live. tests/ holds parity tests against the
  // old TypeScript — also allowed.
    if (f.startsWith('host/')) return false
    if (f.startsWith('tests/')) return false
  return true
})

if (bad.length > 0) {
  fail(`new hand-written files outside host/ (must be .t27 only):\n  ${bad.join('\n  ')}`)
}

console.log(`check-only-t27: ${changed.length} changed file(s), ${bad.length} outside host/ -- ok`)
