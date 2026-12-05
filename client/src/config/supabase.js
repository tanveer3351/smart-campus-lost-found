import { createClient } from '@supabase/supabase-js'

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

export function resolveSupabaseConfig(environment = {}) {
  const urlValue = environment.VITE_SUPABASE_URL?.trim()
  const keyValue =
    environment.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    environment.VITE_SUPABASE_ANON_KEY?.trim()

  if (!urlValue || !keyValue || /\s/.test(keyValue)) {
    return {
      config: null,
      error:
        'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY (or VITE_SUPABASE_ANON_KEY) in client/.env.',
    }
  }

  let url
  try {
    url = new URL(urlValue)
  } catch {
    return {
      config: null,
      error: 'Supabase configuration is invalid. Check VITE_SUPABASE_URL.',
    }
  }

  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash ||
    (url.protocol === 'http:' && !LOCAL_HOSTS.has(url.hostname))
  ) {
    return {
      config: null,
      error: 'Supabase configuration is invalid. Check VITE_SUPABASE_URL.',
    }
  }

  return {
    config: {
      url: url.origin,
      key: keyValue,
    },
    error: null,
  }
}

export function createConfiguredSupabaseClient(
  config,
  clientFactory = createClient,
) {
  if (!config) {
    return null
  }

  return clientFactory(config.url, config.key, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
    },
  })
}

const supabaseConfiguration = resolveSupabaseConfig(import.meta.env ?? {})

export const supabaseConfigurationError = supabaseConfiguration.error
export const supabaseClient = createConfiguredSupabaseClient(
  supabaseConfiguration.config,
)
