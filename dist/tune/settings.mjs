/** The freight desk's settings: field rules and validation. Pure; nothing is sent anywhere. */
import { VESSELS } from './freight.mjs'

export const SETTINGS_DEFAULTS = Object.freeze({
  name: 'Kittiwake Freight', email: '', vessel: 'marram', storage: 4, release: 'two', notifyHeld: true, notifyPapers: true, notifyDelivered: false, archive: true,
})
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** Field name → message for every rule a value breaks; an empty object means it can be saved. */
export function validate(values) {
  const errors = {}
  const name = String(values.name ?? '').trim()
  if (!name) errors.name = 'Give the desk a name.'
  else if (name.length > 48) errors.name = `Keep it to 48 characters (now ${name.length}).`
  const email = String(values.email ?? '').trim()
  const wantsMail = values.notifyHeld || values.notifyPapers || values.notifyDelivered
  if (wantsMail && !email) errors.email = 'Add an email for the messages you chose, or turn them off.'
  else if (email && !EMAIL.test(email)) errors.email = 'Use a full address, like desk@example.com.'
  if (!Object.hasOwn(VESSELS, values.vessel)) errors.vessel = 'Choose a vessel.'
  const storage = Number(values.storage)
  if (!Number.isInteger(storage) || storage < 1 || storage > 12) errors.storage = 'Between 1 and 12 days.'
  if (!['anyone', 'two', 'harbour'].includes(values.release)) errors.release = 'Choose who can release cargo.'
  return errors
}
