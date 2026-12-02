// Display metadata + the same thresholds the database trigger uses.
export const VITALS = {
  heart_rate:   { label: 'Heart rate',   unit: 'bpm',  range: [60, 100] },
  systolic_bp:  { label: 'Systolic BP',  unit: 'mmHg', range: [90, 139] },
  diastolic_bp: { label: 'Diastolic BP', unit: 'mmHg', range: [60, 89] },
  temperature:  { label: 'Temperature',  unit: '°C',   range: [36.1, 37.2] },
  spo2:         { label: 'SpO2',         unit: '%',    range: [95, 100] },
}
export const VITAL_KEYS = Object.keys(VITALS)

export const fmtTime = (t) => new Date(t).toLocaleTimeString()

// latest reading per vital type from a list sorted newest-first
export function latestByType(list) {
  const out = {}
  for (const v of list) if (!out[v.vital_type]) out[v.vital_type] = v
  return out
}
