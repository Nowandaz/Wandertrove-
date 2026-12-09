interface Props {
  name: string
  url?: string | null
  size?: number
}

export function Avatar({ name, url, size = 40 }: Props) {
  const style = { width: size, height: size }
  if (url) {
    return (
      <img
        src={url}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        // The link is chosen by the profile's owner, so do not tell that server which page we are on.
        referrerPolicy="no-referrer"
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
