/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Supabase project URL, for example https://abcdefghijklm.supabase.co */
  readonly VITE_SUPABASE_URL?: string
  /** Supabase anon (publishable) key. Never the service role key. */
  readonly VITE_SUPABASE_ANON_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
