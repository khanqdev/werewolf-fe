import { Client } from '@stomp/stompjs'
import { useCallback, useEffect, useRef } from 'react'
import { useAuthStore } from '@/features/auth/auth-store'
import { fromSnapshot, GAME_EVENTS, useGameStore } from '@/features/game/game-store'
import { getAccessToken } from '@/lib/api'
import { env } from '@/lib/env'
import type { RoomDetail } from './api'
import { useRoomStore } from './room-store'
import { CHAT_CHANNEL, EVENT, type ChatChannel } from '@/lib/constants'

const WS_URL = `${env.apiUrl.replace(/^http/, 'ws')}/ws`

/** Envelope from WEBSOCKET.md; only public (/topic) events carry `seq`. */
export type ServerEvent = { type: string; seq?: number | null; payload: unknown }

/** Feeds one server event into the room and game stores. */
export function dispatchServerEvent(event: ServerEvent) {
  const meId = useAuthStore.getState().user?.id
  const room = useRoomStore.getState()
  const game = useGameStore.getState()
  if (event.type === EVENT.ROOM_SNAPSHOT) {
    const snap = event.payload as { room: RoomDetail; game: Parameters<typeof fromSnapshot>[0] }
    room.setRoom(snap.room)
    game.load(fromSnapshot(snap.game, meId))
    return
  }
  if (event.type === EVENT.RETURNED_TO_LOBBY) {
    room.setRoom((event.payload as { room: RoomDetail }).room)
    game.reset()
    return
  }
  if (GAME_EVENTS.has(event.type)) game.apply(event, meId)
  if (event.type === EVENT.PLAYER_LEFT) {
    const { playerId, kicked } = event.payload as { playerId: string; kicked?: boolean }
    if (kicked && playerId === meId) room.setKicked()
  }
  room.applyEvent(event) // GAME_STARTED also flips the room to IN_GAME
}

/**
 * Subscribes to the room topic and the user's private queues, then asks for a ROOM_SNAPSHOT so
 * nothing sent before the subscription (or while disconnected) is missed. A gap in public `seq`
 * asks again. Only members may subscribe, so pass `enabled` once the REST join has succeeded.
 * Returns senders for chat and game actions; each returns false when the socket is not connected.
 */
export function useRoomEvents(code: string, enabled: boolean) {
  const clientRef = useRef<Client | null>(null)

  useEffect(() => {
    if (!enabled) return
    let lastSeq = -1 // unknown until the first snapshot
    const client = new Client({
      brokerURL: WS_URL,
      heartbeatIncoming: 10_000,
      heartbeatOutgoing: 10_000,
      // The server holds a seat for 60s after the socket drops (GAME_RULES §4); retry well inside that.
      reconnectDelay: 2_000,
      onWebSocketClose: () => {
        useRoomStore.getState().setOnline(false)
      },
      beforeConnect: async (c) => {
        const token = await getAccessToken()
        c.connectHeaders = token ? { Authorization: `Bearer ${token}` } : {}
      },
      onConnect: () => {
        useRoomStore.getState().setOnline(true)
        const sync = () => {
          client.publish({ destination: `/app/rooms/${code}/sync`, body: '{}' })
        }
        const onEvent = (message: { body: string }) => {
          const event = JSON.parse(message.body) as ServerEvent
          if (event.type === EVENT.ROOM_SNAPSHOT)
            lastSeq = (event.payload as { publicSeq: number }).publicSeq
          else if (typeof event.seq === 'number') {
            if (lastSeq >= 0 && event.seq > lastSeq + 1) sync()
            lastSeq = Math.max(lastSeq, event.seq)
          }
          dispatchServerEvent(event)
        }
        client.subscribe(`/topic/rooms/${code}`, onEvent)
        client.subscribe('/user/queue/events', onEvent)
        client.subscribe('/user/queue/errors', (message) => {
          const { code: errorCode } = JSON.parse(message.body) as { code: string }
          useRoomStore.getState().setActionError(errorCode)
        })
        sync()
      },
    })
    client.activate()
    clientRef.current = client
    return () => {
      clientRef.current = null
      void client.deactivate()
    }
  }, [code, enabled])

  const publish = useCallback(
    (path: 'chat' | 'actions' | 'react', body: unknown) => {
      const client = clientRef.current
      if (!client?.connected) return false
      client.publish({ destination: `/app/rooms/${code}/${path}`, body: JSON.stringify(body) })
      return true
    },
    [code],
  )
  const sendChat = useCallback(
    (text: string, channel: ChatChannel = CHAT_CHANNEL.ROOM) => publish('chat', { text, channel }),
    [publish],
  )
  const sendAction = useCallback(
    (action: { type: string } & Record<string, unknown>) => publish('actions', action),
    [publish],
  )
  const sendReaction = useCallback((emoji: string) => publish('react', { emoji }), [publish])
  return { sendChat, sendAction, sendReaction }
}
