import { useState } from 'react'

interface Props {
  /** Path on this site, e.g. "/trips/<id>". */
  path: string
  title: string
}

/** Shares a public trip: the phone's share sheet where there is one, otherwise copies the link. */
export function ShareButton({ path, title }: Props) {
  const [note, setNote] = useState('')

  async function share() {
    const url = `${window.location.origin}${path}`
    setNote('')
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, url })
      } catch {
        // The person closed the share sheet; nothing to report.
      }
      return
    }
    try {
      await navigator.clipboard.writeText(url)
      setNote('Link copied')
    } catch {
      setNote(url)
    }
  }

  return (
    <>
      <button type="button" onClick={share} className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded border border-stone-300 bg-white px-3 text-sm text-stone-700 hover:border-amber-700 sm:min-h-9">
        <span aria-hidden="true">↗</span> Share
      </button>
      <span aria-live="polite" className="min-w-0 text-sm break-all text-green-800">
        {note}
      </span>
    </>
  )
}
