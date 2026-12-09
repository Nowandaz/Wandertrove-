import { useOnline } from '../lib/useOnline'

export function OfflineBanner() {
  const online = useOnline()
  if (online) return null
  return (
    <div role="status" className="border-b border-amber-300 bg-amber-100 px-4 py-2 text-center text-sm text-amber-950">
      You are offline. Trips you have opened before are still here; changes need a connection.
    </div>
  )
}
