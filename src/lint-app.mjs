// Source boundary for local applications. Don't execute the app or import its
// factories to learn what it ships; unloaded and lazy features count too.
import { lstatSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { check, supports } from './lint.mjs'
import { designFiles, validateDesign } from './lint-app-contract.mjs'

const issue = (file, message) => ({ file, line: 1, column: 1, rule: 'design/contract', message })

export function readDesign(root) {
  const dir = join(root, 'design')
  const files = {}, findings = [], budget = { used: 0 }
  if (!lstatSync(dir, { throwIfNoEntry: false })?.isDirectory()) {
    return { files, findings: [issue('design', 'Expected a local design/ directory. Run manaburn init.')] }
  }
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = 'design/' + entry.name
    if (!entry.isFile() || !designFiles.includes(entry.name)) {
      findings.push(issue(file, 'Undocumented design addition. Add a component, storyboard and justification to the kit.'))
      continue
    }
    const source = files[entry.name] = readFileSync(join(root, file), 'utf8')
    findings.push(...check(file, source, { budget, zone: entry.name === 'components.mjs' ? 'component' : undefined }))
  }
  for (const message of validateDesign(files)) findings.push(issue('design', message))
  return { files, findings }
}

// The kit inventory deliberately excludes CI tools and artwork. A full
// vendor copy can include these too, but only their exact bytes are trusted.
const src = fileURLToPath(new URL('.', import.meta.url))
const extras = new Set(readdirSync(src).filter(file => /^lint.*\.mjs$|\.svg$/.test(file))
  .map(file => readFileSync(join(src, file), 'utf8')))

const excluded = new Set(['node_modules', '.git', '.next', '.nuxt', '.output', '.wrangler', 'build', 'coverage', 'dist'])

export function checkApp(root) {
  const { findings } = readDesign(root)
  function visit(path) {
    for (const entry of readdirSync(join(root, path), { withFileTypes: true })) {
      const file = path + entry.name
      if (file === 'design' || file === '.manaburn/gallery' || excluded.has(entry.name)) continue
      if (entry.isSymbolicLink()) findings.push(issue(file, 'Cannot verify linked source. Use local files.'))
      else if (entry.isDirectory()) visit(file + '/')
      else if (entry.isFile() && (supports(file) || /\.(?:vue|svelte|astro|scss|less|mdx)$/i.test(file))) {
        const source = readFileSync(join(root, file), 'utf8')
        if (!extras.has(source)) findings.push(...check(file, source, { zone: 'feature' }))
      }
    }
  }
  visit('')
  return findings
}
