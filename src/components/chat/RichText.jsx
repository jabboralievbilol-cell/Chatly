import { Fragment } from 'react'
import { URL_RE, cn, fold, normalize } from '../../lib/utils'

/** Matndagi qidiruv so‘zini sariq fon bilan ajratib ko‘rsatadi */
export function Highlight({ text = '', query = '' }) {
  const q = normalize(query)
  if (!q || !text) return text
  const hay = fold(text)
  if (hay.length !== text.length) return text
  const parts = []
  let i = 0
  let idx = hay.indexOf(q, i)
  while (idx !== -1) {
    if (idx > i) parts.push(text.slice(i, idx))
    parts.push(
      <mark key={idx} className="rounded-[4px] bg-amber-300/90 px-0.5 text-slate-900">
        {text.slice(idx, idx + q.length)}
      </mark>,
    )
    i = idx + q.length
    idx = hay.indexOf(q, i)
  }
  parts.push(text.slice(i))
  return parts
}

/** Havolalarni bosiladigan qiladi va qidiruv so‘zini ajratadi */
export function RichText({ text = '', query = '', linkClassName }) {
  const segments = text.split(URL_RE)
  return segments.map((seg, i) =>
    i % 2 === 1 ? (
      <a
        key={i}
        href={seg}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        className={cn('break-all underline underline-offset-2', linkClassName)}
      >
        {seg}
      </a>
    ) : (
      <Fragment key={i}>
        <Highlight text={seg} query={query} />
      </Fragment>
    ),
  )
}
