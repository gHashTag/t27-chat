/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_CHAT_API_BASE?: string
  readonly VITE_CHAT_OFFLINE?: string
}
interface ImportMeta {
  readonly env: ImportMetaEnv
}
