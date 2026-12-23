import type { Backend } from '../types'
import { createDemoBackend } from './demo'
import { createSupabaseBackend } from './supabase'

const url = process.env.EXPO_PUBLIC_SUPABASE_URL
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY

/** With no Supabase project configured the app runs on its own, with pretend friends. */
export const isDemo = !url || !key

export const backend: Backend = url && key ? createSupabaseBackend(url, key) : createDemoBackend()
