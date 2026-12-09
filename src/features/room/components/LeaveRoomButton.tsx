import { DoorOpen } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'

/** Red "Rời phòng" button that asks first, in a 480×320 dialog (smaller screens: fits the width). */
export function LeaveRoomButton({
  onLeave,
  pending = false,
  inGame = false,
}: {
  onLeave: () => void
  pending?: boolean
  inGame?: boolean
}) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="outline"
            className="h-11 border-wolf/50 bg-transparent text-wolf hover:bg-wolf-surface hover:text-wolf"
          />
        }
      >
        <DoorOpen aria-hidden /> <span className="hidden md:inline">Rời phòng</span>
      </DialogTrigger>
      <DialogContent className="flex flex-col gap-4 rounded-card sm:h-80 sm:max-w-120">
        <DialogHeader className="flex-1 justify-center gap-3">
          <DoorOpen className="mx-auto size-10 text-wolf sm:mx-0" aria-hidden />
          <DialogTitle className="font-display text-2xl">Rời phòng?</DialogTitle>
          <DialogDescription>
            {inGame
              ? 'Ván vẫn tiếp tục khi bạn rời. Bạn bị tính như đã chết, vai của bạn vẫn được giữ kín, và bạn không quay lại ván này được.'
              : 'Bạn sẽ ra khỏi phòng và về trang chủ. Bạn có thể vào lại bằng mã phòng.'}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button type="button" variant="ghost" className="h-11" />}>
            Ở lại
          </DialogClose>
          <Button
            type="button"
            variant="destructive"
            className="h-11"
            disabled={pending}
            onClick={onLeave}
          >
            Rời phòng
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
