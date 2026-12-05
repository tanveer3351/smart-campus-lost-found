const portValue = process.env.PORT?.trim()
const clientOriginValue = process.env.CLIENT_ORIGIN?.trim()
const nodeEnvValue = process.env.NODE_ENV?.trim()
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
})

export default env
