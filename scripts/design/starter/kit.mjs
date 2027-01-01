// @ts-check
import { createIcon } from '@misty-step/manaburn'

function action() {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'mb-pill'
  button.dataset.mbPress = ''
  return button
}

export function Recording(active) {
  const button = action()
  function draw() {
    button.setAttribute('aria-pressed', String(active))
    button.textContent = active ? 'Stop recording' : 'Start recording'
  }
  button.addEventListener('click', () => { active = !active; draw() })
  draw()
  return button
}

export function Cue(count) {
  const button = action()
  button.classList.add('mb-pill-secondary')
  function draw() {
    button.replaceChildren(createIcon('plus'), 'Add cue · ' + count)
  }
  button.addEventListener('click', () => { count++; draw() })
  draw()
  return button
}
