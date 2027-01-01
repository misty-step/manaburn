// The frame: one board, seen at a real 1440 or 390 wide so its media queries answer.
import { createIcon, mountKit, mountSegment } from './manaburn/kit.mjs'

const { theme } = mountKit()
const find = selector => document.querySelector(selector)
const frame = find('#board'), stage = frame.parentElement, sheet = new CSSStyleSheet()
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]

const themes = find('#themes'), modes = ['system', 'light', 'dark']
for (const button of themes.children) button.prepend(createIcon(button.dataset.icon))
const mode = () => modes.indexOf(theme.preference)
function choose(bar, index) {
  ;[...bar.querySelectorAll('button')].forEach((button, i) => { button.setAttribute('aria-selected', String(i === index)); button.tabIndex = i === index ? 0 : -1 })
}
choose(themes, mode())
// The board listens to the same saved choice, so both change together.
const themeBar = mountSegment(themes, { manageSelection: true, onSelect: index => theme.set(modes[index]) })
theme.subscribe(() => { if (themeBar.getIndex() !== mode()) themeBar.select(mode(), { silent: true }) })

const sizes = find('#sizes'), widths = [...sizes.children].map(button => Number(button.dataset.width))
let width = innerWidth < 700 ? 390 : 1440
function fit() {
  const scale = Math.min(1, stage.clientWidth / width)
  sheet.replaceSync(`#board { inline-size: ${width}px; block-size: ${stage.clientHeight / scale}px; scale: ${scale} }`)
}
choose(sizes, widths.indexOf(width))
mountSegment(sizes, { manageSelection: true, onSelect: index => { width = widths[index]; fit() } })
new ResizeObserver(fit).observe(stage)
fit()
