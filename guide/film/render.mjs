#!/usr/bin/env node
// node guide/film/render.mjs out.webm [--theme dark] [--poster still.png]
// Draws film.mjs one frame at a time in Chromium and hands each frame to ffmpeg, so the
// result is the same on a slow machine. Needs Playwright and ffmpeg.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { chromium, openTarget } from '../../bin/manaburn-audit.mjs'

const { positionals: [out], values: { theme, poster } } = parseArgs({ allowPositionals: true, options: { theme: { type: 'string', default: 'light' }, poster: { type: 'string' } } })
const codec = { '.webm': ['-c:v', 'libvpx-vp9', '-crf', '36', '-b:v', '0', '-row-mt', '1'], '.mp4': ['-c:v', 'libx264', '-crf', '20', '-movflags', '+faststart'] }[extname(out ?? '')]
if (!codec) throw new Error('Usage: render.mjs <out.webm|out.mp4> [--theme light|dark] [--poster still.png]')

const ffmpeg = async (args, frames) => {
  const run = spawn('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: ['pipe', 'inherit', 'inherit'] }), closed = once(run, 'close')
  for await (const frame of frames) if (!run.stdin.write(frame)) await once(run.stdin, 'drain')
  run.stdin.end()
  const [code] = await closed
  if (code) throw new Error('ffmpeg stopped with ' + code)
}
const browser = await chromium().launch()
try {
  const entry = await openTarget(fileURLToPath(new URL('.', import.meta.url))), page = await browser.newPage({ colorScheme: theme })
  await page.route('**/*', entry.route)
  await page.goto(entry.url + '?render')
  await page.waitForSelector('[data-film]', { state: 'attached' })
  const { frames, fps } = await page.evaluate(() => ({ frames: film.frames, fps: film.fps }))
  const still = async frame => Buffer.from(await page.evaluate(frame => { const canvas = document.querySelector('#film'); drawFilm(canvas, frame); return canvas.toDataURL('image/png').slice(22) }, frame), 'base64')
  await ffmpeg(['-f', 'image2pipe', '-framerate', String(fps), '-i', '-', ...codec, '-pix_fmt', 'yuv420p', out], (async function* () { for (let i = 0; i < frames; i++) yield await still(i) })())
  if (poster) await ffmpeg(['-f', 'image2pipe', '-i', '-', '-frames:v', '1', poster], [await still(frames - 1)])
  console.log(`${out}: ${frames} frames at ${fps} a second`)
} finally { await browser.close() }
