import { useId } from 'react'
import { cn } from '../../lib/utils'
import { useSettings } from '../../store/settings'

/**
 * Chatly Premium nishoni. Premium barcha foydalanuvchilarda bepul yoqilgan,
 * shuning uchun alohida tekshiruv yo‘q. Sozlamalar → Premium’da nishonni yashirish mumkin.
 */
export function PremiumMark({ size = 16, className }) {
  const id = useId()
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={cn('inline-block shrink-0', className)} role="img" aria-label="Premium">
      <title>Chatly Premium</title>
      <defs>
        <linearGradient id={id} x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4cc3e6" />
          <stop offset="1" stopColor="#9a7bff" />
        </linearGradient>
      </defs>
      <path fill={`url(#${id})`} d="M12 1.5c.9 5.6 4 8.7 10.5 10.5C16 13.800 12.900 16.900 12 22.500 11.100 16.900 8 13.800 1.500 12 8 10.200 11.100 7.100 12 1.500Z" />
    </svg>
  )
}

export default function PremiumBadge(props) {
  const { settings } = useSettings()
  return settings.premiumBadge ? <PremiumMark {...props} /> : null
}
