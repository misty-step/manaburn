import { createIcon } from '../src/icons.mjs'

const option = (key, label, ...options) => ({ key, label, options })
const shape = option('shape', 'Shape', 'Pill', 'Rounded', 'Square')
const press = option('press', 'Press depth', 'Standard', 'Deep', 'Flat')
const surface = option('surface', 'Style', 'Primary', 'Secondary', 'Accent', 'Ghost')
const state = option('state', 'State', 'Ready', 'Disabled')
function node(tag, text = '', cls = '') {
  const el = document.createElement(tag)
  el.className = cls
  el.textContent = text
  return el
}

function pressDemo(stage, v) {
  const group = node('div', '', 'action-demo')
  group.dataset.shape = v.shape
  group.dataset.press = v.press
  const button = node('button', '', 'mb-pill' + (v.surface === 'Primary' ? '' : ' mb-pill-' + v.surface.toLowerCase()))
  button.disabled = v.state === 'Disabled'
  const message = node('span', '', 'mb-meta')
  message.setAttribute('role', 'status')
  group.append(button, message)
  stage.append(group)
  return { button, message }
}

function button(stage, v, signal) {
  const { button, message } = pressDemo(stage, v)
  const name = v.label === 'Long' ? 'Save every print in this collection' : 'Save print'
  let fails = v.result === 'Error'
  function ready() {
    button.replaceChildren(name)
    if (v.label === 'With icon') button.prepend(createIcon('plus'))
  }
  ready()
  button.onclick = () => {
    if (button.getAttribute('aria-busy') === 'true') return
    if (button.dataset.saved) {
      delete button.dataset.saved
      message.textContent = 'Removed from the collection'
      ready()
      return
    }
    const pulse = node('span', '', 'mb-pulse')
    pulse.append(node('i'), node('i'), node('i'))
    button.setAttribute('aria-busy','true')
    button.setAttribute('aria-disabled','true')
    button.replaceChildren(pulse, 'Saving')
    message.textContent = ''
    const timer = setTimeout(() => {
      button.removeAttribute('aria-busy')
      button.removeAttribute('aria-disabled')
      if (fails) {
        fails = false
        button.textContent = 'Try again'
        message.textContent = 'Couldn’t save. Try once more.'
      } else {
        button.dataset.saved = 'yes'
        button.textContent = 'Undo'
        message.textContent = 'Saved to the collection'
      }
    }, 900)
    signal.addEventListener('abort', () => clearTimeout(timer), { once: true })
  }
}

function accordion(stage, v) {
  const group = node('div', '', 'mb-accordion')
  const sections = [
    ['Which paper do you use?', 'We print on uncoated mulberry paper. The fibres catch the ink unevenly, so each impression has a slightly different edge.'],
    ['How many prints are in the edition?', 'We pull thirty impressions by hand. Each carries a number in pencil beneath the image.'],
    [v.copy === 'Long' ? 'How can I keep the colours of my print from fading when I hang it at home?' : 'How do I hang the print?', 'Use a cotton mount. Give the print a little air behind the glass and a wall away from direct sun.'],
  ]
  for (const [i,[title,copy]] of sections.entries()) {
    const item = node('details')
    if (v.open === 'One at a time') item.name = 'library-print'
    item.open = !i && v.start === 'First open'
    item.append(node('summary', title), node('p', copy))
    group.append(item)
  }
  stage.append(group)
}

export const actions = [
  { id: 'buttons', group: 'Actions', name: 'Buttons', source: '.mb-pill',
    description: 'Press and hold to feel the depth. Save a print, watch the waiting state and undo the action.',
    controls: [surface, shape, press, option('label','Label','With icon','Short','Long'),state,option('result','Result','Success','Error')], mount: button },
  { id: 'accordions', group: 'Actions', name: 'Accordions', source: '.mb-accordion · details',
    description: 'Open a second answer while the first is moving. Compare a single open panel with independent disclosures.',
    controls: [option('open','Expansion','One at a time','Multiple'), option('start','Initial state','First open','Closed'),option('copy','Question','Short','Long')], mount: accordion },
  { id: 'icon-buttons', group: 'Actions', name: 'Icon buttons', source: '.mb-icon',
    description: 'Toggle playback with a single icon. The accessible name follows the next action.',
    controls: [surface, shape, press, state],
    mount(stage,v) {
      const {button,message} = pressDemo(stage,v)
      button.classList.add('mb-icon')
      let playing = false
      function update() {
        const label = playing ? 'Pause' : 'Play'
        button.replaceChildren(createIcon(label.toLowerCase()))
        button.setAttribute('aria-label',label)
        button.title = label
        message.textContent = playing ? 'Playing' : 'Paused'
      }
      button.onclick = () => { playing = !playing; update() }
      update()
    } },
  { id: 'toggle-buttons', group: 'Actions', name: 'Toggle buttons', source: 'button[aria-pressed]',
    description: 'Pin a print to the top of a collection. The label stays constant as its selection changes.',
    controls: [shape,press,state],
    mount(stage,v) {
      const {button,message} = pressDemo(stage,{...v,surface:'Secondary'})
      button.textContent = 'Pin print'
      button.setAttribute('aria-pressed','false')
      button.onclick = () => {
        const pinned = button.getAttribute('aria-pressed') !== 'true'
        button.setAttribute('aria-pressed',String(pinned))
        button.classList.toggle('mb-pill-secondary',!pinned)
        button.replaceChildren(...(pinned ? [createIcon('check')] : []), 'Pin print')
        message.textContent = pinned ? 'Pinned' : 'Unpinned'
      }
    } },
]
