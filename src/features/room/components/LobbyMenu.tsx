import { EllipsisVertical } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { DialogDescription } from '@/components/ui/dialog'

/**
 * The "⋯" menu of the compact lobby header: everything that is not the room name or code.
 * Children are the existing buttons (copy link, rules, lock, leave), so their behaviour is unchanged.
 */
export function LobbyMenu({
  timers,
  children,
}: {
  /** Summary line of the phase timers. */
  timers: string
  /** Host only: opens the timers dialog. */
  children: ReactNode
}) {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-11"
            aria-label="Thêm tuỳ chọn"
          />
        }
      >
        <EllipsisVertical aria-hidden />
      </DialogTrigger>
      <DialogContent className="rounded-card">
        <DialogTitle className="font-display text-xl">Tuỳ chọn phòng</DialogTitle>
        <DialogDescription>{timers}</DialogDescription>
        <div className="flex flex-col items-stretch gap-2 *:justify-start">{children}</div>
      </DialogContent>
    </Dialog>
  )
}
