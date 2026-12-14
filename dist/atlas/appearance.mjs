import '../interaction.mjs'
import { createTheme } from '../src/theme.mjs'
import { createIcon } from '../src/icons.mjs'

const theme = createTheme()
function themeIcon() {
  const b = document.querySelector('#theme')
  b.title = 'Theme · ' + theme.preference + ' · switch to ' + nextTheme()
  b.setAttribute('aria-label', b.title)
  b.replaceChildren(createIcon(theme.preference))
}
const nextTheme = () => ({ system:'light', light:'dark', dark:'system' })[theme.preference]
document.querySelector('#theme').onclick = () => theme.set(nextTheme())
theme.subscribe(themeIcon)
themeIcon()
