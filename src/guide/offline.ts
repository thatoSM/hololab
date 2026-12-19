export const OFFLINE_MESSAGE =
  'The guide is offline. The voice guide needs an internet connection. Everything else in HoloLab keeps working from saved data.'

/** True when the browser reports no network. `navigator.onLine` can be wrong when true, so connect errors are checked too. */
export function isOffline(nav: { onLine?: boolean } | undefined = typeof navigator === 'undefined' ? undefined : navigator): boolean {
  return nav?.onLine === false
}

/** A failed fetch() throws TypeError in browsers; that is how a dead network shows up. */
export function isNetworkError(e: unknown): boolean {
  return e instanceof TypeError
}
