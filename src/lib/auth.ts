// Cont opțional prin Supabase (magic link). Fără chei în .env, `configured` e false și nimic de aici nu rulează (D19).
import type { SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const configured = !!(url && key)

let client: Promise<SupabaseClient> | null = null
// Încărcat lazy: biblioteca nu intră în chunk-ul inițial.
// PKCE, nu implicit: fluxul implicit pune tokenul în hash și îl golește, ceea ce strică hash router-ul (D16).
const supabase = () =>
  (client ??= import('@supabase/supabase-js').then(m => m.createClient(url!, key!, { auth: { flowType: 'pkce' } })))

export async function startAuth(onUser: (email: string | null) => void) {
  const sb = await supabase()
  sb.auth.onAuthStateChange((_event, session) => onUser(session?.user.email ?? null))
}

export async function sendMagicLink(email: string) {
  const { error } = await (await supabase()).auth.signInWithOtp({
    email,
    options: { emailRedirectTo: location.origin + location.pathname },
  })
  if (error) throw error
}

export async function signOut() {
  const { error } = await (await supabase()).auth.signOut()
  if (error) throw error
}
