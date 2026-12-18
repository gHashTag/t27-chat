// t27-chat — library entry (component embedding for React hosts).
//
//   import { CourseChat } from 't27-chat'
//   <CourseChat course="vibecoding" lessonNo={1} />
//
// The iframe/embed path is src/embed.tsx (built as t27-chat-embed.js); hosts
// that want zero coupling embed that bundle, hosts that already run React use
// this entry. One source of truth: this repository.
export { default as CourseChat } from '../components/CourseChat'
export { CourseChatComposer } from '../components/CourseChatComposer'
export { default as ChatAgentStrip } from '../components/ChatAgentStrip'