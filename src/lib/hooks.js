import { useEffect, useState } from 'react'

/** CSS media query holatini kuzatish, masalan: useMediaQuery('(min-width: 1280px)') */
export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => window.matchMedia?.(query).matches ?? false)
  useEffect(() => {
    const mq = window.matchMedia?.(query)
    if (!mq) return
    const onChange = () => setMatches(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [query])
  return matches
}

/** Sichqoncha bilan ishlaydigan qurilma (hover mavjud) */
export const canHover = () => window.matchMedia?.('(hover: hover)').matches ?? true
