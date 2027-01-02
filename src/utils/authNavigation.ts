export function postLoginDestination(value: unknown): string {
  if (
    typeof value !== 'string' ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\')
  ) {
    return '/dashboard'
  }

  const routes = [
    '/dashboard',
    '/transactions',
    '/budgets',
    '/goals',
    '/portfolio',
    '/mentor',
    '/education',
    '/insights',
    '/reports',
    '/settings',
  ]

  if (
    routes.includes(value) ||
    /^\/education\/[A-Za-z0-9_-]+$/.test(value)
  ) {
    return value
  }

  return '/dashboard'
}
