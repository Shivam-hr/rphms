export const dayKey = (d) => {
  const x = new Date(d)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}
export const todayKey = () => dayKey(new Date())
export const addDays = (key, n) => {
  const [y, m, d] = key.split('-').map(Number)
  return dayKey(new Date(y, m - 1, d + n))
}
export const fmtDay = (key) => new Date(key + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
export const fmtWeekday = (key) => new Date(key + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short' })
export const fmtWhen = (iso) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
export const initials = (n = '') =>
  n.split(' ').filter(Boolean).slice(0, 2).map((s) => s[0].toUpperCase()).join('') || '?'
export const doctorName = (n = '') => 'Dr. ' + (n.replace(/^dr\.?\s*/i, '') || 'Doctor')
