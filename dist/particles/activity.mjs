import { ACTIVITY_STATES, mountActivity } from '/src/activity.mjs'

const $ = selector => document.querySelector(selector)
const names = ['ember', 'current', 'orbit']
const title = word => word[0].toUpperCase() + word.slice(1)
const messages = {
  idle: 'Ready to check the release.',
  thinking: 'Planning the release check.',
  active: 'Checking tag, assets and live page.',
  waiting: 'Paused until the preview is ready.',
  complete: 'Release verified on the live page.',
  error: 'The preview request failed.',
}
// Keep the shape and timing identical. Only the mix of the product's inks changes.
const mix = (token, amount) => `color-mix(in srgb, var(--mb-${token}) ${amount}%, var(--mb-ink))`
const modes = {
  raw: { accent: 'var(--mb-muted)', second: 'var(--mb-ink)' },
  clean: { accent: mix('accent-secondary', 84), second: mix('accent-secondary', 49) },
  elevated: { accent: mix('accent', 86), second: mix('accent', 48) },
}

let size = 'stage', state = 'thinking', variant = 'current'
const turn = compare('turn', names, name => ({ variant: name, state, size }))
const cleanup = compare('cleanup', Object.keys(modes), name => ({ variant, state: 'thinking', size, palette: modes[name] }))

function choices(selector, values, initial, choose) {
  const group = $(selector)
  for (const value of values) {
    const button = document.createElement('button')
    button.type = 'button'
    button.value = value
    button.textContent = value === 'waiting' ? 'Paused' : value === 'active' ? 'Working' : title(value)
    group.append(button)
  }
  function mark(value) {
    for (const button of group.children) button.setAttribute('aria-pressed', button.value === value)
  }
  mark(initial)
  group.addEventListener('click', event => {
    const button = event.target.closest('button')
    if (button) { mark(button.value); choose(button.value) }
  })
}
choices('#activity-size', [], 'stage', value => {
  size = value === 'stage' ? value : Number(value)
  turn()
  cleanup()
})
choices('#turn-state', ACTIVITY_STATES, state, value => { state = value; turn() })
choices('#cleanup-variant', names, variant, value => { variant = value; cleanup() })
turn()
cleanup()

function compare(id, keys, settings) {
  const root = $('#' + id), row = root.querySelector('.activity-row')
  const source = $('#activity-source').content.firstElementChild.cloneNode(true)
  source.id = id + '-code'
  root.append(source)
  const code = source.querySelector('pre code'), status = source.querySelector('output')
  let selected
  const examples = keys.map(key => {
    const node = $('#activity-example').content.firstElementChild.cloneNode(true)
    row.append(node)
    node.querySelector('span').textContent = title(key)
    const button = node.querySelector('button')
    button.setAttribute('aria-controls', source.id)
    button.addEventListener('click', () => {
      selected = selected === key ? null : key
      update()
    })
    const config = settings(key)
    const inline = mountActivity(node.querySelector('h3 canvas'), { ...config, size: 24, label: '' })
    const picture = mountActivity(node.querySelector('.activity-art canvas'), config)
    return { key, inline, picture, button }
  })
  source.querySelector('button').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code.textContent)
      status.textContent = 'Copied.'
    } catch {
      getSelection().selectAllChildren(code)
      status.textContent = 'Code selected. Copy it from here.'
    }
  })
  function update() {
    if (id === 'turn') $('#turn-status').textContent = messages[state]
    row.classList.toggle('inline-size', size !== 'stage')
    source.hidden = !selected
    status.textContent = ''
    for (const { key, inline, picture, button } of examples) {
      const config = settings(key), open = key === selected
      inline.set({ ...config, size: 24 })
      picture.set(config)
      button.setAttribute('aria-expanded', open)
      button.textContent = open ? 'Hide code' : 'Show code'
      button.setAttribute('aria-label', button.textContent + ' for ' + title(key))
      if (open) {
        source.querySelector('h3').textContent = [title(key), id === 'turn' ? title(state) : title(variant), size === 'stage' ? 'Stage' : size + ' px'].join(' · ')
        code.textContent = snippet(config)
      }
    }
  }
  return update
}

function snippet({ variant, state, size, palette }) {
  const colors = palette ? `
  palette: {
    accent: '${palette.accent}',
    second: '${palette.second}',
  },` : ''
  return `${$('#activity-imports').content.textContent}

// Place <canvas id="activity-indicator"></canvas>${size === 'stage' ? ' in a sized container.' : ' beside the label.'}
const canvas = document.querySelector('#activity-indicator')
const activity = mountActivity(canvas, {
  variant: '${variant}',
  state: '${state}',
  size: ${size === 'stage' ? "'stage'" : size},${colors}
})`
}
