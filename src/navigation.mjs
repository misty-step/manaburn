import { mountSegment } from './motion.mjs'

/** Existing interruptible segment spring with selection and keyboard management on. */
export function mountPillBar(bar, onSelect) {
  return mountSegment(bar, { manageSelection: true, onSelect })
}

let ids = 0
/** Shared semantics for spring segments and stationary view tabs. */
export function prepareTabs(container) {
  const tabs = [...container.querySelectorAll(':scope > button')]
  const panels = tabs.map(tab => container.ownerDocument.getElementById(tab.getAttribute('aria-controls')))
  if (!tabs.length || panels.some(panel => !panel) || new Set(panels).size !== tabs.length) {
    throw new TypeError('Give each tab a distinct panel via aria-controls')
  }
  container.setAttribute('role', 'tablist')
  const initial = Math.max(0, tabs.findIndex(tab => tab.getAttribute('aria-selected') === 'true'))
  tabs.forEach((tab, i) => {
    tab.type = 'button'
    if (!tab.id) tab.id = 'mb-tab-' + ++ids
    tab.setAttribute('role', 'tab')
    tab.setAttribute('aria-selected', String(i === initial))
    tab.tabIndex = i === initial ? 0 : -1
    const panel = panels[i]
    panel.setAttribute('role', 'tabpanel')
    panel.setAttribute('aria-labelledby', tab.id)
    if (!panel.hasAttribute('tabindex')) panel.tabIndex = 0
    panel.hidden = i !== initial
  })
  return { tabs, panels, initial }
}

/** Tab changes use the same interruptible snapshots as routes. Only the
 * panel host is captured: controls remain live and no indicator chases clicks.
 * Pass a stable host containing each button's aria-controls target. */
export function mountViewTabs(bar, host, { onSelect } = {}) {
  const { tabs, panels, initial } = prepareTabs(bar)
  if (panels.some(panel => !host.contains(panel))) throw new TypeError('Keep all tab panels in the view host')
  const shell = mountRouteShell(host)
  const life = new AbortController()
  const { signal } = life
  host.classList.add('mb-views')
  bar.classList.add('mb-view-tabs')
  let current = initial
  function select(index) {
    if (!tabs[index] || current === index) return
    const direction = index - current
    current = index
    tabs.forEach((tab, i) => {
      tab.tabIndex = i === index ? 0 : -1
      tab.setAttribute('aria-selected', String(i === index))
    })
    return shell.show(() => {
      panels.forEach((panel, i) => { panel.hidden = i !== index })
      onSelect?.(index, { button: tabs[index], panel: panels[index] })
    }, direction)
  }
  tabs.forEach((tab, i) => tab.addEventListener('click', () => select(i), { signal }))
  bar.addEventListener('keydown', event => {
    const n = tabs.length
    const index = { ArrowLeft: (current + n - 1) % n, ArrowRight: (current + 1) % n, Home: 0, End: n - 1 }[event.key]
    if (!Number.isInteger(index)) return
    event.preventDefault()
    tabs[index].focus({ preventScroll: true })
    select(index)
  }, { signal })
  return {
    select, getIndex: () => current,
    destroy() {
      life.abort()
      shell.destroy()
      panels.forEach((panel, i) => { panel.hidden = i !== current })
      host.classList.remove('mb-views')
      bar.classList.remove('mb-view-tabs')
    },
  }
}

/** Pair a trigger with a native modal dialog or auto popover. */
function mountLayer(trigger, panel, modal) {
  const controller = new AbortController()
  const { signal } = controller
  const open = () => modal ? panel.open : panel.matches(':popover-open')
  const sync = () => trigger.setAttribute('aria-expanded', String(open()))
  function close() {
    if (!open()) return
    if (modal) panel.close()
    else panel.hidePopover()
    sync()
  }
  if (!modal) panel.popover = 'auto'
  trigger.setAttribute('aria-controls', panel.id)
  let dismissing = false
  if (!modal) {
    // Pressing a visible trigger light-dismisses an auto popover before click fires;
    // remember it was open so the click toggles closed instead of reopening.
    trigger.addEventListener('pointerdown', () => { dismissing = open() }, { signal })
    trigger.addEventListener('keydown', () => { dismissing = false }, { signal })
  }
  trigger.addEventListener('click', () => {
    if (dismissing) { dismissing = false; return }
    if (open()) return close()
    if (modal) panel.showModal()
    else panel.showPopover({ source: trigger })
    sync()
    panel.querySelector('a[href],button:not(:disabled)')?.focus({ preventScroll: true })
  }, { signal })
  panel.addEventListener('toggle', sync, { signal })
  panel.addEventListener('close', sync, { signal })
  panel.addEventListener('click', event => {
    if (event.target.closest('a[href],[data-mb-close]')) close()
  }, { signal })
  panel.addEventListener('keydown', event => {
    if (!modal || event.key !== 'Tab') return
    // Keep tab order inside the navigation even at the browser chrome boundary.
    const stops = [...panel.querySelectorAll('a[href],button:enabled,[tabindex="0"]')]
      .filter(node => node.tabIndex >= 0 && node.getClientRects().length)
    const first = stops[0], last = stops.at(-1)
    if (event.target === (event.shiftKey ? first : last)) {
      event.preventDefault()
      ;(event.shiftKey ? last : first)?.focus()
    }
  }, { signal })
  sync()
  return { close, destroy() { close(); controller.abort() } }
}

