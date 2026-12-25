import { createContext, useCallback, useContext, useState } from 'react'
import { CircleHelp, TriangleAlert } from 'lucide-react'
import { Modal } from './Modal'
import { Button } from './Button'
import { cn } from '../../lib/utils'

const ConfirmContext = createContext(null)

/**
 * const confirm = useConfirm()
 * if (await confirm({ title, message, confirmText, danger: true })) { ... }
 */
export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null)

  const confirm = useCallback((opts) => new Promise((resolve) => setState({ ...opts, resolve })), [])

  const close = (result) => {
    state?.resolve(result)
    setState(null)
  }

  const Icon = state?.icon ?? (state?.danger ? TriangleAlert : CircleHelp)

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        open={!!state}
        onClose={() => close(false)}
        size="sm"
        hideClose
        footer={
          <>
            <Button variant="secondary" block onClick={() => close(false)}>
              {state?.cancelText ?? 'Bekor qilish'}
            </Button>
            <Button variant={state?.danger ? 'danger' : 'primary'} block onClick={() => close(true)} autoFocus>
              {state?.confirmText ?? 'Tasdiqlash'}
            </Button>
          </>
        }
      >
        <div className="pt-4 text-center sm:pt-6">
          <div
            className={cn(
              'mx-auto mb-4 grid size-14 place-items-center rounded-2xl',
              state?.danger ? 'bg-danger/10 text-danger' : 'bg-accent/12 text-link',
            )}
          >
            <Icon className="size-7" />
          </div>
          <h3 className="text-lg font-bold tracking-tight">{state?.title}</h3>
          {state?.message && <p className="mt-2 text-sm leading-relaxed text-muted">{state.message}</p>}
        </div>
      </Modal>
    </ConfirmContext.Provider>
  )
}

export const useConfirm = () => useContext(ConfirmContext)
