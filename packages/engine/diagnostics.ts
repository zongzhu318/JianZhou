import type { Params } from '../schema'
type Entry = {
  time: string
  scene: string
  event: string
  params?: Params
  message?: string
}
export function logEvent(
  scene: string,
  event: string,
  params?: Params,
  message?: string,
) {
  // Dates are read from the device. The log never receives course notes or answers.
  try {
    const day = new Date().toISOString().slice(0, 10),
      key = 'jianzhou.log.' + day
    const cutoff = new Date(Date.now() - 6 * 86400000)
      .toISOString()
      .slice(0, 10)
    for (const k of Object.keys(localStorage))
      if (k.startsWith('jianzhou.log.') && k.slice(13) < cutoff)
        localStorage.removeItem(k)
    const items: Entry[] = JSON.parse(localStorage.getItem(key) ?? '[]')
    items.push({
      time: new Date().toISOString(),
      scene,
      event,
      params,
      message,
    })
    localStorage.setItem(key, JSON.stringify(items.slice(-240)))
  } catch {
    /* A full or disabled storage area must not interrupt a lesson. */
  }
}
