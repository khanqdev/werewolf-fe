import { create } from 'zustand'
import { roleLabel } from '@/features/game/lib/labels'
import type { Player, Role, RoomDetail, RoomSettings } from './api'
import { EVENT, ROOM_STATUS } from '@/lib/constants'

/** Public room events from `/topic/rooms/{code}` that the lobby cares about (WEBSOCKET.md). */
export type RoomEvent =
  | { type: 'PLAYER_JOINED'; payload: { player: Player } }
  | {
      type: 'PLAYER_LEFT'
      payload: { playerId: string; newHostId: string | null; kicked?: boolean }
    }
  | { type: 'ROOM_LOCKED'; payload: { locked: boolean } }
  | { type: 'NARRATOR_CHANGED'; payload: { playerId: string | null; previousId: string | null } }
  | { type: 'PLAYER_CONNECTION'; payload: { playerId: string; connected: boolean } }
  | { type: 'SETTINGS_UPDATED'; payload: { settings: RoomSettings } }
  | { type: 'GAME_STARTED'; payload: unknown }

export type ChatMessage = { id: string; fromId: string; text: string }
export type NarratorMessage = { id: string; text: string; key: string; params: unknown }
/** Latest emoji someone dropped; `n` changes on every drop so the bubble replays. */
export type Reaction = { emoji: string; n: number }

const CHAT_LIMIT = 100
const NARRATION_LIMIT = 300

/** The server's text when it sends one; otherwise a Vietnamese line built from the key. */
export function narratorText(m: Omit<NarratorMessage, 'text'> & { text?: string }): string {
  if (m.text) return m.text
  const role = roleLabel(
    (m.params as { role?: Role } | null)?.role ??
      (/^[A-Z_]+(?=_PROMPT$)/.exec(m.key)?.[0] as Role | undefined),
  )
  if (m.key === 'NIGHT_WAKE') return `${role} thức dậy`
  if (m.key === 'NIGHT_SLEEP') return `${role} nhắm mắt`
  if (m.key === 'SILENCED') return 'Bạn bị câm lặng hôm nay'
  if (m.key.endsWith('_PROMPT')) return `${role}, hãy hành động`
  return m.key
}

function withPlayers(room: RoomDetail, players: Player[], hostId = room.hostId): RoomDetail {
  return {
    ...room,
    hostId,
    players: players.map((p) => ({ ...p, isHost: p.id === hostId })),
    playerCount: players.filter((p) => !p.isSpectator).length,
  }
}

/** Pure reducer: returns the room after one server event. Unknown events leave it unchanged. */
export function applyRoomEvent(room: RoomDetail, event: { type: string; payload: unknown }) {
  const e = event as RoomEvent
  switch (e.type) {
    case EVENT.PLAYER_JOINED: {
      const others = room.players.filter((p) => p.id !== e.payload.player.id)
      return withPlayers(room, [...others, e.payload.player])
    }
    case EVENT.PLAYER_LEFT:
      return withPlayers(
        room,
        room.players.filter((p) => p.id !== e.payload.playerId),
        e.payload.newHostId ?? room.hostId,
      )
    case EVENT.PLAYER_CONNECTION:
      return {
        ...room,
        players: room.players.map((p) =>
          p.id === e.payload.playerId ? { ...p, connected: e.payload.connected } : p,
        ),
      }
    case EVENT.SETTINGS_UPDATED:
      return {
        ...room,
        settings: e.payload.settings,
        maxPlayers: e.payload.settings.maxPlayers,
      }
    case EVENT.GAME_STARTED:
      return { ...room, status: ROOM_STATUS.IN_GAME }
    case EVENT.ROOM_LOCKED:
      return { ...room, locked: e.payload.locked }
    case EVENT.NARRATOR_CHANGED: {
      // The new narrator stops spectating; a person who narrated before starts.
      const { playerId, previousId } = e.payload
      return withPlayers(
        room,
        room.players.map((p) =>
          p.id === playerId
            ? { ...p, isSpectator: false }
            : p.id === previousId
              ? { ...p, isSpectator: true }
              : p,
        ),
      )
    }
    default:
      return room
  }
}

type RoomState = {
  room: RoomDetail | null
  /** Lobby/day chat since this page opened (the server keeps no history). */
  chat: ChatMessage[]
  /** Every NARRATOR_MESSAGE line (public and private) of the game, newest last. */
  narration: NarratorMessage[]
  /** Latest error from /user/queue/errors, e.g. CHAT_NOT_ALLOWED. */
  actionError: { code: string; at: number } | null
  /** Latest emoji per player (REACTION). */
  reactions: Record<string, Reaction>
  /** The host removed me from this room (PLAYER_LEFT kicked). */
  kicked: boolean
  /** STOMP connection: null before the first connect, false while reconnecting. */
  online: boolean | null
  setRoom: (room: RoomDetail | null) => void
  setKicked: () => void
  setOnline: (online: boolean) => void
  applyEvent: (event: { type: string; payload: unknown }) => void
  setActionError: (code: string | null) => void
}

export const useRoomStore = create<RoomState>()((set) => ({
  room: null,
  chat: [],
  narration: [],
  actionError: null,
  reactions: {},
  kicked: false,
  online: null,
  setRoom: (room) => {
    // Keep chat/narration across reloads of the same room; drop them when leaving or switching.
    set((s) =>
      room?.code === s.room?.code
        ? { room }
        : {
            room,
            chat: [],
            narration: [],
            actionError: null,
            reactions: {},
            kicked: false,
            online: null,
          },
    )
  },
  setKicked: () => {
    set({ kicked: true })
  },
  setOnline: (online) => {
    set({ online })
  },
  applyEvent: (event) => {
    set((s) => {
      if (event.type === EVENT.CHAT_MESSAGE)
        return { chat: [...s.chat, event.payload as ChatMessage].slice(-CHAT_LIMIT) }
      // A new game starts with an empty narrator box and no lobby lines from the narrator.
      if (event.type === EVENT.GAME_STARTED) {
        const narratorId = (event.payload as { narrator?: { playerId: string | null } } | null)
          ?.narrator?.playerId
        return {
          narration: [],
          chat: s.chat.filter((m) => m.fromId !== narratorId),
          room: s.room && applyRoomEvent(s.room, event),
        }
      }
      if (event.type === EVENT.REACTION) {
        const { fromId, emoji } = event.payload as { fromId: string; emoji: string }
        const n = (s.reactions[fromId]?.n ?? 0) + 1
        return { reactions: { ...s.reactions, [fromId]: { emoji, n } } }
      }
      if (event.type === EVENT.NARRATOR_MESSAGE)
        return {
          narration: [
            ...s.narration,
            (() => {
              const m = event.payload as NarratorMessage
              return { ...m, text: narratorText(m) }
            })(),
          ].slice(-NARRATION_LIMIT),
        }
      return { room: s.room && applyRoomEvent(s.room, event) }
    })
  },
  setActionError: (code) => {
    set({ actionError: code ? { code, at: Date.now() } : null })
  },
}))
