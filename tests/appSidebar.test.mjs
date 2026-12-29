import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const sidebar = readFileSync('src/components/AppSidebar.jsx', 'utf8')
const home = readFileSync('src/components/Home.jsx', 'utf8')
const account = readFileSync('src/components/user/AccountSettings.jsx', 'utf8')

const shells = [['Home.jsx', home], ['AccountSettings.jsx', account]]

test('both menus share the snapshot, action plan and resources, with topic links on completed Home', () => {
  const sections = sidebar.slice(sidebar.indexOf('const SECTIONS'), sidebar.indexOf('const MOBILE_NAV_ITEMS'))
  assert.deepEqual([...sections.matchAll(/id: '([^']+)'/g)].map(match => match[1]), ['answers', 'actions', 'resources'])
  assert.match(sidebar, /const MOBILE_NAV_ITEMS = \[[^\]]*\.\.\.SECTIONS/)
  assert.match(sidebar, /SECTIONS\.map\(/)
  const dashboard = readFileSync('src/components/FlightPlanDashboard.jsx', 'utf8')
  assert.match(dashboard, /<SectionDetails id=\{detailTopic\}/)
  assert.doesNotMatch(dashboard, /<SectionDashboards [^>]*schedules=/)
  assert.doesNotMatch(home, /<AutomationPage/)
  assert.match(home, /handleGoToTopic\('actions', 'automation'\)/)
  assert.match(home, /activeTopic === 'resources'/)
})

test('Settings toggles on activation and stays open when pointer or focus leaves', () => {
  const row = sidebar.slice(sidebar.indexOf('const SettingsRow'), sidebar.indexOf('const SettingsPanel'))
  assert.match(row, /onClick=\{onToggle\}/)
  assert.match(row, /aria-expanded=\{open\}/)
  assert.doesNotMatch(row, /onPointerEnter|onFocus/)
  assert.match(sidebar, /onToggle=\{\(\) => setSettingsOpen\(\(open\) => !open\)\}/)
  const handlers = sidebar.slice(sidebar.indexOf('<aside'), sidebar.indexOf('onKeyDown='))
  assert.doesNotMatch(handlers, /setSettingsOpen|closeSettings/)
  assert.match(sidebar, /inert=\{!open\}/)
})

test('both shells size the page to the space left by the two menus', () => {
  assert.match(sidebar, /row-span-2 hidden min-h-0 bg-rail md:flex/)
  assert.doesNotMatch(sidebar, /absolute inset-y-0 left-full/)
  assert.match(sidebar, /settingsOpen \? wide : isOpen \|\| pointerInside \|\| keyboardInside/)
  for (const [name, source] of shells) {
    assert.ok(source.includes('md:grid-cols-[auto_minmax(0,1fr)]'), `${name} should reserve a column for the sidebar`)
    assert.doesNotMatch(source, /md:ml-(72|20)/, `${name} should not add a second offset`)
  }
})

test('the pin is one device preference, read from one place', () => {
  // It used to be hand-rolled in Home. Two shells mount the rail now, and
  // two copies of this would be two answers to "is it pinned?" — the rail
  // would open in one and not the other on the same device.
  assert.match(sidebar, /export const useSidebarPin = /)
  // Collapsed is the resting state: a rail of icons until somebody
  // reaches for it, or pinned it on this device last time.
  assert.match(sidebar, /const \[isOpen, setIsOpen\] = useState\(false\)/)
  assert.match(sidebar, /localStorage\.getItem\(SIDEBAR_PINNED_KEY\) === 'true'/)
  assert.match(sidebar, /localStorage\.setItem\(SIDEBAR_PINNED_KEY, String\(!pinned\)\)/)
  for (const [name, source] of shells) {
    assert.match(source, /useSidebarPin\(\)/, `${name} should take the pin from the hook`)
    assert.doesNotMatch(source, /SIDEBAR_PINNED_KEY/, `${name} should not read the storage key itself`)
  }
})

test('a touch does not leave the rail stuck open', () => {
  // Phones get the tab bar; a tablet tap must not latch the rail.
  assert.match(sidebar, /onPointerEnter=\{\(event\) => \{ if \(event\.pointerType !== 'touch'\)/)
})

test('keyboard travel opens it, but only keyboard travel', () => {
  // A mouse click lands focus on a row too — latching on that would leave
  // the rail open after the cursor had gone.
  assert.match(sidebar, /onFocus=\{\(event\) => \{ if \(event\.target\.matches\(':focus-visible'\)\)/)
})

test('the hand-rolled tooltip is gone, not merely unused', () => {
  // Collapsed rows used to carry a `data-sidebar-label` that the rail read
  // back to position a single floating label. The labels are real text in
  // the rail now.
  // Comments stripped first — this file's own history is written up in one.
  const code = (source) => source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
  for (const file of ['src/components/AppSidebar.jsx', 'src/components/user/AccountMenu.jsx']) {
    assert.doesNotMatch(code(readFileSync(file, 'utf8')), /data-sidebar-label|dataset\.sidebarLabel/, `${file} should not carry tooltip labels`)
  }
})

test('the header is the same height open or closed', () => {
  // Otherwise every row in the nav shifts down the page as the rail opens.
  assert.match(sidebar, /flex h-16 w-72 shrink-0 items-center justify-between px-4/)
})

test('hover keeps one row layout and reveals labels without rewrapping notes', () => {
  const menu = sidebar.slice(sidebar.indexOf('<nav'), sidebar.indexOf('</nav>'))
  assert.doesNotMatch(menu, /if \(!expanded\)|\{!expanded \?|\{expanded && \(/)
  assert.equal(menu.match(/<WaypointMarker /g)?.length, 2)
  assert.match(sidebar, /const menuRow = 'flex min-h-14 w-full items-center gap-3 overflow-clip/)
  assert.match(menu, /w-48 shrink-0 [^`]*whitespace-nowrap \$\{reveal\(expanded\)\}/)
  assert.match(sidebar, /transition-opacity motion-reduce:transition-none/)
})
