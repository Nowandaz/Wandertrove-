import { useState } from 'react'

interface Props {
  name: string
  url?: string | null
  size?: number
}

export function Avatar({ name, url, size = 40 }: Props) {
  // If the picture cannot be loaded (deleted, or no connection), fall back to the initial.
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const style = { width: size, height: size }
  if (url && url !== failedUrl) {
    return (
      <img
        src={url}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        onError={() => setFailedUrl(url)}
        style={style}
        className="shrink-0 rounded-full border border-stone-300 object-cover"
      />
    )
  }
  return (
    <span aria-hidden="true" style={{ ...style, fontSize: size / 2.5 }} className="inline-flex shrink-0 items-center justify-center rounded-full bg-amber-800 font-semibold text-white">
      {name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  )
}
