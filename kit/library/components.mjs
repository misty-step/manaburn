import { createFieldGlyph, createProductMark, PRODUCT_MARKS } from '../src/brand.mjs'
import { createIcon, ICON_NAMES } from '../src/icons.mjs'
import { mountSegment, mountTabs } from '../src/motion.mjs'

const make = (tag, attrs, ...children) => {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value)
  node.append(...children)
  return node
}
const box = (cls, ...children) => make('div', { class: cls }, ...children)
const button = (text, cls = 'mb-pill') => make('button', { type: 'button', class: cls }, text)
const link = (name, href, cls = 'cp-link') => make('a', { href, class: cls }, name)
const meta = text => make('span', { class: 'mb-meta' }, text)
const status = () => make('span', { class: 'mb-meta', role: 'status' })
const title = text => make('p', { class: 'mb-title' }, text)
const stack = (...items) => box('cp-stack', ...items)
const line = (...items) => box('cp-line', ...items)
const choice = (key, label, ...options) => ({ key, label, options })
const specimen = group => (id, name, source, description, controls, mount) =>
  ({ group, id, name, source, description, controls, mount })
const nav = specimen('Navigation')
const form = specimen('Forms')
const content = specimen('Content')
const feedback = specimen('Feedback')
const overlay = specimen('Overlays')
const brand = specimen('Brand')
const availability = choice('state', 'State', 'Enabled', 'Disabled')
const length = choice('length', 'Label', 'Short', 'Long')
const editions = [
  { name: 'The crossing', medium: 'Woodblock', slug: 'woodblock/scene', alt: 'A red-cloaked walker crosses a bridge between pine-covered cliffs.', copies: 32 },
  { name: 'Listening station', medium: 'Cyanotype', slug: 'cyanotype/product', alt: 'A wire dish points out over the ocean into the Milky Way.', copies: 18 },
  { name: 'Switchyard', medium: 'Halftone', slug: 'halftone/product', alt: 'A vermilion train cuts across a mesh of black tracks.', copies: 24 },
]
const atlas = plate => '../atlas/#' + plate.slug
const art = (slug, alt, cls = 'cp-art') =>
  make('img', { src: '../atlas/art/' + slug.replace('/', '-') + '.webp', class: cls, alt })

// The spring segment manages its own roving focus. Tabs supply the same
// keyboard contract to the package's underlined rail.
function selection(stage, signal, segmented, labels, values) {
  const row = make('div', {
    role: 'tablist', 'aria-label': segmented ? 'Print run' : 'Edition details',
    class: segmented ? 'mb-segment cp-segment' : 'mb-tabs cp-tabs',
  })
  const panel = make('div', { id: 'cp-panel', role: 'tabpanel', class: 'cp-panel', tabindex: '0' })
  const tabs = labels.map((label, i) => make('button', {
    role: 'tab', type: 'button', id: 'cp-tab-' + i, 'aria-controls': panel.id,
  }, label))
  const show = index => {
    tabs.forEach((tab, i) => {
      tab.removeAttribute('aria-current')
      tab.setAttribute('aria-selected', String(index === i))
      tab.tabIndex = index === i ? 0 : -1
    })
    panel.setAttribute('aria-labelledby', tabs[index].id)
    panel.replaceChildren(title(values[index][0]), meta(values[index][1]))
  }
  row.append(...tabs)
  show(0)
  stage.append(stack(row, panel))
  const controller = segmented
    ? mountSegment(row, { manageSelection: true, onSelect: show })
    : mountTabs(row, { onSelect: show })
  signal.addEventListener('abort', () => controller.destroy(), { once: true })
  if (!segmented) tabs.forEach((tab, i) => {
    tab.onclick = () => controller.select(i)
    tab.onkeydown = event => {
      const to = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 }[event.key]
      if (to === undefined) return
      event.preventDefault()
      const n = (to + tabs.length) % tabs.length
      controller.select(n, { snap: true })
      tabs[n].focus()
    }
  })
}

