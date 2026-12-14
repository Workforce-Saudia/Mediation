// Shared worker attributes: age choices, age-range filters and religion.
// Used by the public worker page, the dashboard list/filters and the Excel export.

export const AGE_MIN = 18
export const AGE_MAX = 65 // 65 is stored for "65+"

/** Ages offered in the worker form: 18 … 64, then "65+" */
export const AGE_OPTIONS = Array.from({ length: AGE_MAX - AGE_MIN + 1 }, (_, i) => AGE_MIN + i)

/** Age ranges used by the filters (only ranges that contain workers are shown on the website) */
export const AGE_BANDS = [
  { id: '18-24', min: 18, max: 24 },
  { id: '25-29', min: 25, max: 29 },
  { id: '30-34', min: 30, max: 34 },
  { id: '35-39', min: 35, max: 39 },
  { id: '40-44', min: 40, max: 44 },
  { id: '45-49', min: 45, max: 49 },
  { id: '50-54', min: 50, max: 54 },
  { id: '55-59', min: 55, max: 59 },
  { id: '60-64', min: 60, max: 64 },
  { id: '65+', min: 65, max: 200 },
]

export const RELIGIONS = ['muslim', 'non_muslim']

/** Display an age: 65 and over → "65+" */
export function ageLabel(age) {
  if (age === null || age === undefined || age === '') return ''
  const n = Number(age)
  return n >= AGE_MAX ? `${AGE_MAX}+` : String(n)
}

/** Label of an age range, e.g. "25–29" or "65+" */
export function bandLabel(id) {
  return id.replace('-', '–')
}

/** Does a worker match the chosen age range? ('' = any, 'none' = age not entered) */
export function inAgeBand(age, bandId) {
  if (!bandId) return true
  const has = age !== null && age !== undefined && age !== ''
  if (bandId === 'none') return !has
  const b = AGE_BANDS.find((x) => x.id === bandId)
  if (!b || !has) return false
  const n = Number(age)
  return n >= b.min && n <= b.max
}

/** Does a worker match the chosen religion? ('' = any, 'none' = not entered) */
export function hasReligion(religion, sel) {
  if (!sel) return true
  if (sel === 'none') return !religion
  return religion === sel
}
