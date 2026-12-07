const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])
const EMAIL_CONFIRMATION_PATH = '/email-confirmation'
const PASSWORD_RESET_PATH = '/reset-password'

function resolveRedirect(value, expectedPath, appOrigin) {
  if (typeof value !== 'string' || value.trim() === '') {
    return null
  }

  try {
    const url = new URL(value.trim())
    if (
      url.pathname !== expectedPath ||
      url.search ||
      url.hash ||
      url.username ||
      url.password ||
      !['http:', 'https:'].includes(url.protocol) ||
      (url.protocol === 'http:' && !LOCAL_HOSTS.has(url.hostname))
    ) {
      return null
    }

    if (appOrigin && url.origin !== new URL(appOrigin).origin) {
      return null
    }

    return url.href
  } catch {
    return null
  }
}

export function resolveAuthRedirects(environment = {}, appOrigin) {
  const emailRedirectTo = resolveRedirect(
    environment.VITE_SUPABASE_EMAIL_REDIRECT_URL,
    EMAIL_CONFIRMATION_PATH,
    appOrigin,
  )
  const passwordResetRedirectTo = resolveRedirect(
    environment.VITE_SUPABASE_PASSWORD_RESET_REDIRECT_URL,
    PASSWORD_RESET_PATH,
    appOrigin,
  )

  return {
    emailRedirectTo,
    passwordResetRedirectTo,
    emailRedirectError: emailRedirectTo
      ? null
      : 'Email verification redirect is not configured. Set VITE_SUPABASE_EMAIL_REDIRECT_URL to the application email-confirmation URL.',
    passwordResetRedirectError: passwordResetRedirectTo
      ? null
      : 'Password recovery redirect is not configured. Set VITE_SUPABASE_PASSWORD_RESET_REDIRECT_URL to the application reset-password URL.',
  }
}

const authRedirects = resolveAuthRedirects(
  import.meta.env ?? {},
  typeof window === 'undefined' ? undefined : window.location.origin,
)

export default authRedirects
