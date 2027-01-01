import { JobRow, Stepper, mountDesign } from './design/kit.mjs'

mountDesign()
const jobs = [
  { title: 'Publish tide tables', detail: 'Runs at 04:00' },
  { title: 'Import buoy readings', detail: '212 of 640 readings', state: 'running' },
  { title: 'Back up the harbor log', detail: 'Finished at 03:12', state: 'done' },
  { title: 'Send the pilot roster', detail: 'The mail server refused 3 addresses', state: 'failed' },
]
document.querySelector('#jobs').append(...jobs.map(job => JobRow({ ...job, onAction: state => state === 'running' ? 'ready' : 'running' })))
document.querySelector('.crew').append(Stepper({ label: 'pilots on call', value: 2, max: 6 }))
