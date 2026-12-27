/** The repair shop's intake: jobs, the Needs me / All filter, and what each button does. Pure. */
export const STATUS = Object.freeze({
  new: { label: 'New', action: 'Start job', next: 'bench', icon: 'st-review' },
  stuck: { label: 'Stopped', action: 'Resume', next: 'bench', icon: 'st-failed' },
  bench: { label: 'On the bench', action: 'In progress', next: null, icon: 'st-running' },
  ready: { label: 'Ready', action: 'Collected', next: 'collected', icon: 'st-passed' },
  collected: { label: 'Collected', action: 'Collected', next: null, icon: 'st-passed' },
})
export const FILTERS = Object.freeze(['mine', 'all'])

const note = (label, ok, text) => ({ label, ok, text })
const JOBS = [
  {
    id: 1, time: '09:42', item: 'radio', title: 'Kitchen radio hums on mains power', ticket: 'R-2041', owner: 'Imogen Frayne', status: 'new',
    sketch: 'Speaker grille marked where the hum is loudest.',
    facts: { Shelf: 'B4', Repairer: 'Not assigned', Estimate: '£35 to £50', 'Due by': 'Fri 18 Dec' },
    notes: [
      note('Imogen, at the counter', true, 'Fine on batteries. Hums as soon as it is plugged in, even with the volume at zero.'),
      note('Safety check', true, 'Plug and cable sound. 3 A fuse fitted. Case is double insulated.'),
      note('First look', false, 'Smells warm after ten minutes. Suspect the smoothing capacitor. Not opened yet.'),
    ],
  },
  {
    id: 2, time: '09:18', item: 'bicycle', title: 'Three-speed bicycle slips out of second', ticket: 'R-2040', owner: 'Tomasz Orrell', status: 'bench',
    sketch: 'Rear hub marked. The front wheel stays with Tomasz.',
    facts: { Shelf: 'Stand 1', Repairer: 'Nell', Estimate: '£28', 'Due by': 'Today, 16:00' },
    notes: [
      note('Tomasz, at the counter', true, 'Slips under load on the hill by the chapel. First and third are fine.'),
      note('Cable', true, 'Two turns slack at the hub. Reset with the lever in second.'),
      note('Road test', false, 'Still to do, once the hub oil has settled.'),
    ],
  },
  {
    id: 3, time: '08:57', item: 'lamp', title: 'Desk lamp flickers when the arm moves', ticket: 'R-2038', owner: 'Mrs Adeyemi', status: 'stuck',
    sketch: 'Upper elbow marked, where the wire bends.',
    facts: { Shelf: 'A2', Repairer: 'Joss', Estimate: '£22', 'Due by': 'Thu 17 Dec' },
    notes: [
      note('Mrs Adeyemi, by phone', true, 'It was her father’s. Please keep the original switch.'),
      note('Cause found', true, 'Wire worn through inside the upper elbow. Switch is sound and stays.'),
      note('Power test', false, 'Not safe to run. Waited for 2 m of fabric cable, which came in this morning.'),
    ],
  },
  {
    id: 4, time: '08:31', item: 'machine', title: 'Sewing machine jams on thick cloth', ticket: 'R-2037', owner: 'Callum Reyes', status: 'new',
    sketch: 'Needle plate marked. Lint packed underneath.',
    facts: { Shelf: 'C1', Repairer: 'Not assigned', Estimate: '£40', 'Due by': 'Mon 21 Dec' },
    notes: [
      note('Callum, at the counter', true, 'Fine on cotton. Jams on the second layer of denim. Bobbin case is in the bag.'),
      note('Safety check', true, 'Foot pedal and motor run cool.'),
      note('First look', false, 'Timing looks a few degrees late. Try a size 16 needle before touching it.'),
    ],
  },
  {
    id: 5, time: '07:50', item: 'coat', title: 'Wool coat, lining torn at the sleeve', ticket: 'R-2033', owner: 'Beatrix Lund', status: 'ready',
    sketch: 'Left sleeve marked, 14 cm along the seam.',
    facts: { Shelf: 'Rail 3', Repairer: 'Nell', Estimate: '£18', 'Due by': 'Ready now' },
    notes: [
      note('Beatrix, at the counter', true, 'Caught on a door handle. No need to match the colour exactly.'),
      note('Repair', true, 'New twill panel from shoulder to cuff. Seams doubled.'),
      note('Final check', true, 'Pressed, buttons tightened, spare thread in the inside pocket.'),
    ],
  },
  {
    id: 6, time: '07:06', item: 'clock', title: 'Mantel clock gains ten minutes a day', ticket: 'R-2029', owner: 'Harbour Museum', status: 'ready',
    sketch: 'Pendulum bob marked. It sat 4 mm too high.',
    facts: { Shelf: 'Safe', Repairer: 'Joss', Estimate: '£65', 'Due by': 'Ready now' },
    notes: [
      note('Museum desk, by email', true, 'On show from Saturday. Please do not polish the brass.'),
      note('Repair', true, 'Cleaned and oiled the movement. Lowered the bob by 4 mm.'),
      note('Final check', true, 'Ran for 72 hours. Gained 20 seconds in total.'),
    ],
  },
]
export const inbox = () => ({ filter: 'mine', jobs: JOBS.map((job) => ({ ...job })) })

const needsMe = (job) => job.status === 'new' || job.status === 'stuck'
const present = (job) => job.status !== 'collected'

export const visible = (state) => state.jobs.filter((job) => present(job) && (state.filter === 'all' || needsMe(job)))
export const counts = (state) => ({ mine: state.jobs.filter(needsMe).length, all: state.jobs.filter(present).length })
export function reduceInbox(state, action) {
  switch (action.type) {
    case 'filter':
      return FILTERS.includes(action.filter) ? { ...state, filter: action.filter } : state
    case 'act': {
      const job = state.jobs.find((j) => j.id === action.id)
      const next = job && STATUS[job.status]?.next
      if (!next) return state
      return { ...state, jobs: state.jobs.map((j) => (j === job ? { ...j, status: next } : j)) }
    }
    default:
      return state
  }
}
