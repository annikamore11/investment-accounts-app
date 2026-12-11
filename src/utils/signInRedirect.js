const platformPaths = new Set(['/journey', '/account'])
const returnPaths = new Set([...platformPaths, '/account?section=preferences'])

export function platformReturnPath(pathname, searchParams) {
  const path = pathname.replace(/\/$/, '')
  if (!platformPaths.has(path)) return null
  return path === '/account' && searchParams.get('section') === 'preferences'
    ? '/account?section=preferences'
    : path
}

export function signInDestination(next, startPage) {
  if (returnPaths.has(next)) return next
  return startPage === 'home' ? '/' : '/journey'
}
