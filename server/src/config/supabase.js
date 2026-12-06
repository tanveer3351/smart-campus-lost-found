import { createClient } from '@supabase/supabase-js'
import env from './env.js'

function createAuthOptions() {
  return {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  }
}

export const supabaseAuthClient = createClient(
  env.supabaseUrl,
  env.supabasePublicKey,
  createAuthOptions(),
)

export const supabasePublicClient = createClient(
  env.supabaseUrl,
  env.supabasePublicKey,
  createAuthOptions(),
)

export function createUserSupabaseClient(accessToken) {
  if (typeof accessToken !== 'string' || accessToken.trim().length === 0) {
    throw new TypeError('A verified Supabase access token is required.')
  }

  return createClient(env.supabaseUrl, env.supabasePublicKey, {
    ...createAuthOptions(),
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  })
}
