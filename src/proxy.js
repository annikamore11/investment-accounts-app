import { NextResponse } from 'next/server'
import { siteRoutes } from '@/utils/siteRoutes'
import { convexAuthNextjsProxy, nextjsProxyRedirect } from '@/utils/convexAuth'
import { platformReturnPath } from '@/utils/signInRedirect'

export default convexAuthNextjsProxy(async (request, { isAuthenticated }) => {
  const { pathname, search } = request.nextUrl
  const { about, appOrigin, aboutUrl } = siteRoutes(request.headers.get('host'))
  if (about && pathname === '/') {
    const landing = request.nextUrl.clone()
    landing.pathname = '/about'
    return NextResponse.rewrite(landing)
  }
  if (pathname === '/about' && aboutUrl !== '/about') {
    return NextResponse.redirect(aboutUrl + search)
  }
  if (about && ['/login', '/account', '/journey'].includes(pathname)) {
    return NextResponse.redirect(appOrigin + pathname + search)
  }
  const next = platformReturnPath(pathname)
  if (next && !(await isAuthenticated())) {
    return nextjsProxyRedirect(request, `/login?${new URLSearchParams({ next })}`)
  }
})

export const config = {
  matcher: [
    '/((?!auth(?:/|$)|_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
  ],
}
