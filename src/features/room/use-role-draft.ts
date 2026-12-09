import { useMutation } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { updateSettings, type RoleCounts } from './api'
import { roomSizeFor } from './lib/roles'
import { useRoomStore } from './room-store'
import { NARRATOR_MODE } from '@/lib/constants'

/**
 * The host edits role counts locally; the whole object is saved 400ms after the last tap, so quick
 * taps never build on a stale server echo. The draft wins over incoming SETTINGS_UPDATED until saved.
 */
export function useRoleDraft(code: string) {
  const setRoom = useRoomStore((s) => s.setRoom)
  const [draftRoles, setDraftRoles] = useState<RoleCounts | null>(null)
  const changeRoles = useMutation({
    scope: { id: `roles-${code}` },
    mutationFn: (roleCounts: RoleCounts) => {
      // Design S1b: the card total is the game size, so the room fills up at exactly that many.
      const current = useRoomStore.getState().room
      const members = current?.players.filter((p) => !p.isSpectator).length ?? 0
      const humanNarrator = current?.settings.narrator.mode !== NARRATOR_MODE.AUTO
      return updateSettings(code, {
        roleCounts,
        maxPlayers: roomSizeFor(roleCounts, members, humanNarrator),
      })
    },
    onSuccess: (next, sent) => {
      setRoom(next)
      setDraftRoles((d) => (d === sent ? null : d))
    },
    onError: () => {
      setDraftRoles(null)
    },
  })
  const { mutate: saveRoles } = changeRoles
  useEffect(() => {
    if (!draftRoles) return
    const t = setTimeout(() => {
      saveRoles(draftRoles)
    }, 400)
    return () => {
      clearTimeout(t)
    }
  }, [draftRoles, saveRoles])
  return { draftRoles, setDraftRoles, changeRoles }
}
