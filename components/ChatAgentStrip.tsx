// The agent that reads the real chat, in context (owner, 2026-12-17).
// Two calm rows: row 1 is the status (agent count), row 2 is the quiet kit
// mode controls on one line. Both rows are compact — no tall padding, no
// borderBottom on the first row — so the log above keeps its room and the
// newest message is the one you see.
import { AgPermMode, AgRunningNow, ensureAgentKitCss } from '../lib/kitAgent'
import { useEffect, useState } from 'react'

export default function ChatAgentStrip({ context }: { context?: string | null }) {
  const [mode, setMode] = useState<'manual' | 'acceptEdits' | 'plan' | 'auto'>('manual')
  useEffect(() => { ensureAgentKitCss() }, [])
  return (
    <div
      data-testid="chat-agent-strip"
      aria-label="Agent context"
      style={{
        display: 'flex', flexDirection: 'column', gap: 0,
        padding: '4px 14px 6px',
        borderTop: '1px solid rgba(255,255,255,0.08)',
        fontFamily: 'Outfit, system-ui, sans-serif',
        minWidth: 0, flex: '0 0 auto',
      }}
    >
      {/* row 1: status */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10,
        minWidth: 0, flexShrink: 0,
      }}>
        <AgRunningNow count={1} label="1 agent" style={{ flexShrink: 0, whiteSpace: 'nowrap' }} />
      </div>
      {/* row 2: mode controls, one line */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10,
        minWidth: 0, flexShrink: 0, overflowX: 'auto',
      }}>
        <AgPermMode mode={mode} onChange={setMode} compact />
      </div>
    </div>
  )
}