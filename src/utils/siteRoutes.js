const ABOUT_HOST = 'about.monjoy.com'
const APP_ORIGIN = 'https://monjoy.com'

export function siteRoutes(host) {
  const hostname = host?.split(':')[0].toLowerCase()
  const about = hostname === ABOUT_HOST
  const app = hostname === 'monjoy.com' || hostname === 'www.monjoy.com'
  return {
    about,
    appOrigin: about ? APP_ORIGIN : '',
    aboutUrl: app || about ? `https://${ABOUT_HOST}/` : '/about',
  }
}
