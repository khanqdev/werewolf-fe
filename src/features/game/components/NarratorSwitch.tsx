import { useMutation } from '@tanstack/react-query'
import { useId } from 'react'
import { Combobox } from '@/components/ui/combobox'
import { changeNarrator, type Player } from '@/features/room/api'

/**
 * Host only, mid-game: hand narrating to the system or to a spectator (people with a role cannot,
 * GAME_RULES §1.1). The game updates from NARRATOR_CHANGED.
 */
export function NarratorSwitch({
  code,
  narratorId,
  candidates,
}: {
  code: string
  narratorId: string | null
  /** Spectators, plus the current human narrator so the select shows them. */
  candidates: Player[]
}) {
  const id = useId()
  const change = useMutation({ mutationFn: (next: string | null) => changeNarrator(code, next) })
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        Quản trò
      </label>
      <Combobox
        id={id}
        className="w-auto min-w-40"
        options={[
          { value: '', label: 'Hệ thống' },
          ...candidates.map((p) => ({ value: p.id, label: p.displayName })),
        ]}
        value={narratorId ?? ''}
        disabled={change.isPending}
        onValueChange={(v) => {
          change.mutate(v || null)
        }}
        searchLabel="Tìm quản trò"
        searchPlaceholder="Tìm người chơi…"
        emptyText="Không thấy ai."
      />
      {change.isError && (
        <span role="alert" className="text-sm text-destructive">
          Không đổi được quản trò, thử lại nhé.
        </span>
      )}
    </div>
  )
}
