import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { disableShareLink, enableShareLink, getShareToken, shareUrl } from '../lib/trips'

/** Owner-only controls for sharing a trip by private link. */
export function ShareLink({ tripId }: { tripId: string }) {
  const queryClient = useQueryClient()
  const key = ['share', tripId]
  const { data: token, isPending, error } = useQuery({ queryKey: key, queryFn: () => getShareToken(tripId) })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const input = useRef<HTMLInputElement>(null)

  async function run(action: () => Promise<unknown>, failure: string, success?: string) {
    setBusy(true)
    setMessage(null)
    try {
      await action()
      await queryClient.invalidateQueries({ queryKey: key })
      if (success) setMessage({ ok: true, text: success })
    } catch {
      setMessage({ ok: false, text: failure })
    } finally {
      setBusy(false)
    }
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url)
      setMessage({ ok: true, text: 'Link copied.' })
    } catch {
      // Older browsers, or the page is not allowed to use the clipboard: select it so it can be copied by hand.
      input.current?.select()
      setMessage({ ok: true, text: 'Press Ctrl+C (or long-press) to copy the selected link.' })
    }
  }

  return (
    <section aria-labelledby="share-h" className="card mt-4 p-3">
      <h2 id="share-h" className="font-semibold">
        Share by link
      </h2>
      <p className="mt-1 text-sm text-stone-600">Anyone with the link can view this trip without logging in, even while it is private. It is not listed on Explore.</p>
      {error && <p className="mt-2 text-sm text-red-700">Could not check the share link.</p>}
      {!isPending && !error && !token && (
        <button type="button" disabled={busy} onClick={() => run(() => enableShareLink(tripId), 'Could not create the link.', 'Link created.')} className="btn btn-sm btn-secondary mt-2">
          {busy ? 'Creating...' : 'Create share link'}
        </button>
      )}
      {token && (
        <div className="mt-2 space-y-2">
          <label htmlFor="share-url" className="sr-only">
            Share link
          </label>
          <input id="share-url" ref={input} readOnly value={shareUrl(token)} onFocus={(e) => e.target.select()} className="input mt-0 text-sm" />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => copy(shareUrl(token))} className="btn btn-sm btn-primary">
              Copy link
            </button>
            <button type="button" disabled={busy} onClick={() => run(() => disableShareLink(tripId), 'Could not turn the link off.', 'Link turned off. The old link no longer works.')} className="btn btn-sm btn-danger">
              Turn off link
            </button>
          </div>
        </div>
      )}
      {/* aria-live rather than role="status": pages that include this already use status messages of their own. */}
      <p aria-live="polite" className={`mt-2 text-sm ${message?.ok === false ? 'text-red-700' : 'text-green-800'}`}>
        {message?.text}
      </p>
    </section>
  )
}
