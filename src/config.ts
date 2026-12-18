// t27-chat — runtime config (endpoints are config, never hard-coded call sites).
//
// The generated default (lib/courseLadder.generated.ts → renderBase) stays the
// fallback; hosts override the backend through the build environment:
//   VITE_CHAT_API_BASE=https://my-backend.example
// so the same build of this repo can point at any deployment, and no host
// URL is baked into code.
import { LADDER } from '../lib/courseLadder.generated'

const env = (import.meta.env ?? {}) as Record<string, string | undefined>

export const chatConfig = {
  /** Backend for the chat routes (/api/course/…). Override with VITE_CHAT_API_BASE. */
  apiBase: (env.VITE_CHAT_API_BASE || LADDER.renderBase || '').replace(/\/+$/, ''),
  /** Whether the backend calls are skipped entirely (local/demo mode). */
  offline: env.VITE_CHAT_OFFLINE === '1',
} as const