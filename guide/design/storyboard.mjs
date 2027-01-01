// One entry for each component: why it exists, and every state it has.
// A state returns an element. Use real words, and the longest you expect.
import * as design from './components.mjs'

const invoice = { title: 'Invoice 2041', detail: 'Due on Friday', action: 'Send invoice' }

export const ActionRow = {
  why: 'Pairs one task with the one button that finishes it, so a list of work reads as a list.',
  states: {
    Ready: () => design.ActionRow({ ...invoice, onAction: row => row.replaceWith(design.ActionRow({ ...invoice, done: true })) }),
    Sending: () => design.ActionRow({ ...invoice, busy: true }),
    Done: () => design.ActionRow({ ...invoice, done: true }),
  },
}
