const portValue = process.env.PORT?.trim()
const clientOriginValue = process.env.CLIENT_ORIGIN?.trim()
const nodeEnvValue = process.env.NODE_ENV?.trim()
const supabaseUrlValue = process.env.SUPABASE_URL?.trim()
const supabaseKeyValue =
  process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
  process.env.SUPABASE_ANON_KEY?.trim()
const supabaseServiceRoleKeyValue =
  process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
const configurationErrors = []

if (!portValue || !/^\d+$/.test(portValue)) {
  configurationErrors.push('PORT must be an integer between 1 and 65535.')
}

const port = Number(portValue)
if (Number.isInteger(port) && (port < 1 || port > 65535)) {
  configurationErrors.push('PORT must be an integer between 1 and 65535.')
}

let clientOrigin
if (!clientOriginValue) {
  configurationErrors.push('CLIENT_ORIGIN is required.')
} else {
  try {
    const parsedOrigin = new URL(clientOriginValue)
    if (
      !['http:', 'https:'].includes(parsedOrigin.protocol) ||
      parsedOrigin.origin !== clientOriginValue
    ) {
      configurationErrors.push('CLIENT_ORIGIN must be an HTTP(S) origin without a path.')
    } else {
      clientOrigin = parsedOrigin.origin
    }
  } catch {
    configurationErrors.push('CLIENT_ORIGIN must be a valid HTTP(S) origin.')
  }
}

let supabaseUrl
if (!supabaseUrlValue) {
  configurationErrors.push('SUPABASE_URL is required.')
} else {
  try {
    const parsedUrl = new URL(supabaseUrlValue)
    const isLocalHost = ['localhost', '127.0.0.1', '[::1]'].includes(
      parsedUrl.hostname,
    )
    if (
      !['http:', 'https:'].includes(parsedUrl.protocol) ||
      parsedUrl.username ||
      parsedUrl.password ||
      parsedUrl.pathname !== '/' ||
      parsedUrl.search ||
      parsedUrl.hash ||
      (parsedUrl.protocol === 'http:' && !isLocalHost)
    ) {
      configurationErrors.push(
        'SUPABASE_URL must be an HTTPS project URL or a local HTTP URL without a path.',
      )
    } else {
      supabaseUrl = parsedUrl.origin
    }
  } catch {
    configurationErrors.push('SUPABASE_URL must be a valid project URL.')
  }
}

if (!supabaseKeyValue || /\s/.test(supabaseKeyValue)) {
  configurationErrors.push(
    'SUPABASE_PUBLISHABLE_KEY or SUPABASE_ANON_KEY is required.',
  )
}

if (
  !supabaseServiceRoleKeyValue ||
  /\s/.test(supabaseServiceRoleKeyValue) ||
  supabaseServiceRoleKeyValue === supabaseKeyValue
) {
  configurationErrors.push(
    'SUPABASE_SERVICE_ROLE_KEY must be configured as a server-only key.',
  )
}

if (!['development', 'test', 'production'].includes(nodeEnvValue)) {
  configurationErrors.push('NODE_ENV must be development, test, or production.')
}

if (configurationErrors.length > 0) {
  throw new Error(
    `Invalid backend environment configuration:\n${configurationErrors
      .map((error) => `- ${error}`)
      .join('\n')}\nSet these values in server/.env or the process environment.`,
  )
}

const env = Object.freeze({
  port,
  clientOrigin,
  nodeEnv: nodeEnvValue,
  supabaseUrl,
  supabasePublicKey: supabaseKeyValue,
  supabaseServiceRoleKey: supabaseServiceRoleKeyValue,
})

export default env
