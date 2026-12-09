import { useMutation, useQuery } from '@tanstack/react-query'
import { AlertTriangle, Lock } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ApiError } from '@/lib/api'
import { getRoomSummary, joinRoom, type RoomDetail } from '../api'
import { saveRoomPassword } from '../lib/room-password'
import { PasswordInput } from './PasswordInput'
import { ERROR_CODE } from '@/lib/constants'

const LOCK_SECONDS = 30 // BE: 5 wrong tries in 30s lock the user out for 30s

/** Design S5: asks for the room password, then joins. */
export function PasswordDialog({
  code,
  initiallyLocked,
  onJoined,
  onCancel,
}: {
  code: string
  initiallyLocked: boolean
  onJoined: (room: RoomDetail) => void
  onCancel: () => void
}) {
  const summary = useQuery({
    queryKey: ['room-summary', code],
    queryFn: () => getRoomSummary(code),
  })
  const [password, setPassword] = useState('')
  const [lockedUntil, setLockedUntil] = useState(() =>
    initiallyLocked ? Date.now() + LOCK_SECONDS * 1000 : 0,
  )
  const [now, setNow] = useState(() => Date.now())
  const secondsLeft = Math.max(0, Math.ceil((lockedUntil - now) / 1000))

  useEffect(() => {
    if (!lockedUntil) return
    const t = setInterval(() => {
      setNow(Date.now())
    }, 1000)
    return () => {
      clearInterval(t)
    }
  }, [lockedUntil])

  const join = useMutation({
    mutationFn: () => joinRoom(code, password),
    onSuccess: (room) => {
      saveRoomPassword(code, password)
      onJoined(room)
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === ERROR_CODE.RATE_LIMITED) {
        setNow(Date.now())
        setLockedUntil(Date.now() + LOCK_SECONDS * 1000)
      }
    },
  })

  const wrong = join.error instanceof ApiError && join.error.code === ERROR_CODE.WRONG_PASSWORD
  const otherError = join.isError && !wrong && !secondsLeft
  const message = secondsLeft
    ? `Thử lại sau ${String(secondsLeft)} giây`
    : wrong
      ? 'Mật khẩu chưa đúng'
      : otherError
        ? 'Chưa vào được phòng, thử lại nhé.'
        : null

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onCancel()
      }}
    >
      <DialogContent className="gap-4 rounded-card sm:max-w-sm">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (password && !secondsLeft && !join.isPending) join.mutate()
          }}
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display text-2xl">
              <Lock className="size-5 shrink-0" aria-hidden />
              {summary.data?.name ?? `Phòng ${code}`}
            </DialogTitle>
            <DialogDescription>Phòng này cần mật khẩu</DialogDescription>
          </DialogHeader>
          <PasswordInput
            aria-label="Mật khẩu phòng"
            autoFocus
            value={password}
            disabled={secondsLeft > 0}
            aria-invalid={wrong && !secondsLeft}
            aria-describedby={message ? 'room-password-error' : undefined}
            onChange={(e) => {
              setPassword(e.target.value)
            }}
          />
          {message && (
            <p
              id="room-password-error"
              role="alert"
              className="flex items-center gap-1 text-sm text-destructive"
            >
              <AlertTriangle className="size-4" aria-hidden /> {message}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" className="h-11" onClick={onCancel}>
              Huỷ
            </Button>
            <Button
              type="submit"
              className="h-11"
              disabled={!password || secondsLeft > 0 || join.isPending}
            >
              Vào phòng
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
