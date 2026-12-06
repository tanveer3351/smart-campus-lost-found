export async function logoutAndRedirect({ logout, navigate, onNavigate }) {
  await logout()
  onNavigate?.()
  navigate('/', { replace: true })
}
