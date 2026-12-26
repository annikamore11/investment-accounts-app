import test from 'node:test'
import assert from 'node:assert/strict'
import { siteRoutes } from '@/utils/siteRoutes'

test('the About host sends budget and account actions to the main app', () => {
  const page = siteRoutes('ABOUT.monjoy.com:443')
  assert.equal(page.about, true)
  assert.equal(page.appOrigin, 'https://monjoy.com')
  for (const host of ['monjoy.com', 'www.monjoy.com']) {
    const app = siteRoutes(host)
    assert.equal(app.about, false)
    assert.equal(app.aboutUrl, 'https://about.monjoy.com/')
  }
})

test('local and preview builds keep About and account links on the same origin', () => {
  for (const host of ['localhost:3000', 'investment-accounts-app.vercel.app', 'about.monjoy.com.example.org', null]) {
    assert.deepEqual(siteRoutes(host), { about: false, appOrigin: '', aboutUrl: '/about' })
  }
})
