// Walk an app's files and hold each to the rules. manaburn-check prints what
// this finds; manaburn-audit adds it to what the browser saw. Node only.
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { check, supports } from './lint.mjs'
import { appOf, vendoredFolder } from './lint-kit.mjs'
import { designHome, fences, isTest, readDesign, wall } from './lint-design.mjs'

const excluded = new Set(['node_modules', '.git', '.next', '.nuxt', '.output', '.wrangler', '.manaburn', 'build', 'coverage', 'dist'])

/** Returns { where, file, line, column, rule, message }[]. */
export function scan(...targets) {
  const findings = [], kits = new Map()
  // One color budget per app, so splitting a stylesheet doesn't buy more colors.
  const budgets = new Map()
  function budgetFor(app, design) {
    if (!budgets.has(app.dir)) budgets.set(app.dir, { used: 0, upstream: app.upstream, fenced: Boolean(design) })
    return budgets.get(app.dir)
  }
  function kitAt(home) {
    if (!home) return
    if (!kits.has(home)) {
      kits.set(home, readDesign(home))
      for (const item of kits.get(home).findings) findings.push({ where: `${relative('', item.file) || item.file}:${item.line}:${item.column}`, ...item })
    }
    return kits.get(home)
  }

  function visit(file, app, design, copy) {
    const stat = lstatSync(file)
    if (stat.isDirectory()) {
      const entries = readdirSync(file)
      if (entries.includes('package.json')) app = appOf(resolve(file))
      if (!app.upstream) {
        // Of a whole checkout, an app loads src/ alone. The playground around it is ours.
        if (app.copy && entries.includes('package.json')) return visit(join(file, 'src'), app, design)
        // A package inside an app answers to the app's kit until it has its own.
        if (existsSync(join(file, 'design/design.json'))) design = kitAt(resolve(file))
        const found = vendoredFolder(resolve(file))
        copy = found ?? copy
        if (found?.missing.length) {
          findings.push({ where: file, file, rule: 'foundation/partial-kit', message: `This copy of Manaburn lacks ${found.missing.length} files: ${found.missing.slice(0, 5).join(', ')}${found.missing.length > 5 ? ' and more' : ''}. Vendor src/ whole or install the package.` })
        }
      }
      for (const entry of entries) {
        if (!excluded.has(entry)) visit(join(file, entry), app, design, copy)
      }
      return
    }
    // Undefined when no copy surrounds the file: then its own path decides.
    const vendored = copy?.own(resolve(file)), fenced = design && !vendored && fences(file)
    if (!stat.isFile() || !(vendored || fenced || supports(file))) return
    const source = readFileSync(file, 'utf8'), issues = []
    if (vendored || supports(file)) issues.push(...check(file, source, { budget: budgetFor(app, design), vendored }))
    if (fenced && !isTest(relative(design.home, resolve(file))) && relative(design.dir, resolve(file)).startsWith('..')) issues.push(...wall(file, source, design))
    for (const issue of issues) findings.push({ where: `${file}:${issue.line}:${issue.column}`, ...issue })
  }

  for (const target of targets) {
    const path = resolve(target), app = appOf(path)
    visit(target, app, app.upstream ? undefined : kitAt(designHome(path)))
  }
  return findings
}
