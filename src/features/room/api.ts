import { api } from '@/lib/api'
import type { NarratorMode, Role, RoleDealing, RoomStatus } from '@/lib/constants'

// Types mirror werewolf-be docs/api/REST.md.
export type Narrator = {
  mode: NarratorMode
  playerId: string | null
}

export type { Role }

/** Cards per role; a missing role means 0. Always sent as a whole object. */
export type RoleCounts = Partial<Record<Role, number>>

/** PICK (default): players flip face-down cards; AUTO: the server deals. */
export type { RoleDealing }

export type RoomSettings = {
  maxPlayers: number
  nightSeconds: number
  discussionSeconds: number
  voteSeconds: number
  revealRoleOnDeath: boolean
  roleCounts: RoleCounts
  roleDealing: RoleDealing
  narrator: Narrator
}

export type Player = {
  id: string
  displayName: string
  avatarUrl: string
  isHost: boolean
  /** Joined while a game was running: watches only, not counted in playerCount. */
  isSpectator: boolean
  connected: boolean
  /** Practice player the server plays (GAME_RULES §4.3); always connected, never narrates. */
  isBot: boolean
}

/** Public view of a room (GET /rooms/{code} for non-members). */
export type RoomSummary = {
  code: string
  name: string
  hostId: string
  status: RoomStatus
  playerCount: number
  maxPlayers: number
  hasPassword: boolean
  /** Host locked the room: nobody new may join (members can still come back). */
  locked: boolean
  inviteUrl: string
}

export type RoomDetail = RoomSummary & {
  players: Player[]
  settings: RoomSettings
}

export const MIN_PLAYERS = 8
export const MAX_PLAYERS = 20

export const createRoom = (body: {
  name: string
  password?: string
  settings?: Partial<RoomSettings>
}) => api<RoomDetail>('/rooms', { method: 'POST', body })

/** Members rejoin without a password; others need it when the room has one (403 WRONG_PASSWORD). */
export const joinRoom = (code: string, password?: string) =>
  api<RoomDetail>(`/rooms/${code}/join`, { method: 'POST', body: password ? { password } : {} })

export const getRoomSummary = (code: string) => api<RoomSummary>(`/rooms/${code}`)

/** Room the user is currently in, or undefined (204) — used to bring them back after a reload. */
export const getMyRoom = () => api<RoomDetail | undefined>('/me/room')

/** Host only, LOBBY only. `narrator` must be sent as a whole object. */
export const updateSettings = (code: string, settings: Partial<RoomSettings>) =>
  api<RoomDetail>(`/rooms/${code}/settings`, { method: 'PATCH', body: settings })

export const leaveRoom = (code: string) =>
  api<undefined>(`/rooms/${code}/leave`, { method: 'POST' })

export const startGame = (code: string) =>
  api<undefined>(`/rooms/${code}/start`, { method: 'POST' })

/** LiveKit tokens (REST.md "RTC"), audio only; `wolfRoom` is null unless a living wolf or the human narrator. */
export type RtcToken = {
  url: string
  identity: string
  /** Whether the server lets this member publish audio right now (it also updates it on phase changes). */
  canPublish: boolean
  room: { roomName: string; token: string }
  wolfRoom: { roomName: string; token: string } | null
}

export const getRtcToken = (code: string) =>
  api<RtcToken>(`/rooms/${code}/rtc-token`, { method: 'POST' })

/** Host only, in the lobby: removes the member, who cannot join this room again (403 KICKED). */
export const kickMember = (code: string, userId: string) =>
  api<undefined>(`/rooms/${code}/kick`, { method: 'POST', body: { userId } })

/** Host only, in the lobby: adds a practice bot (remove it with kickMember). 409 ROOM_FULL when full. */
export const addBot = (code: string) => api<RoomDetail>(`/rooms/${code}/bots`, { method: 'POST' })

/** Host only, any time: a locked room turns new people away (403 ROOM_LOCKED). */
export const lockRoom = (code: string, locked: boolean) =>
  api<undefined>(`/rooms/${code}/lock`, { method: 'POST', body: { locked } })

/** Host only, mid-game: null hands the game to the system, otherwise to a spectator. */
export const changeNarrator = (code: string, playerId: string | null) =>
  api<undefined>(`/rooms/${code}/narrator`, { method: 'POST', body: { playerId } })

/** Emoji anyone may drop on their own avatar (WEBSOCKET.md /react); the server accepts only these. */
export const REACTIONS = ['👍', '😂', '😮', '😡', '😢', '🤔', '👏', '🐺'] as const

/** Host only, in the lobby: the server mutes that member's mic on LiveKit (they may turn it back on). */
export const muteMember = (code: string, playerId: string) =>
  api<undefined>(`/rooms/${code}/mute`, { method: 'POST', body: { playerId } })
