// The thinking state: shown the moment a message is in flight, before the first
// token. The 2026-12-18 complaint was "не видно, что модель думает" — the client
// set streamingText to '' on send and rendered nothing until the first delta,
// so a 3-8s backend wait looked like a dead chat. The words are law
// (CHAT_WORKING / CHAT_WORKING_RU); only the motion is new here.
//
// Pattern follows current best practice (Claude's shimmer, ChatGPT's animated
// dots): three pulsing dots + the law text, replaced token-by-token by the
// streaming answer, which ends in a blinking caret while the stream is open.

export const THINK_CSS = `
@keyframes cc-think-dot{0%,60%,100%{opacity:.25;transform:translateY(0)}30%{opacity:1;transform:translateY(-2px)}}
@keyframes cc-caret{0%,49%{opacity:1}50%,100%{opacity:0}}
.cc-think{display:flex;align-items:center;gap:8px;color:#8a8a8a;border-style:dashed;white-space:nowrap}
.cc-think-dots{display:inline-flex;gap:4px;flex:none}
.cc-think-dots i{width:4px;height:4px;border-radius:50%;background:#8a8a8a;animation:cc-think-dot 1.2s ease-in-out infinite}
.cc-think-dots i:nth-child(2){animation-delay:.15s}
.cc-think-dots i:nth-child(3){animation-delay:.3s}
.cc-caret{display:inline-block;width:7px;height:14px;margin-left:2px;vertical-align:-2px;background:#f2f2f2;animation:cc-caret 1s steps(1) infinite}
@media (prefers-reduced-motion:reduce){.cc-think-dots i,.cc-caret{animation:none}.cc-caret{opacity:.6}}
/* Markdown bubbles: the law sheet gives .cc-m white-space:pre-wrap (raw text);
   markdown builds elements, so it needs normal flow and block styling. */
.cc-md{white-space:normal}
.cc-md p{margin:0 0 6px}.cc-md p:last-child{margin-bottom:0}
.cc-md ul,.cc-md ol{margin:0 0 6px;padding-left:18px}
.cc-md li{margin:0 0 2px}
.cc-md .cc-h{font-weight:600;font-size:15px}
.cc-md code{font:500 12px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;background:#ffffff14;border:1px solid #ffffff1f;border-radius:4px;padding:1px 4px}
.cc-md pre{margin:0 0 6px;padding:8px 10px;background:#ffffff0d;border:1px solid #ffffff1f;border-radius:6px;overflow:auto}
.cc-md pre code{background:none;border:0;padding:0;font-size:12px;white-space:pre}
.cc-md a{color:#9ecbff;text-underline-offset:2px}
.cc-md .cc-hr{border:0;border-top:1px solid #fff3;margin:4px 0}
`

export function ChatThinking({ label }: { label: string }) {
  return (
    <div className="cc-m cc-think" role="status">
      <span className="cc-think-dots" aria-hidden="true"><i /><i /><i /></span>
      <span>{label}</span>
    </div>
  )
}

/** Blinking caret rendered at the end of an open stream. */
export function StreamCaret() {
  return <span className="cc-caret" aria-hidden="true" />
}