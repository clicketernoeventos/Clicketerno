declare global { interface Window { CAPTAIN_CONFIG?: { supabaseUrl?: string; supabaseAnonKey?: string } } }
const c = window.CAPTAIN_CONFIG ?? {}
export const SUPABASE_URL = (c.supabaseUrl ?? '').replace(/\/+$/, '')
export const SUPABASE_KEY = c.supabaseAnonKey ?? ''
export const CONFIGURADO = Boolean(SUPABASE_URL && SUPABASE_KEY)
