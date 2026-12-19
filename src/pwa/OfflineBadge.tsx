import { useInstallPrompt } from './hooks'
import { offlineBadge } from './offline'

export function OfflineBadge({ online, anyFromCache, times, now }: { online: boolean; anyFromCache: boolean; times: (number | null)[]; now: number }) {
  const text = offlineBadge(online, anyFromCache, times, now)
  const install = useInstallPrompt()
  return (
    <>
      {text && (
        <div className="offline-badge" role="status">
          ● {text}
        </div>
      )}
      {install && (
        <button className="btn install-btn" onClick={() => void install.install()}>
          INSTALL APP
        </button>
      )}
    </>
  )
}
