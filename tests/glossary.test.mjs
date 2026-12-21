import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { GLOSSARY_GROUPS, GLOSSARY_TERMS, getGlossaryEntry, SECTION_INTROS, getSectionIntro } from '@/utils/glossary'

// The section ids, read out of sectionFlow.js rather than imported: the
// module that exports them reaches the JSX component tree, which Node
// cannot parse. Reading the text still fails loudly if a section is
// renamed, which is the point of checking at all.
const SECTION_IDS = (() => {
  const source = readFileSync('src/utils/sectionFlow.js', 'utf8')
  const body = source.slice(source.indexOf('export const SECTION_META = {'))
  const ids = [...body.slice(0, body.indexOf('\n}')).matchAll(/^  (\w+): \{$/gm)].map(([, id]) => id)
  if (ids.length === 0) throw new Error('could not read SECTION_META from sectionFlow.js')
  return ids
})()

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (
  entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]
))

test('every entry has both halves: what it is, and why it matters', () => {
  for (const entry of GLOSSARY_TERMS) {
    assert.ok(entry.id, 'an entry is missing its id')
    assert.ok(entry.term?.length > 0, `${entry.id} has no term`)
    assert.ok(entry.what?.length > 20, `${entry.id} has no plain definition`)
    assert.ok(entry.why?.length > 20, `${entry.id} never says why it matters`)
  }
})

test('ids are unique, so getGlossaryEntry can never be ambiguous', () => {
  const ids = GLOSSARY_TERMS.map(({ id }) => id)
  assert.equal(new Set(ids).size, ids.length)
})

test('group ids are unique — they become the page anchors', () => {
  const ids = GLOSSARY_GROUPS.map(({ id }) => id)
  assert.equal(new Set(ids).size, ids.length)
  for (const group of GLOSSARY_GROUPS) {
    assert.ok(group.title?.length > 0, `${group.id} has no title`)
    assert.ok(group.terms.length > 0, `${group.id} is an empty group`)
  }
})

// The real failure this guards: GlossaryTerm renders nothing at all when
// its id matches no entry — a dotted, clickable term that opens an empty
// box. Nothing else in the app would catch a renamed or mistyped id.
test('every id passed to GlossaryTerm in the app resolves to an entry', () => {
  const sources = walk('src').filter((path) => /\.jsx?$/.test(path))
  const used = sources.flatMap((path) => {
    const text = readFileSync(path, 'utf8')
    return [...text.matchAll(/<GlossaryTerm\b[^>]*?\sid="([^"]+)"/g)].map(([, id]) => ({ id, path }))
  })

  assert.ok(used.length > 0, 'expected the app to reference the glossary by id somewhere')
  for (const { id, path } of used) {
    assert.ok(getGlossaryEntry(id), `${path} asks for glossary id "${id}", which does not exist`)
  }
})

// Left deliberately: a GlossaryTerm with children and no id writes its own
// definition, which is right for something too specific for a general
// glossary (one particular Fidelity fund). This just records that the
// escape hatch is in use on purpose rather than by oversight.
test('the terms still defined inline are the ones meant to be', () => {
  const sources = walk('src').filter((path) => /\.jsx?$/.test(path))
  const inline = sources.filter((path) => (
    /<GlossaryTerm(?![^>]*\sid=)/.test(readFileSync(path, 'utf8'))
  ))
  assert.deepEqual(inline, ['src/components/journey/sections/EmergencyFund/FidelitySetupGuide.jsx'])
})


// A termId matching nothing makes getSectionIntro return null, which hides
// the whole sentence — the section silently loses its introduction rather
// than breaking, so nothing else would catch it.
test('every section intro points at a term that exists', () => {
  for (const [sectionId, { termId }] of Object.entries(SECTION_INTROS)) {
    assert.ok(getGlossaryEntry(termId), `section "${sectionId}" points at "${termId}", which does not exist`)
    assert.ok(getSectionIntro(sectionId), `section "${sectionId}" resolves to no intro`)
  }
})

test('every section in the map is a real section, and every real section has one', () => {
  for (const sectionId of Object.keys(SECTION_INTROS)) {
    assert.ok(SECTION_IDS.includes(sectionId), `"${sectionId}" is not one of ${SECTION_IDS.join(', ')}`)
  }
  for (const sectionId of SECTION_IDS) {
    assert.ok(getSectionIntro(sectionId), `section "${sectionId}" has no one-line introduction`)
  }
})

// It sits under the page title, above everything. Two sentences there is a
// paragraph, and a paragraph is what this replaced.
test('each introduction really is one sentence', () => {
  for (const [sectionId, { sentence }] of Object.entries(SECTION_INTROS)) {
    assert.ok(sentence.endsWith('.'), `"${sectionId}" does not end in a full stop`)
    assert.equal(sentence.match(/\.(\s|$)/g).length, 1, `"${sectionId}" is more than one sentence`)
    assert.ok(sentence.length <= 130, `"${sectionId}" is ${sentence.length} chars; too long to sit under a title`)
  }
})

test('a section with no introduction asks for nothing rather than throwing', () => {
  assert.equal(getSectionIntro('automation'), null)
  assert.equal(getSectionIntro(undefined), null)
})

// A beta user answered every emergency-fund question without learning what
// an emergency fund was: the sentence that says so lived only on the
// section's own page, which he had clicked past to reach the questions. It
// now renders in both places, so both are held here — deleting either one
// recreates exactly that gap, and nothing else would fail.
test('the section introduction renders above the questions, not only on the page', () => {
  for (const file of ['src/components/SectionFlow.jsx', 'src/components/TopicPageShell.jsx']) {
    const source = readFileSync(file, 'utf8')
    assert.match(source, /import \{ SectionIntro \}/, `${file} should import SectionIntro`)
    assert.match(source, /<SectionIntro\b/, `${file} should render SectionIntro`)
  }
})
