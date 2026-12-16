// Offline request planner. Deliberately has no credentials or transport.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export function iconRequest({ model, sRef, stroke, viewBox }, { subjects, svg, explore = false }) {
  if (!sRef && !explore) throw new Error('Approve a saved sRef before extending the set')
  const body = { model, stream: false, attributes: { viewBox } }
  if (sRef) body.sRef = sRef
  if (svg) {
    body.svg_source = { base64: Buffer.from(svg).toString('base64') }
    body.stroke = stroke
    return { method: 'POST', path: '/v1/icons/edits', body }
  }
  if (!subjects?.length) throw new Error('Name at least one subject')
  if (!sRef) {
    body.allow_styles = true
    body.prompt = 'Monochrome 16-unit icons, open contours, round caps and joins, 1.5-unit strokes.'
  }
  body.subjects = subjects.map(text => ({ text }))
  return { method: 'POST', path: '/v1/icons/generations', body }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const brand = JSON.parse(readFileSync(new URL('../brand/brand.json', import.meta.url)))
  const [command, ...args] = process.argv.slice(2)
  const options = command === 'edit' ? { svg: readFileSync(args[0]) }
    : { subjects: args, explore: command === 'explore' }
  console.log(JSON.stringify(iconRequest(brand.$extensions['io.mistystep.manaburn'].icons, options), null, 2))
}
