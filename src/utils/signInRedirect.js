// The pages that need an account behind them. The proxy bounces a
// signed-out visitor off one of these to /login?next=<path>, and the sign-in
// screen sends them back to it afterwards.
const platformPaths = new Set(['/journey', '/account'])

export function platformReturnPath(pathname) {
  const path = pathname.replace(/\/$/, '')
  return platformPaths.has(path) ? path : null
}

// Back where they were headed, or the app itself. There used to be a
// per-account "open after sign-in" preference here; both of its values led
// to the same screen, so it chose nothing (see startPage in convex/schema.ts).
export function signInDestination(next) {
  return platformPaths.has(next) ? next : '/'
}
