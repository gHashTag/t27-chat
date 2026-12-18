// t27-chat — embed entry (iframe bundle).
//
// Contract with the host page (the integrator):
//   iframe src:  /path/to/embed.html?v=blackglass2&bg=1&lang=ru#/course-chat?course=<id>&lessonNo=<n>
//   params (hash #/course-chat?...):
//     course, lessonNo, lesson, title, goal, lessonText, lang
//   events posted to the parent (window.parent.postMessage):
//     { type: 't27-chat:ready',  href }
//     { type: 't27-chat:open' }  / { type: 't27-chat:close' }
//     { type: 't27-chat:lesson', href }   // chat followed a parent hashchange
//   the host may close the chat with:  iframe.contentWindow.postMessage({type:'t27-chat:shut'}, '*')
//
// Mounting: the app renders into #root; index.html sets html.chat-boot while
// framed — this entry removes it on mount so the boot spinner never sticks.
import { createRoot } from 'react-dom/client'
import CourseChat from '../components/CourseChat'

document.documentElement.classList.remove('chat-boot')

function post(msg: Record<string, unknown>) {
  if (window.parent && window.parent !== window) {
    try { window.parent.postMessage(msg, window.location.origin) } catch { /* cross-origin: skip */ }
  }
}

// Follow the parent lesson (the host drives navigation, the chat follows).
try {
  window.parent?.addEventListener('hashchange', () => {
    post({ type: 't27-chat:lesson', href: window.parent.location.href })
  })
} catch { /* cross-origin parent: the chat reads its own hash instead */ }

post({ type: 't27-chat:ready', href: window.location.href })

// The embed reads course/lessonNo from its own hash; the prop seeds the first
// paint before the parent sync lands (the chat self-corrects from the parent).
const q = new URLSearchParams((window.location.hash.split('?')[1] || ''))
createRoot(document.getElementById('root')!).render(
  <CourseChat course={q.get('course') || 'vibecoding'} embed />
)