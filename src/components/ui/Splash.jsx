import { RotateCw, TriangleAlert } from 'lucide-react'
import { Button } from './Button'
import { LogoMark } from './Logo'

/** Sessiya tiklanayotganda ko‘rsatiladigan ekran */
export function Splash() {
  return (
    <div className="grid h-dvh place-items-center bg-app" role="status" aria-label="Yuklanmoqda">
      <div className="flex animate-fade-in flex-col items-center gap-4">
        <LogoMark size={64} className="animate-pulse" />
        <span className="text-lg font-extrabold tracking-tight">Chatly</span>
      </div>
    </div>
  )
}

/** Chatlarni yuklab bo‘lmaganda: baza hali tayyor emas (schema) yoki aloqa yo‘q */
export function ServerProblem({ schema, message, onRetry, onLogout }) {
  return (
    <div className="grid h-dvh place-items-center overflow-y-auto bg-app p-5">
      <div className="w-full max-w-lg animate-scale-in rounded-3xl border border-line bg-panel p-6 sm:p-8">
        <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-amber-500/15 text-amber-500">
          <TriangleAlert className="size-6" />
        </span>
        <h1 className="text-xl font-extrabold tracking-tight">{schema ? 'Baza hali sozlanmagan' : 'Chatlar yuklanmadi'}</h1>
        {schema ? (
          <>
            <p className="mt-2 text-sm leading-relaxed text-muted">Chatlar saqlanadigan jadvallar Supabase’da hali yo‘q. Buni bir marta qilish kerak:</p>
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed">
              <li>Supabase Dashboard’da loyihangizni oching</li>
              <li>SQL Editor → New query</li>
              <li>
                Loyihadagi <code className="rounded bg-surface px-1.5 py-0.5 font-mono">supabase/schema.sql</code> faylini to‘liq nusxalab joylashtiring
              </li>
              <li>Run tugmasini bosing, so‘ng shu yerga qaytib «Qayta tekshirish»ni bosing</li>
            </ol>
          </>
        ) : (
          <p className="mt-2 text-sm leading-relaxed text-muted">{message}</p>
        )}
        <div className="mt-6 flex flex-wrap gap-2.5">
          <Button icon={RotateCw} onClick={onRetry}>
            {schema ? 'Qayta tekshirish' : 'Qayta urinish'}
          </Button>
          <Button variant="secondary" onClick={onLogout}>
            Hisobdan chiqish
          </Button>
        </div>
      </div>
    </div>
  )
}

/** .env.local topilmasa — dasturchi uchun yo‘riqnoma */
export function SetupRequired() {
  return (
    <div className="grid h-dvh place-items-center bg-app p-5">
      <div className="w-full max-w-lg animate-scale-in rounded-3xl border border-line bg-panel p-6 sm:p-8">
        <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-amber-500/15 text-amber-500">
          <TriangleAlert className="size-6" />
        </span>
        <h1 className="text-xl font-extrabold tracking-tight">Supabase sozlanmagan</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Loyiha papkasida <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-fg">.env.local</code> fayli yarating (namuna:{' '}
          <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-fg">.env.example</code>) va dev serverni qayta ishga tushiring:
        </p>
        <pre className="mt-4 overflow-x-auto rounded-2xl bg-surface p-4 font-mono text-xs leading-relaxed text-fg">
          {'VITE_SUPABASE_URL=https://<ref>.supabase.co\nVITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...'}
        </pre>
      </div>
    </div>
  )
}
