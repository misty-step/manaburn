#!/usr/bin/env node
// @ts-check
import { mkdtemp, mkdir, rename, rm, lstat } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { init, readDesign, build } from '../scripts/design/build.mjs'

const [command, app = '.', ...extra] = process.argv.slice(2)
const root = resolve(app)
try {
  if (extra.length || app.startsWith('-') || !['init-design', 'storyboard', 'gallery'].includes(command)) {
    throw new Error('Usage: manaburn <init-design|storyboard|gallery> [app-directory]')
  }
  if (command === 'init-design') {
    await init(root)
    console.log(join(root, 'design'))
  } else {
    const design = await readDesign(root)
    const dir = join(root, '.manaburn')
    await mkdir(dir, { recursive: true })
    if (!(await lstat(dir)).isDirectory()) throw new Error('Expected local .manaburn directory')
    const temp = await mkdtemp(join(dir, 'build-'))
    const out = join(dir, 'storyboard')
    try {
      await build(design, temp)
      await rm(out, { recursive: true, force: true })
      await rename(temp, out)
    } finally { await rm(temp, { recursive: true, force: true }) }
    console.log(join(out, 'index.html'))
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
