export function mountOptimisticActions(root = document, send = fetch) {
  const life = new AbortController()
  const pending = new WeakSet()
  let toast, timer

  async function act(event) {
    if (event.defaultPrevented) return
    const form = event.type === 'submit' ? event.target : null
    const button = form ? event.submitter : event.target.closest('button[data-action]')
    if (!form && (!button || (button.form && button.type !== 'button'))) return

    const control = button || form
    const owner = form || button
    if (owner.hasAttribute('data-native') || button?.hasAttribute('data-native')) return
    let path = button?.dataset.action, encoding
    if (form) {
      // Respect submitter overrides even when a field is named "action" or "method".
      const attr = name => button?.getAttribute('form' + name) ?? form.getAttribute(name)
      const target = attr('target')
      encoding = attr('enctype')?.toLowerCase()
      if (attr('method')?.toLowerCase() !== 'post' || encoding === 'text/plain' ||
          (target && target !== '_self')) return
      path = attr('action') || location.href
    }
    if (!path) return
    const url = new URL(path, document.baseURI)
    if (url.origin !== location.origin) return

    event.preventDefault()
    if (pending.has(owner) || control.ariaDisabled === 'true' || button?.disabled) return
    pending.add(owner)
    const { ariaPressed, ariaBusy } = control
    const applied = control.hasAttribute('data-applied')
    control.ariaBusy = 'true'
    if (ariaPressed != null) control.ariaPressed = String(ariaPressed !== 'true')
    else control.toggleAttribute('data-applied', true)
    if (toast?.previousElementSibling === control) toast.remove()

    try {
      let body
      if (form) {
        const fields = new FormData(form, button)
        if (encoding === 'multipart/form-data') body = fields
        else {
          body = new URLSearchParams()
          for (const [key, value] of fields) body.append(key, value.name ?? value)
        }
      }
      const result = await send(url, { method: 'POST', body, mode: 'same-origin' })
      if (!result.ok) throw Error()
    } catch {
      control.ariaPressed = ariaPressed
      control.toggleAttribute('data-applied', applied)
      if (life.signal.aborted || !control.isConnected) return
      toast?.remove()
      clearTimeout(timer)
      toast = document.createElement('div')
      toast.className = 'mb-toast'
      toast.setAttribute('data-visible', '')
      toast.setAttribute('role', 'alert')
      toast.popover = 'manual'
      control.after(toast)
      toast.showPopover?.()
      toast.textContent = control.dataset.error || 'Couldn’t save. Try again.'
      timer = setTimeout(() => toast.remove(), 5000)
    } finally {
      control.ariaBusy = ariaBusy
      pending.delete(owner)
    }
  }

  for (const type of ['click', 'submit']) root.addEventListener(type, act, { signal: life.signal })
  return () => {
    life.abort()
    clearTimeout(timer)
    toast?.remove()
  }
}

export const optimisticActionScript = `(${mountOptimisticActions})()`
