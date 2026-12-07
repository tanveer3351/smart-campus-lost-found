import { createClient } from '@supabase/supabase-js'
import env from './env.js'

function createClientOptions(apiKey) {
  const isNewApiKey =
    apiKey.startsWith('sb_publishable_') || apiKey.startsWith('sb_secret_')

  return {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
    ...(isNewApiKey
      ? {
          global: {
            fetch: (input, init) => {
              const headers = new Headers(init?.headers)
              if (headers.get('authorization') === `Bearer ${apiKey}`) {
                headers.delete('authorization')
              }
              return globalThis.fetch(input, { ...init, headers })
            },
          },
        }
      : {}),
  }
}

export const supabaseAuthClient = createClient(
  env.supabaseUrl,
  env.supabasePublicKey,
  createClientOptions(env.supabasePublicKey),
)

export const supabasePublicClient = createClient(
  env.supabaseUrl,
  env.supabasePublicKey,
  createClientOptions(env.supabasePublicKey),
)

export const supabaseServiceRoleClient = createClient(
  env.supabaseUrl,
  env.supabaseServiceRoleKey,
  createClientOptions(env.supabaseServiceRoleKey),
)

export function createUserSupabaseClient(accessToken) {
  if (typeof accessToken !== 'string' || accessToken.trim().length === 0) {
    throw new TypeError('A verified Supabase access token is required.')
  }

  return createClient(env.supabaseUrl, env.supabasePublicKey, {
    ...createClientOptions(env.supabasePublicKey),
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  })
}
