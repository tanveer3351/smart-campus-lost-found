export async function logoutAndRedirect({ logout, navigate, onNavigate }) {
  await logout()
  onNavigate?.()
  navigate('/login', { replace: true })
}
