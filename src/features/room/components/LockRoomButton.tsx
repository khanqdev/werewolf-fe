import { useMutation } from '@tanstack/react-query'
import { LockKeyhole, LockKeyholeOpen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { lockRoom } from '../api'

/** Host toggle: a locked room turns new people away, members can still come back. */
export function LockRoomButton({ code, locked }: { code: string; locked: boolean }) {
  // The room updates from ROOM_LOCKED, so no local state.
  const lock = useMutation({ mutationFn: (next: boolean) => lockRoom(code, next) })
  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="h-11"
        aria-pressed={locked}
        disabled={lock.isPending}
        title={locked ? 'Người mới không vào được' : 'Ai có link đều vào được'}
        onClick={() => {
          lock.mutate(!locked)
        }}
      >
        {locked ? <LockKeyhole aria-hidden /> : <LockKeyholeOpen aria-hidden />}
        <span className="hidden md:inline">{locked ? 'Đã khoá phòng' : 'Khoá phòng'}</span>
      </Button>
      {lock.isError && (
        <span role="alert" className="text-sm text-destructive">
          Không đổi được, thử lại nhé.
        </span>
      )}
    </>
  )
}
