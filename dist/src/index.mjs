// The browser kit. Importing it is inert, including during server rendering.
import { createTheme } from './theme.mjs'
import { createSound, mountSoundToggle } from './sound.mjs'
import { mountPress } from './ink.mjs'

export * from './theme.mjs'
export * from './design.mjs'
export { mix } from './color.mjs'
export * from './palette.mjs'
export * from './motion.mjs'
export * from './springs.mjs'
export * from './tactile.mjs'
export * from './ink.mjs'
export * from './sound.mjs'
export * from './icons.mjs'
export * from './brand.mjs'
export * from './navigation.mjs'
export * from './controls.mjs'
export * from './select.mjs'
export * from './popover.mjs'
export * from './range.mjs'
export * from './instruments.mjs'
export * from './table.mjs'
export * from './flipbook.mjs'
export * from './field.mjs'
export * from './particles.mjs'
export * from './activity.mjs'
export * from './glyphs.mjs'
export * from './ambient.mjs'
export * from './viz.mjs'
export * from './canvas-viz.mjs'
export * from './surfaces.mjs'
export * from './print.mjs'
export * from './primitives/optimistic-action.mjs'
export * from './stage.mjs'
export { mix as interpolate } from './stage.mjs'
export { CRAFT_CHECKS, ROOM, checkCraft, contrast as rgbContrast } from './craft.mjs'

/** One document, one theme and one opt-in speaker. Only marked controls
 * get wired; mount data-driven components with their own product inputs. */
export function mountManaburn(doc = document) {
  const theme = createTheme(doc.defaultView)
  const sound = createSound({}, doc.defaultView)
  const mounts = [theme, sound]
  const life = new AbortController()
  for (const button of doc.querySelectorAll('button[data-mb-press]')) {
    mounts.push(mountPress(button))
    if (button.hasAttribute('data-mb-sound')) continue
    const tap = event => {
      if (!button.disabled && !event.button && (event.type === 'pointerdown' || !event.detail)) sound.play('tap')
    }
    button.addEventListener('pointerdown', tap, { signal: life.signal })
    button.addEventListener('click', tap, { signal: life.signal }) // keyboard activation
  }
  for (const button of doc.querySelectorAll('button[data-mb-sound]')) {
    mounts.push(mountSoundToggle(button, sound))
  }
  return {
    theme, sound,
    destroy() {
      life.abort()
      for (const mount of mounts) mount.destroy()
    },
  }
}
