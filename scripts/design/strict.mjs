// @ts-check
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { check } from '../../src/lint.mjs'
import { canonicalName, vendoredFolder } from '../../src/lint-kit.mjs'
import { fence } from '../../src/lint-fence.mjs'
import { build, readDesign } from './build.mjs'

const source = /\.(?:[cm]?[jt]sx?|[ps]?css|less|sass|html?|xhtml|vue|astro|svelte|mdx|svg|php|erb|twig|liquid|ejs|hbs|tmpl|templ|gohtml|go)$/i

// The exemption is one root directory, not every path named "design".
async function inspectSources(root, findings, folder = '', vendor) {
  const dir = join(root, folder)
  const copy = vendoredFolder(dir)
  if (copy?.missing.length) findings.push({ file: folder, rule: 'foundation/partial-kit', message: 'Incomplete vendored copy of Manaburn.' })
  vendor = copy ?? vendor
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = join(folder, entry.name)
    if (['.git', 'node_modules'].includes(entry.name) || ['design', '.manaburn/storyboard'].includes(file)) continue
    const path = join(root, file)
    if (entry.isSymbolicLink()) findings.push({ file, rule: 'design/symlink', message: 'Use local source files.' })
    else if (entry.isDirectory()) await inspectSources(root, findings, file, vendor)
    else if (entry.isFile() && source.test(file)) {
      const text = await readFile(path, 'utf8')
      // A full src/ copy may also carry our Node lint tools and SVG marks.
      // Neither is in the browser module graph. Trust only identical bytes.
      const name = basename(file)
      if (vendor && /^(?:lint(?:-[a-z]+)?\.mjs|(?:manaburn|mark|mark-dark)\.svg)$/.test(name)) {
        const original = new URL('../../src/' + name, import.meta.url)
        if (text === await readFile(original, 'utf8').catch(() => null)) continue
      }
      findings.push(...check(file, text, { vendored: vendor?.own(path) }))
      if (!canonicalName(text)) {
        for (const issue of fence(text, file)) findings.push({ file, rule: 'design/outside', ...issue })
      }
    }
  }
}

export async function strictAudit(target, screenshots, audit) {
  if (/^https?:/i.test(target)) throw new Error('--strict needs a local app directory')
  const root = resolve(target)
  const report = { target, pass: false, checks: 0, findings: [] }
  const temp = await mkdtemp(join(tmpdir(), 'mb-storyboard-'))
  try {
    await inspectSources(root, report.findings)
    let design
    try {
      design = await readDesign(root)
      await build(design, temp)
    } catch (error) {
      report.findings.push({ rule: 'design/contract', message: error.message })
    }
    if (report.findings.length) return report
    const board = await audit(temp, { screenshots, storyboard: true })
    report.checks += board.checks
    report.findings.push(...board.findings)
    if ((await readdir(root)).includes('index.html')) {
      const page = await audit(root, { register: design.brand.register })
      report.checks += page.checks
      report.findings.push(...page.findings)
    }
    report.pass = !report.findings.length
    return report
  } finally { await rm(temp, { recursive: true, force: true }) }
}
