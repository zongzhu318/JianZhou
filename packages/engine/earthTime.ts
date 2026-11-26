// Fixed UTC offsets in hours for the model's 365-day teaching calendar.
export const earthTimeZones = [
  ...Array.from({ length: 27 }, (_, i) => i - 12),
  -9.5, -3.5, -2.5, 3.5, 4.5, 5.5, 5.75, 6.5, 8.75, 9.5, 10.5, 12.75, 13.75,
].sort((a, b) => a - b)

export function zoneLabel(offset: number) {
  if (offset === 0) return 'UTC'
  const minutes = Math.round(Math.abs(offset) * 60)
  return 'UTC' + (offset < 0 ? '−' : '+') +
    String(Math.floor(minutes / 60)).padStart(2, '0') + ':' +
    String(minutes % 60).padStart(2, '0')
}

export function earthTimeLabel(utc: number, offset: number, modelDay?: number) {
  const minutes = Math.round((utc + offset) * 60)
  const dayShift = Math.floor(minutes / 1440)
  const inDay = minutes - dayShift * 1440
  const clock = String(Math.floor(inDay / 60)).padStart(2, '0') + ':' +
    String(inDay % 60).padStart(2, '0')
  if (modelDay === undefined) {
    return (dayShift < 0 ? '前日 ' : dayShift > 0 ? '次日 ' : '') + clock
  }
  const localDay = modelDay + dayShift
  const yearShift = Math.floor((localDay - 1) / 365)
  const day = Number((localDay - yearShift * 365).toFixed(2))
  return (yearShift < 0 ? '上年' : yearShift > 0 ? '次年' : '') +
    '第 ' + day + ' 日 · ' + clock
}
