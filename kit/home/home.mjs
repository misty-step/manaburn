// The cover's sky is a live field: it follows the pointer and rings where it is pressed.
import '../interaction.mjs'
import { mountField } from '/src/field.mjs'
import { theme } from '/shell/shell.mjs'
import { followSite } from '/shell/water.mjs'

const box = document.querySelector('.mb-field'), sky = mountField(box, box.querySelector('canvas'), theme.resolved)
followSite(sky)
addEventListener('pointermove', event => sky.pointer(event.clientX, event.clientY), { passive: true })
document.documentElement.addEventListener('pointerleave', () => sky.leave())
addEventListener('pointerdown', event => { if (!event.target.closest('a,button')) sky.poke(event.clientX, event.clientY) })
