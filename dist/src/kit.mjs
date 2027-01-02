/**
 * All of Manaburn's browser modules, as the package root. Import every name here.
 *
 *   const { theme, palette, sound } = mountKit()
 */
import { mountPress } from './ink.mjs'
import { createPaletteStore } from './palette.mjs'
import { createSound } from './sound.mjs'
import { createTheme } from './theme.mjs'

export * from './activity.mjs'
export * from './ambient.mjs'
export * from './brand.mjs'
export * from './canvas-viz.mjs'
export * from './cockpit.mjs'
export * from './color.mjs'
export * from './controls.mjs'
export * from './craft.mjs'
export * from './design.mjs'
export * from './field.mjs'
export * from './flipbook.mjs'
export * from './glyphs.mjs'
export * from './icons.mjs'
export * from './ink.mjs'
export * from './instruments.mjs'
export * from './kinetic.mjs'
export * from './motion.mjs'
export * from './navigation.mjs'
export * from './palette.mjs'
export * from './particles.mjs'
export * from './popover.mjs'
export * from './primitives/optimistic-action.mjs'
export * from './print.mjs'
export * from './range.mjs'
export * from './select.mjs'
export * from './sound.mjs'
export * from './springs.mjs'
export * from './stage.mjs'
export * from './status.mjs'
export * from './surfaces.mjs'
export * from './table.mjs'
export * from './tactile.mjs'
export * from './theme.mjs'
export * from './viz.mjs'
// Two names mean something else inside craft.mjs and stage.mjs. The color ones win.
export { contrast, mix } from './color.mjs'

// Bundles rename everything else. This is how manaburn-audit knows the kit is running.
const HANDLE = Symbol.for('manaburn.kit')

/**
 * The page-wide services, once per document: theme, palette and sound, synced
 * between tabs. Sound stays silent until someone turns it on, for instance with
 * mountSoundToggle(button, sound). From then on every button answers with a tap.
 * Anything marked data-mb-press sinks and returns on the house spring, whether it
 * is on the page now or arrives later. Folding a receipt away pauses its video.
 */
export function mountKit({ sound: options, env = window } = {}) {
  const life = new env.AbortController()
  const theme = createTheme(env), palette = createPaletteStore(env), sound = createSound(options, env)
  env.document.documentElement.classList.add('mb', 'mb-feedback')
  env.document.addEventListener('click', ({ target }) => {
    if (target.closest?.('button, summary, [role=button]')?.matches(':not([data-mb-sound])')) sound.play('tap')
  }, { signal: life.signal })
  // Capture, so the spring is listening by the time this same press reaches the button.
  const presses = new Map()
  const press = ({ target }) => {
    const button = target.closest?.('[data-mb-press]')
    if (!button || presses.has(button)) return
    for (const [old, mount] of presses) if (!old.isConnected) { mount.destroy(); presses.delete(old) }
    presses.set(button, mountPress(button))
  }
  for (const type of ['pointerdown', 'keydown']) env.document.addEventListener(type, press, { capture: true, signal: life.signal })
  env.document.addEventListener('toggle', ({ target }) => {
    if (target.matches?.('.mb-receipt:not([open])')) for (const clip of target.querySelectorAll('video, audio')) clip.pause()
  }, { capture: true, signal: life.signal })
  const kit = {
    theme, palette, sound,
    destroy() {
      life.abort(); theme.destroy(); palette.destroy(); sound.destroy()
      for (const mount of presses.values()) mount.destroy()
      presses.clear()
      if (env.document[HANDLE] === kit) delete env.document[HANDLE]
    },
  }
  return env.document[HANDLE] = kit
}
