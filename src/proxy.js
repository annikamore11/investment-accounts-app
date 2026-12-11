import { convexAuthNextjsProxy, nextjsProxyRedirect } from '@/utils/convexAuth'
import { platformReturnPath } from '@/utils/signInRedirect'

export default convexAuthNextjsProxy(async (request, { isAuthenticated }) => {
  const { pathname, searchParams } = request.nextUrl
  const next = platformReturnPath(pathname, searchParams)
  if (next && !(await isAuthenticated())) {
    return nextjsProxyRedirect(request, `/login?${new URLSearchParams({ next })}`)
  }
})

export const config = {
  matcher: [
    '/((?!auth(?:/|$)|_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
  ],
}
