// Resolves the project's "@/..." alias (jsconfig.json paths) for plain Node,
// so the pure-math modules can be unit-tested without Next's bundler. Only
// the alias is handled; everything else falls through untouched.
import fs from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'

const SRC = new URL('../src/', import.meta.url)
const EXTENSIONS = ['', '.js', '.jsx', '/index.js', '/index.jsx']

export function resolve(specifier, context, nextResolve) {
  if (!specifier.startsWith('@/')) return nextResolve(specifier, context)
  const base = fileURLToPath(new URL(specifier.slice(2), SRC))
  for (const ext of EXTENSIONS) {
    if (fs.existsSync(base + ext) && fs.statSync(base + ext).isFile()) {
      return nextResolve(pathToFileURL(base + ext).href, context)
    }
  }
  throw new Error(`Could not resolve "${specifier}" under src/`)
}
