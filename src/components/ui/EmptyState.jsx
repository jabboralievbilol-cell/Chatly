import { cn } from '../../lib/utils'

export function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div className={cn('flex animate-fade-in flex-col items-center justify-center px-6 py-10 text-center', className)}>
      <div className="relative mb-5">
        <div className="absolute inset-0 rounded-[28px] bg-accent/30 blur-2xl" />
        <div className="relative grid size-20 place-items-center rounded-[28px] bg-linear-to-br from-accent to-[#7c6cf6] text-white shadow-xl shadow-accent/30">
          <Icon className="size-9" />
        </div>
      </div>
      <h3 className="text-lg font-bold tracking-tight">{title}</h3>
      {description && <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-muted">{description}</p>}
      {action && <div className="mt-6 flex flex-wrap justify-center gap-2.5">{action}</div>}
    </div>
  )
}
