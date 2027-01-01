export function FieldNote(state, { motion, sound, pop }) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'app-FieldNote mb-pill'
  button.dataset.mbPress = ''
  button.dataset.mbSound = 'note'
  const draw = pinned => {
    button.setAttribute('aria-pressed', String(pinned))
    button.textContent = pinned ? 'Note 042 · Pinned' : 'Pin note 042'
  }
  draw(state === 'Pinned')
  button.addEventListener('click', () => {
    draw(button.getAttribute('aria-pressed') !== 'true')
    pop(button, motion)
    sound.play('confirm')
  })
  return button
}
