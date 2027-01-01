import { mountKit } from '/manaburn/kit.mjs'
import { drawFilm, film, filmFonts, playFilm } from './film.mjs'

mountKit()
const canvas = document.querySelector('#film')
await filmFonts()
if (new URLSearchParams(location.search).has('render')) Object.assign(window, { film, drawFilm })
else playFilm(canvas)
document.documentElement.dataset.film = 'ready'
