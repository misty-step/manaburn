// What the app may use beyond Manaburn. Every export needs a storyboard entry.

const node = (tag, className, text) => Object.assign(document.createElement(tag), { className, textContent: text })

/** One thing to do: what it is, a line of detail and the button that does it. */
export function ActionRow({ title, detail, action, busy = false, done = false, onAction }) {
  const row = node('div', 'action-row', '')
  const button = node('button', 'mb-pill mb-pill-secondary action-row-action', done ? 'Done' : action)
  button.type = 'button'
  button.disabled = busy || done
  button.dataset.mbPress = ''
  button.setAttribute('aria-busy', String(busy))
  button.addEventListener('click', () => onAction?.(row))
  row.append(node('p', 'action-row-title', title), node('p', 'action-row-detail', detail), button)
  return row
}
