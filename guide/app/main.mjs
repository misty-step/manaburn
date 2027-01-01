import { mountKit, mountSoundToggle, pop } from '/manaburn/kit.mjs'
import config from './design/kit.json' with { type: 'json' }
import { FieldNote } from './design/components.mjs'

document.documentElement.dataset.register = config.register
document.documentElement.dataset.manaburnRegister = config.register
const kit = mountKit({ sound: config.sound })
const audio = document.querySelector('button')
mountSoundToggle(audio, kit.sound)
document.querySelector('main').append(FieldNote('Unpinned', { ...kit, pop, motion: config.motion }), audio)
