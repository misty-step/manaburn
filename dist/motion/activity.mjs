import { mountActivity } from '/src/activity.mjs'
import { choose } from '/home/tools.mjs'

const task = { variant: 'ember', state: 'active' }
const run = document.querySelector('#run')
const finish = document.querySelector('#finish')
const fail = document.querySelector('#fail')
const labels = { active: 'Working', waiting: 'Paused', complete: 'Complete', error: 'Failed' }
const actions = { active: 'Pause', waiting: 'Resume', complete: 'Restart', error: 'Retry' }
const stages = ['small','large'].map((id, i) => mountActivity(document.getElementById(id), {
  ...task, label: i ? 'Ember' : '', size: i ? 'stage' : 24,
}))

function update(state) {
  task.state = state
  const ended = state === 'error' || state === 'complete'
  if (ended && [finish, fail].includes(document.activeElement)) run.focus({ preventScroll: true })
  finish.disabled = fail.disabled = ended
  run.textContent = actions[state]
  document.querySelector('#state').textContent = labels[state]
  stages.forEach((stage, i) => stage.set({ ...task, label: i ? task.variant + ', ' + labels[state] : '' }))
  const code = document.querySelector('#code')
  code.textContent = code.textContent
    .replace(/variant: '[a-z]+'/, `variant: '${task.variant}'`)
    .replace(/task.set.*/, `task.set({ state: '${state === 'active' ? 'complete' : state}' })`)
}
choose(document.querySelector('#variant'), (_, button) => {
  task.variant = button.textContent.toLowerCase()
  update(task.state)
})
run.addEventListener('click', () => update(task.state === 'active' ? 'waiting' : 'active'))
finish.addEventListener('click', () => update('complete'))
fail.addEventListener('click', () => update('error'))
update('active')
