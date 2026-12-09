import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { ApiError } from '@/lib/api'
import { joinRoom, type RoomDetail } from './api'
import { readRoomPassword, saveRoomPassword } from './lib/room-password'
import { useRoomStore } from './room-store'
import { useRoomEvents } from './use-room-events'
import { ERROR_CODE } from '@/lib/constants'

/**
 * Joins (or rejoins) the room and keeps it live over STOMP; shared by the lobby and game screens.
 * POST join is idempotent (REST.md), so it doubles as "load room" on refresh/reconnect.
 * Members rejoin without a password; others send the one remembered for this session, if any.
 */
export function useJoinedRoom(code: string) {
  const queryClient = useQueryClient()
  const setRoom = useRoomStore((s) => s.setRoom)
  const join = useQuery({
    queryKey: ['room', code],
    queryFn: async () => {
      const password = readRoomPassword(code)
      try {
        const detail = await joinRoom(code, password)
        setRoom(detail)
        return detail
      } catch (error) {
        if (password && error instanceof ApiError && error.code === ERROR_CODE.WRONG_PASSWORD)
          saveRoomPassword(code, null)
        throw error
      }
    },
    staleTime: Infinity,
    retry: false,
  })
  /** For the password dialog: store a room joined outside this query. */
  const joined = useCallback(
    (detail: RoomDetail) => {
      setRoom(detail)
      queryClient.setQueryData(['room', code], detail)
    },
    [code, queryClient, setRoom],
  )
  const senders = useRoomEvents(code, join.isSuccess)
  return { join, joined, ...senders }
}
