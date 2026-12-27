import { mountSegment } from '/src/motion.mjs'
import { createIcon } from '/src/icons.mjs'

// A spring segment used as a single choice, with native button activation.
export function choose(group, change) {
  const buttons = [...group.querySelectorAll('button')]
  const spring = mountSegment(group)
  buttons.forEach((button, index) => {
    button.addEventListener('click', () => {
      buttons.forEach(item => item.setAttribute('aria-pressed', item === button))
      spring.select(index)
      change(index, button)
    })
  })
}

for (const button of document.querySelectorAll('[data-copy]')) {
  const text = document.getElementById(button.dataset.copy)
  const status = button.querySelector('[role=status]')
  const icon = button.querySelector('.icon')
  let timer
  function report(message = '') {
    icon.replaceChildren(createIcon(message === 'Copied' ? 'check' : 'copy', { size: 18 }))
    status.textContent = message
  }
  report()
  button.addEventListener('click', async () => {
    clearTimeout(timer)
    try {
      await navigator.clipboard.writeText(text.textContent)
      report('Copied')
    } catch {
      const range = document.createRange()
      range.selectNodeContents(text)
      getSelection().removeAllRanges()
      getSelection().addRange(range)
      report('Select and copy')
    }
    timer = setTimeout(() => report(), 2200)
  })
}
