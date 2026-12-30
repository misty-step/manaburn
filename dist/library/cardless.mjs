const make = (tag, attrs, ...children) => {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value)
  node.append(...children)
  return node
}
const choice = (key, label, ...options) => ({ key, label, options })

// Lengths go through one constructed sheet, never a style attribute.
let sheet
function lengths(rules) {
  sheet ??= new CSSStyleSheet()
  if (!document.adoptedStyleSheets.includes(sheet)) document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  sheet.replaceSync(rules)
}

const FLOUR = [['Whole wheat', 62, 'positive'], ['Rye', 27, 'positive'], ['Spelt', 9, 'caution'], ['Barley', .4, 'danger']]
function drawBars(stage, { fill }) {
  lengths(FLOUR.map(([, share], i) => `#cp-bar-${i} { --mb-bar: ${share} }`).join('\n'))
  stage.append(make('ul', { class: 'mb-rule-list cp-cardless', 'aria-label': 'Flour left in the store' }, ...FLOUR.map(([name, share, tone], i) => {
    const bar = make('span', { class: 'mb-bar-fill', id: 'cp-bar-' + i })
    if (fill === 'Hatched') bar.dataset.tone = 'hatch'
    if (fill === 'By meaning') bar.dataset.tone = tone
    return make('li', { class: 'mb-bar-row' }, make('span', {}, name), make('span', { class: 'mb-bar-track' }, bar), make('b', {}, share + '%'))
  })))
}

const OVENS = { 'Deck oven': '231 °C at 05:40', 'Proofing room': '27 °C at 05:42' }
function openTray(stage, { reading }) {
  let chosen = null
  const name = make('strong', {}), note = make('p', { class: 'mb-tray-well', role: 'status' })
  const label = make('span', {}, 'Read the sensor')
  const read = make('button', { type: 'button', class: 'mb-tray-item' }, label)
  const panel = make('aside', { class: 'mb-tray', id: 'cp-tray', 'aria-label': 'Oven details', hidden: '' }, make('div', { class: 'mb-tray-head' }, name), note, read)
  let failed = false
  const say = (text, tone) => {
    note.replaceChildren(text)
    note.classList.toggle('cp-tray-bad', tone === 'bad')
    note.classList.toggle('cp-tray-ok', tone === 'ok')
  }
  const buttons = Object.keys(OVENS).map(oven => {
    const button = make('button', { type: 'button', class: 'mb-pill mb-pill-secondary', 'aria-pressed': 'false', 'aria-controls': 'cp-tray' }, oven)
    button.onclick = () => {
      chosen = chosen === oven ? null : oven
      failed = false
      buttons.forEach(other => other.setAttribute('aria-pressed', String(other === button && chosen !== null)))
      panel.hidden = !chosen
      if (!chosen) return
      name.textContent = oven
      label.textContent = 'Read the sensor'
      say('Last reading ' + OVENS[oven])
    }
    return button
  })
  read.onclick = () => {
    failed = reading === 'Fails once' && !failed
    label.textContent = failed ? 'Read it again' : 'Read the sensor'
    if (failed) say('The sensor did not answer. Check its plug, then read it again.', 'bad')
    else say(chosen + ' reads ' + OVENS[chosen].split(' at ')[0] + ' now', 'ok')
  }
  stage.append(make('div', { class: 'cp-stack cp-cardless' }, make('div', { class: 'cp-line' }, ...buttons), panel))
}

export const bars = { group: 'Content', id: 'bars', name: 'Labeled bars', source: '.mb-rule-list · .mb-bar-row · .mb-bar-fill', description: 'Each bar carries its own name and number, so it needs no legend. By meaning, a bar turns when the store runs low. A share too small to draw still shows, and zero stays empty.',
    controls: [choice('fill', 'Fill', 'One ink', 'By meaning', 'Hatched')], mount: drawBars }

export const tray = { group: 'Overlays', id: 'tray', name: 'Inspector tray', source: '.mb-tray · .mb-tray-item · .mb-tray-well', description: 'Pick an oven to see its last reading. The tray stays on the page beside your choice, and the corners inside it follow its own.',
    controls: [choice('reading', 'Next reading', 'Fails once', 'Works')], mount: openTray }
