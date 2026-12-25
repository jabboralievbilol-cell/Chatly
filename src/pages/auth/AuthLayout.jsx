import { MessageCircle, Moon, Palette, Phone, Sun, UsersRound } from 'lucide-react'
import { LogoMark } from '../../components/ui/Logo'
import { useSettings } from '../../store/settings'

const FEATURES = [
  { icon: MessageCircle, text: 'Tezkor xabarlar, emoji va reaksiyalar' },
  { icon: UsersRound, text: 'Guruh chatlari va kontaktlar' },
  { icon: Phone, text: 'Audio va video qo‘ng‘iroqlar' },
  { icon: Palette, text: 'Dark / Light mavzu va ranglar' },
]

function ChatPreview() {
  return (
    <div className="relative w-full max-w-sm animate-float rounded-[28px] border border-white/25 bg-white/15 p-4 shadow-2xl backdrop-blur-xl">
      <div className="mb-3 flex items-center gap-3 border-b border-white/15 pb-3">
        <img src={`${import.meta.env.BASE_URL}people/w01.jpg`} alt="" className="size-10 rounded-full object-cover" />
        <div>
          <p className="text-sm font-bold">Madina Yusupova</p>
          <p className="text-xs text-white/70">yozmoqda...</p>
        </div>
      </div>
      <div className="space-y-2 text-sm">
        <p className="w-fit max-w-[80%] rounded-2xl rounded-bl-md bg-white/90 px-3 py-2 text-slate-800">Salom! Yangi dizaynni ko‘rdingizmi?</p>
        <p className="ml-auto w-fit max-w-[80%] rounded-2xl rounded-br-md bg-slate-900/80 px-3 py-2 text-white">Ha, juda zo‘r chiqibdi!</p>
        <p className="w-fit rounded-2xl rounded-bl-md bg-white/90 px-3 py-2 text-slate-800">Rahmat!</p>
      </div>
    </div>
  )
}

export default function AuthLayout({ children }) {
  const { resolvedTheme, toggleTheme } = useSettings()
  return (
    <div className="flex h-dvh overflow-hidden bg-app">
      <div className="relative hidden w-[46%] max-w-[640px] shrink-0 flex-col overflow-hidden bg-linear-to-br from-accent via-[#5b8def] to-[#7c6cf6] p-10 text-white lg:flex xl:p-12">
        <div className="absolute -top-24 -left-24 size-80 rounded-full bg-white/15 blur-3xl" />
        <div className="absolute -right-20 bottom-10 size-96 rounded-full bg-fuchsia-400/25 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <div className="rounded-2xl bg-white/20 p-1 ring-1 ring-white/30 backdrop-blur">
            <LogoMark size={44} />
          </div>
          <span className="text-2xl font-extrabold tracking-tight">Chatly</span>
        </div>

        <div className="relative my-auto flex justify-center py-10">
          <ChatPreview />
        </div>

        <div className="relative">
          <h1 className="text-4xl leading-tight font-extrabold tracking-tight xl:text-[44px]">
            Do‘stlaringiz bilan
            <br />
            tez va chiroyli muloqot
          </h1>
          <p className="mt-4 max-w-md text-[17px] text-white/85">Chatly — zamonaviy messenger. Xabarlar, guruhlar va qo‘ng‘iroqlar bir joyda.</p>
          <ul className="mt-6 grid grid-cols-2 gap-3">
            {FEATURES.map((f) => (
              <li key={f.text} className="flex items-center gap-2.5 text-sm font-medium text-white/90">
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-white/20">
                  <f.icon className="size-4" />
                </span>
                {f.text}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="relative flex min-w-0 flex-1 flex-col overflow-y-auto">
        <button
          type="button"
          onClick={toggleTheme}
          className="absolute top-4 right-4 z-10 grid size-11 place-items-center rounded-full border border-line bg-panel text-muted shadow-sm transition-colors hover:text-fg"
          aria-label="Mavzuni almashtirish"
          title={resolvedTheme === 'dark' ? 'Yorug‘ rejim' : 'Qorong‘i rejim'}
        >
          {resolvedTheme === 'dark' ? <Sun className="size-5" /> : <Moon className="size-5" />}
        </button>
        <div className="flex flex-1 items-center justify-center px-5 py-16 sm:px-8">
          <div className="w-full max-w-[420px] animate-slide-up">{children}</div>
        </div>
      </div>
    </div>
  )
}