export const mountDrawer = (trigger, dialog) => mountLayer(trigger, dialog, true)
export const mountCapsule = (trigger, popover) => mountLayer(trigger, popover, false)

/** Render an already chosen route. Never intercept links or write history. */
export function mountRouteShell(panel) {
  const media = matchMedia('(prefers-reduced-motion: reduce)')
  let pending, animation, revision = 0
  function stop() {
    pending?.skipTransition()
    animation?.cancel()
  }
  media.addEventListener('change', stop)
  function show(render, direction = 1) {
    const ticket = ++revision
    stop()
    const tabs = panel.classList.contains('mb-views')
    const duration = tabs ? parseFloat(getComputedStyle(panel).getPropertyValue('--mb-view-time') || '240') : 340
    if (media.matches || duration === 0) return render()
    if (!document.startViewTransition) {
      render()
      animation = panel.animate?.([{ opacity: .45, translate: direction < 0 ? '-24px' : '24px' }, { opacity: 1, translate: '0' }],
        { duration, easing: 'linear(0, .55 22%, .91 45%, 1.025 72%, 1)' })
      return
    }
    panel.classList.add('mb-route')
    panel.classList.toggle('mb-route-back', direction < 0)
    const transition = document.startViewTransition(() => { if (ticket === revision) render() })
    // Skipping an interrupted snapshot rejects ready even when the update succeeds.
    transition.ready.catch(error => { if (error.name !== 'AbortError') throw error })
    pending = transition
    return transition.finished.finally(() => {
      if (pending !== transition) return
      pending = null
      panel.classList.remove('mb-route', 'mb-route-back')
    })
  }
  return { show, destroy() { revision++; stop(); media.removeEventListener('change', stop) } }
}

/**
 * Collapse a navigation rail to its icons and back. CSS owns every frame of
 * the width change; this only keeps data-collapsed, aria-expanded and the
 * reader's remembered choice in step, and marks data-rail-moving while the
 * width travels so labels clip and fade in place instead of reflowing.
 * Transitions start with the first change after mount, so a remembered
 * collapsed rail never animates on load. The toggle keeps one home in both
 * states (navigation.css anchors it as the rail's last row in the icon
 * column); an icon-only toggle is named "Collapse <name>" or "Expand <name>"
 * here so it is never an unlabeled button.
 */
export function mountRail(rail, toggle, { storageKey, collapsed, onChange, name = 'navigation' } = {}) {
  const controller = new AbortController()
  const { signal } = controller
  const remembered = () => { try { return storageKey ? localStorage.getItem(storageKey) : null } catch { return null } }
  const saved = remembered()
  let state = saved === 'true' || saved === 'false' ? saved === 'true'
    : collapsed ?? rail.getAttribute('data-collapsed') === 'true'
  // Settled once no size transition is left on the rail itself (browsers
  // report inline-size by its physical name). Reversing mid-flight cancels
  // one transition and starts the next, so the rail stays moving.
  const sizes = ['inline-size', 'width', 'block-size', 'height']
  const settle = event => {
    if (event && event.target !== rail) return
    if (!rail.getAnimations?.().some(a => sizes.includes(a.transitionProperty))) rail.removeAttribute('data-rail-moving')
  }
  // Some touch browsers never focus a tapped button. Disclose on contact,
  // including on hybrid screens, without consuming the link's first tap.
  let touched, expiry
  function dismiss() {
    clearTimeout(expiry)
    touched?.removeAttribute('data-rail-touch')
    touched = null
  }
  rail.addEventListener('pointerdown', event => {
    dismiss()
    if (!state || event.pointerType !== 'touch') return
    touched = event.target.closest('.mb-rail-item')
    touched?.setAttribute('data-rail-touch', '')
  }, { signal })
  rail.addEventListener('pointerup', () => { if (touched) expiry = setTimeout(dismiss, 1800) }, { signal })
  rail.addEventListener('pointercancel', dismiss, { signal })
  // Only name a toggle that shows no words and was not named by its app.
  const naming = !toggle.textContent?.trim() && !toggle.getAttribute('aria-label')
  function set(next, initial = false) {
    dismiss()
    state = !!next
    if (!initial) rail.setAttribute('data-rail-live', ''), rail.setAttribute('data-rail-moving', '')
    rail.setAttribute('data-collapsed', String(state))
    toggle.setAttribute('aria-expanded', String(!state))
    if (naming) toggle.setAttribute('aria-label', (state ? 'Expand ' : 'Collapse ') + name)
    if (initial) return
    settle()
    if (storageKey) try { localStorage.setItem(storageKey, String(state)) } catch {}
    onChange?.(state)
  }
  if (rail.id) toggle.setAttribute('aria-controls', rail.id)
  toggle.addEventListener('click', () => set(!state), { signal })
  rail.addEventListener('transitionend', settle, { signal })
  rail.addEventListener('transitioncancel', settle, { signal })
  set(state, true)
  return {
    collapse: () => set(true),
    expand: () => set(false),
    toggle: () => set(!state),
    isCollapsed: () => state,
    destroy() {
      controller.abort()
      dismiss()
      rail.removeAttribute('data-rail-live')
      rail.removeAttribute('data-rail-moving')
      toggle.removeAttribute('aria-expanded')
      if (naming) toggle.removeAttribute('aria-label')
    },
  }
}