function options(type, labels, state) {
  const group = make('fieldset', { class: 'mb-options cp-options' },
    make('legend', {}, type === 'radio' ? 'Paper stock' : 'Include with the print'))
  labels.forEach((text, i) => {
    const input = make('input', { type, name: 'cp-' + type })
    input.checked = !i
    input.disabled = state === 'Disabled'
    group.append(make('label', { class: 'mb-option' }, input, text))
  })
  return group
}

function footer(credit, tag = 'footer') {
  const end = make(tag, { class: 'mb-footer cp-footer' },
    make('nav', { 'aria-label': 'Print resources' },
      link('Atlas', '../atlas/'), link('Field guide', '../atlas/guide.html')))
  if (credit === 'Show') end.append(document.getElementById('credit').content.cloneNode(true))
  return end
}
const credit = choice('credit', 'Studio credit', 'Show', 'Hide')

export const components = [
  nav('tabs', 'Tabs', 'mountTabs', 'Move between sections with the arrow keys. Home and End jump to the edges.', [length],
    (stage, v, signal) => selection(stage, signal, false,
      ['Edition', 'Paper', v.length === 'Long' ? 'Collection history' : 'History'],
      [['Lantern wake', '18 signed prints'], ['Mulberry', 'Handmade · 85 g/m²'], ['First impression', 'Numbered in pencil']])),
  nav('segment', 'Segmented control', 'mountSegment', 'Switch the reporting period while the ink is still moving.',
    [choice('count', 'Choices', 'Three', 'Two')], (stage, v, signal) =>
      selection(stage, signal, true, ['Day', 'Week', 'Month'].slice(0, v.count === 'Three' ? 3 : 2),
        [['8 prints', '2 editions'], ['46 prints', '5 editions'], ['156 prints', '11 editions']])),
  nav('links', 'Links', '.mb-feedback a', 'Follow a link to its actual destination. Tab through the text to inspect focus.', [length],
    (stage, v) => stage.append(make('p', { class: 'cp-prose' }, 'Compare ',
      link(v.length === 'Long' ? 'the woodblock print of a traveller on a bridge' : 'The crossing', atlas(editions[0])),
      ' with ', link('Transit in halftone', '../atlas/#halftone/scene'), '.'))),
  nav('chrome', 'Page header', '.mb-chrome', 'Compare the top of a page with the surface that appears on scroll.',
    [choice('position', 'Position', 'Scrolled', 'Top')], (stage, v) => {
      const header = make('header', { class: 'mb-chrome cp-chrome' }, link('Atlas', '../atlas/'),
        createFieldGlyph('organic', { size: 26 }), link('Guide', '../atlas/guide.html'))
      header.toggleAttribute('data-scrolled', v.position === 'Scrolled')
      stage.append(header)
    }),
  nav('footer', 'Footer', '.mb-footer', 'Keep the next destinations together and let the credit wrap separately.', [credit],
    (stage, v) => stage.append(footer(v.credit))),
  nav('illustrated-footer', 'Illustrated footer', '.mb-footer-illustrated', 'Compare two closing scenes with navigation on clear paper.',
    [choice('scene', 'Print', 'First snow', 'Poppy hill'), credit], (stage, v) => {
      const slug = v.scene === 'First snow' ? 'woodblock/ending' : 'gouache/ending'
      stage.append(make('footer', { class: 'mb-footer-illustrated cp-ending' },
        make('header', {}, title(v.scene), link('View print', '../atlas/#' + slug)),
        footer(v.credit, 'div'), art(slug, '', 'mb-footer-art')))
    }),

  form('text-field', 'Text input', '.mb-input', 'Edit the address to clear an error or compare a locked field.',
    [choice('state', 'State', 'Empty', 'Filled', 'Error', 'Disabled')], (stage, v) => {
      const input = make('input', { class: 'mb-input', type: 'email', autocomplete: 'off', required: '',
        placeholder: 'name@example.com', 'aria-describedby': 'cp-hint' })
      const message = status()
      message.id = 'cp-hint'
      input.value = v.state === 'Error' ? 'studio@' : v.state === 'Empty' ? '' : 'studio@example.com'
      input.disabled = v.state === 'Disabled'
      const check = () => {
        const invalid = !input.validity.valid
        input.setAttribute('aria-invalid', String(invalid))
        message.textContent = invalid ? 'Enter a complete email address.' : 'Address looks good.'
      }
      message.textContent = input.disabled ? 'Set by the publisher.' : 'Used only for this preview.'
      if (v.state === 'Error') check()
      input.onblur = check
      input.oninput = check
      stage.append(stack(make('label', { class: 'mb-field-group' }, 'Email address', input), message))
    }),
  form('search', 'Search', '.mb-input', 'Filter the print index by title or medium. Clear the query to see every match.',
    [choice('start', 'Query', 'All', 'One match', 'No matches')], (stage, v) => {
      const input = make('input', { class: 'mb-input', type: 'search', placeholder: 'Title or medium' })
      const results = make('ul', { class: 'cp-list' })
      const count = status()
      input.value = { All: '', 'One match': 'wood', 'No matches': 'mosaic' }[v.start]
      input.oninput = () => {
        const matches = editions.filter(p => (p.name + ' ' + p.medium).toLowerCase().includes(input.value.trim().toLowerCase()))
        count.textContent = matches.length === 1 ? '1 print' : matches.length + ' prints'
        results.replaceChildren(...matches.map(p => make('li', {}, link(p.name, atlas(p)), meta(p.medium))))
      }
      input.oninput()
      stage.append(stack(make('label', { class: 'mb-field-group' }, 'Search prints', input), count, results))
    }),
  form('select', 'Select', '.mb-select', 'Choose a print and inspect the corresponding impression.', [availability], (stage, v) => {
    const select = make('select', { class: 'mb-select' }, ...editions.map(p => make('option', {}, p.name)))
    const preview = box('cp-preview')
    select.disabled = v.state === 'Disabled'
    select.onchange = () => {
      const p = editions[select.selectedIndex]
      preview.replaceChildren(art(p.slug, p.alt), meta(p.medium))
    }
    select.onchange()
    stage.append(stack(make('label', { class: 'mb-field-group' }, 'Edition', select), preview))
  }),
  form('range', 'Range slider', 'input[type=range]', 'Drag to set the print run. Use the arrow keys for exact adjustments.',
    [choice('step', 'Step', '1', '10')], (stage, v) => {
      const slider = make('input', { id: 'cp-copies', type: 'range', min: '10', max: '100', value: '40', step: v.step })
      const amount = make('output', { for: slider.id, class: 'mb-meta' })
      slider.oninput = () => {
        amount.value = slider.value + ' copies'
        slider.setAttribute('aria-valuetext', amount.value)
      }
      slider.oninput()
      stage.append(stack(line(make('label', { for: slider.id }, 'Print run'), amount), slider))
    }),
  form('checkbox', 'Checkboxes', '.mb-option', 'Select any combination of extras with a click or the space bar.', [availability, length],
    (stage, v) => stage.append(options('checkbox', ['Protective sleeve',
      v.length === 'Long' ? 'Certificate of authenticity with the artist’s signature and edition number' : 'Certificate', 'Gift note'], v.state))),
  form('radio', 'Radio buttons', '.mb-options', 'Choose one stock. Arrow keys move the selection within the group.', [availability],
    (stage, v) => stage.append(options('radio', ['Mulberry', 'Cotton rag', 'Recycled linen'], v.state))),
  form('switch', 'Switch', '.mb-switch', 'Toggle the caption below the print. The full label is a touch target.', [availability],
    (stage, v) => {
      const input = make('input', { type: 'checkbox', role: 'switch' })
      input.checked = true
      input.disabled = v.state === 'Disabled'
      const label = meta('Lantern wake · Woodblock and halftone')
      input.onchange = () => { label.hidden = !input.checked }
      stage.append(stack(make('label', { class: 'mb-switch' }, input, make('span', { class: 'mb-switch-track' }), 'Show caption'),
        art('lantern-wake', 'A single red lantern on a ferry.'), label))
    }),

  content('typography', 'Typography', '.mb-display · .mb-title · .mb-meta', 'See how display type, running text and metadata divide the work.',
    [choice('size', 'Heading', 'Display', 'Title'), choice('accent', 'Emphasis', 'Italic', 'Roman')], (stage, v) =>
      stage.append(stack(meta('PLATE 04   /   WOODBLOCK'),
        make('p', { class: v.size === 'Display' ? 'mb-display' : 'mb-title' }, 'First ',
          v.accent === 'Italic' ? make('em', {}, 'snow') : 'snow'),
        make('p', { class: 'cp-prose' }, 'Leave the paper bare where the light falls. A single red fox gives the hillside its scale.')))),
  content('cards', 'Cards', '.mb-card · .mb-lift', 'Choose a layout and open the print. Compare the resting and pressed edges.',
    [choice('media', 'Image', 'Show', 'Hide'), choice('response', 'Hover', 'Lift', 'Still')], (stage, v) => {
      const card = link('', atlas(editions[0]), 'cp-card mb-card' + (v.response === 'Lift' ? ' mb-lift' : ''))
      if (v.media === 'Show') card.append(art(editions[0].slug, ''))
      card.append(box('cp-card-copy', meta('WOODBLOCK   /   01'), title(editions[0].name), 'Open the print in the visual atlas.'))
      stage.append(card)
    }),
  content('lists', 'Lists', '.mb-card-divide', 'Follow a print to the atlas. Check how the metadata responds to a long title.',
    [length, choice('frame', 'Surface', 'Card', 'Plain')], (stage, v) => {
      const row = (p, i) => make('li', { class: 'mb-card-divide' },
        link(!i && v.length === 'Long' ? 'The crossing through the high mountain pass at first light' : p.name, atlas(p)), meta(p.medium))
      stage.append(make('ul', { class: 'cp-list' + (v.frame === 'Card' ? ' mb-card' : '') }, ...editions.map(row)))
    }),
  content('table', 'Sortable table', 'table · aria-sort', 'Sort by print title or number of copies. Select the same column to reverse the order.',
    [choice('density', 'Rows', 'Comfortable', 'Compact')], (stage, v) => {
      const body = make('tbody', {})
      const labels = ['Print', 'Copies']
      let column = 0, order = 1
      const headings = labels.map((label, i) => {
        const action = button(label, 'cp-sort')
        action.onclick = () => {
          order = i === column ? -order : 1
          column = i
          render()
        }
        return make('th', { scope: 'col' }, action)
      })
      function render() {
        headings.forEach((th, i) => {
          th.removeAttribute('aria-sort')
          th.firstChild.replaceChildren(labels[i], createIcon(column === i ? 'chevron' : 'sort'))
          if (column === i) th.setAttribute('aria-sort', order === 1 ? 'ascending' : 'descending')
        })
        const rows = [...editions].sort((a, b) => order * (column ? a.copies - b.copies : a.name.localeCompare(b.name)))
        body.replaceChildren(...rows.map(p => make('tr', {}, make('th', { scope: 'row' }, p.name), make('td', {}, p.copies))))
      }
      render()
      stage.append(make('table', { class: 'cp-table', 'aria-label': 'Print runs', 'data-density': v.density },
        make('thead', {}, make('tr', {}, ...headings)), body))
    }),
  content('keycaps', 'Keyboard shortcuts', '.mb-kbd', 'Compare compact modifier symbols with written names.',
    [choice('platform', 'Keyboard', 'Mac', 'Windows')], (stage, v) => {
      const keys = v.platform === 'Mac' ? ['⌘', '⇧'] : ['Ctrl', 'Shift']
      const shortcut = (name, ...caps) => line(name, box('cp-keys', ...caps.map(key => make('kbd', { class: 'mb-kbd' }, key))))
      stage.append(stack(shortcut('Copy', keys[0], 'C'), shortcut('Paste', keys[0], 'V'), shortcut('Reopen tab', ...keys, 'T')))
    }),

  feedback('badges', 'Badges', '.mb-badge', 'Compare four states with or without an icon. The label carries the meaning.',
    [choice('icon', 'Icons', 'Show', 'Hide')], (stage, v) => {
      const badge = (text, cls, icon) => make('span', { class: 'mb-badge ' + cls }, v.icon === 'Show' ? createIcon(icon) : '', text)
      stage.append(box('cp-line cp-badges', badge('Queued', '', 'st-running'), badge('Passed', 'mb-badge-ok', 'st-passed'),
        badge('Needs review', 'mb-badge-warn', 'st-review'), badge('Failed', 'mb-badge-bad', 'st-failed')))
    }),
  feedback('notices', 'Notices', '.mb-notice', 'Dismiss a message or retry a failed save and watch the status change in place.',
    [choice('tone', 'Tone', 'Error', 'Info', 'Success')], (stage, v) => {
      const notice = make('div', { role: 'status' })
      const action = button('', 'mb-pill mb-pill-secondary')
      function render(tone) {
        const error = tone === 'Error'
        notice.className = 'mb-notice cp-notice' + (error ? ' mb-notice-bad' : '')
        notice.replaceChildren(createIcon(error ? 'alert' : tone === 'Info' ? 'info' : 'check'),
          make('span', {}, { Error: 'Couldn’t save this proof. Your edits are still here.', Info: 'Drafts stay on this device.', Success: 'Proof saved.' }[tone]))
        action.textContent = error ? 'Retry' : 'Dismiss'
        action.onclick = error ? () => render('Success') : () => {
          notice.hidden = true
          action.textContent = 'Show notice'
          action.onclick = () => { notice.hidden = false; render(v.tone) }
        }
      }
      render(v.tone)
      stage.append(stack(notice, action))
    }),
  feedback('empty-state', 'Empty results', '.mb-empty', 'Use the recovery action to go from no matches to the full print index.',
    [choice('query', 'Query', 'Short', 'Long')], (stage, v) => {
      const query = v.query === 'Short' ? 'etching' : 'autumn-landscape-from-the-northern-islands'
      const reset = button('Clear filter')
      const empty = box('mb-empty', make('p', {}, 'No prints match ', make('q', {}, query), '.'), reset)
      reset.onclick = () => {
        const links = editions.map(p => link(p.name, atlas(p)))
        empty.replaceChildren(...links)
        links[0].focus()
      }
      stage.append(empty)
    }),
  feedback('progress', 'Progress bar', '.mb-progress', 'Advance one impression at a time. A count stays visible even when motion is reduced.',
    [choice('start', 'Start', 'Halfway', 'Empty', 'Complete')], (stage, v) => {
      const bar = box('mb-progress', make('span', {}))
      bar.setAttribute('role', 'progressbar')
      bar.setAttribute('aria-label', 'Impressions printed')
      bar.setAttribute('aria-valuemax', '4')
      const count = status()
      const step = button('')
      let n = { Halfway: 2, Empty: 0, Complete: 4 }[v.start]
      function render() {
        bar.dataset.count = n
        bar.setAttribute('aria-valuenow', n)
        count.textContent = n + ' of 4 impressions'
        step.textContent = n === 4 ? 'Start again' : 'Print next'
      }
      step.onclick = () => { n = (n + 1) % 5; render() }
      render()
      stage.append(stack(bar, line(count, step)))
    }),

  overlay('dialog', 'Dialog', 'dialog · .mb-dialog', 'Open a modal preview. Try Escape, then check where keyboard focus returns.',
    [choice('shape', 'Presentation', 'Drawer', 'Centered')], (stage, v, signal) => {
      const open = button('Preview print')
      const close = button('Close', 'mb-pill mb-pill-secondary')
      const heading = title('Air mail')
      heading.id = 'cp-preview-heading'
      const dialog = make('dialog', { class: v.shape === 'Drawer' ? 'mb-dialog' : 'mb-card cp-modal', 'aria-labelledby': heading.id },
        box('mb-dialog-head', heading, close),
        box('mb-dialog-body cp-preview', art('gouache/product', 'An envelope above a coastal village.'), meta('Gouache · 24 copies')))
      open.onclick = () => dialog.showModal()
      close.onclick = () => dialog.close()
      signal.addEventListener('abort', () => dialog.close(), { once: true })
      stage.append(open, dialog)
    }),
  overlay('popover', 'Popover', '.mb-popover · .mb-options', 'Pick a paper stock from the menu. Click outside or press Escape to dismiss.',
    [choice('mode', 'Selection', 'One', 'Several')], (stage, v) => {
      const many = v.mode === 'Several'
      const group = options(many ? 'checkbox' : 'radio', ['Mulberry', 'Cotton rag', 'Recycled linen'])
      group.querySelector('legend').className = 'mb-sr'
      group.querySelector('legend').textContent = 'Paper stock'
      const trigger = button('Paper stock', 'mb-pill mb-pill-secondary')
      trigger.append(createIcon('chevron'))
      const current = status()
      const pop = make('div', { id: 'cp-stock', class: 'mb-popover cp-stock', popover: 'auto' }, group)
      trigger.setAttribute('popovertarget', pop.id)
      group.onchange = () => {
        current.textContent = [...group.querySelectorAll(':checked')].map(i => i.parentElement.textContent).join(', ') || 'No stock selected'
        if (!many && pop.matches(':popover-open')) {
          pop.hidePopover()
          trigger.focus()
        }
      }
      group.onchange()
      stage.append(box('cp-center', trigger, current, pop))
    }),

  brand('marks', 'Product marks', 'createProductMark', 'Compare the original three strokes with four related product identities.',
    [choice('size', 'Size', '32', '20', '48')], (stage, v) => {
      const size = Number(v.size)
      const canonical = suffix => make('img', { class: suffix ? 'cp-night' : 'cp-day', alt: '', width: size, height: size, src: '../src/mark' + suffix + '.svg' })
      const list = box('cp-marks', box('cp-mark', canonical(''), canonical('-dark'), 'Misty Step'))
      for (const [id, mark] of Object.entries(PRODUCT_MARKS)) list.append(box('cp-mark', createProductMark(id, { size }), mark.label))
      stage.append(list)
    }),
  brand('icons', 'Icons', 'createIcon', 'Choose a symbol to inspect its name and drawing at a larger size.',
    [choice('size', 'Size', '16', '20', '24')], (stage, v) => {
      const selected = make('div', { class: 'cp-mark', role: 'status' })
      const grid = box('cp-icons')
      for (const name of ICON_NAMES) {
        const pick = button(createIcon(name, { size: Number(v.size) }), 'cp-icon')
        pick.setAttribute('aria-label', name)
        pick.title = name
        pick.onclick = () => {
          for (const child of grid.children) child.setAttribute('aria-pressed', String(child === pick))
          selected.replaceChildren(createIcon(name, { size: 42 }), meta(name))
        }
        grid.append(pick)
      }
      grid.firstChild.click()
      stage.append(stack(selected, grid))
    }),
  brand('field-glyphs', 'Field glyphs', 'createFieldGlyph', 'Inspect each five-by-five pattern at different dot sizes and shapes.',
    [choice('shape', 'Shape', 'Round', 'Square'), choice('weight', 'Weight', 'Regular', 'Fine')], (stage, v) => {
      const group = box('cp-marks')
      for (const name of ['Organic', 'Currents', 'Caustics']) {
        const glyph = createFieldGlyph(name.toLowerCase(), { size: 56, sharp: v.shape === 'Square', dot: v.weight === 'Fine' ? .56 : 1 })
        group.append(box('cp-mark', glyph, name))
      }
      stage.append(group)
    }),
]
