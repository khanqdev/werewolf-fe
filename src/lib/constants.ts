/** Values the server and the UI compare against. `as const` objects, not enums; types come from them. */
export type ValueOf<T> = T[keyof T]

/** Builds `{ A: 'A', B: 'B' }` so the key and the wire value cannot drift apart. */
const keys = <const T extends readonly string[]>(list: T) =>
  Object.fromEntries(list.map((k) => [k, k])) as { [K in T[number]]: K }

export const ROLE = keys([
  'WEREWOLF',
  'CURSED_WOLF',
  'SEER',
  'BODYGUARD',
  'WITCH',
  'HUNTER',
  'SILENCER',
  'MINION',
  'VILLAGER',
])
export type Role = ValueOf<typeof ROLE>

export const TEAM = keys(['WOLF', 'VILLAGE'])
export type Team = ValueOf<typeof TEAM>

export const PHASE = keys([
  'ROLE_PICK',
  'ROLE_REVEAL',
  'NIGHT',
  'NIGHT_WITCH',
  'HUNTER_SHOT',
  'DAY_ANNOUNCE',
  'DAY_DISCUSSION',
  'DAY_VOTE',
  'VOTE_RESULT',
  'ENDED',
])
export type Phase = ValueOf<typeof PHASE>

export const WINNER = keys(['VILLAGERS', 'WEREWOLVES'])
export type Winner = ValueOf<typeof WINNER>

export const NARRATOR_MODE = keys(['AUTO', 'RANDOM', 'PLAYER'])
export type NarratorMode = ValueOf<typeof NARRATOR_MODE>

export const ROLE_DEALING = keys(['AUTO', 'PICK'])
export type RoleDealing = ValueOf<typeof ROLE_DEALING>

export const ROOM_STATUS = keys(['LOBBY', 'IN_GAME'])
export type RoomStatus = ValueOf<typeof ROOM_STATUS>

/** `channel` of a chat message sent to the room topic. */
export const CHAT_CHANNEL = keys(['ROOM', 'SPECTATOR'])
export type ChatChannel = ValueOf<typeof CHAT_CHANNEL>

export const DEATH_CAUSE = keys(['LEFT', 'SHOT'])

/** Server → client event types (docs/api/WEBSOCKET.md). */
export const EVENT = keys([
  'ROOM_SNAPSHOT',
  'RETURNED_TO_LOBBY',
  'PLAYER_JOINED',
  'PLAYER_LEFT',
  'PLAYER_CONNECTION',
  'SETTINGS_UPDATED',
  'ROOM_LOCKED',
  'REACTION',
  'CHAT_MESSAGE',
  'GAME_STARTED',
  'PHASE_CHANGED',
  'ROLE_PICK_STARTED',
  'CARD_PICKED',
  'ROLE_ASSIGNED',
  'NIGHT_RESULT',
  'PLAYER_DIED',
  'VOTE_PROGRESS',
  'VOTE_RESULT',
  'GAME_ENDED',
  'NIGHT_ACTION_REQUIRED',
  'ACTION_ACK',
  'WOLF_TARGETS',
  'VOTE_TARGETS',
  'WOLF_CHAT',
  'SPECTATOR_CHAT',
  'SEER_RESULT',
  'NARRATOR_VIEW',
  'SPECTATOR_VIEW',
  'NARRATOR_CHANGED',
  'NARRATOR_MESSAGE',
  'SILENCED',
])

/** Client → server action types sent to `/app/rooms/{code}/actions`. */
export const ACTION = keys([
  'SKIP_DISCUSSION',
  'ADVANCE_PHASE',
  'CURSE',
  'VOTE',
  'PICK_CARD',
  'WOLF_CHAT',
  'WITCH_ACTION',
  'NIGHT_TARGET',
  'HUNTER_SHOT',
])

/** ProblemDetail `code` values the UI reacts to. */
export const ERROR_CODE = keys(['RATE_LIMITED', 'WRONG_PASSWORD', 'INVALID_GOOGLE_TOKEN'])

export const VOICE_STATUS = keys([
  'connecting',
  'connected',
  'reconnecting',
  'disconnected',
  'unavailable',
])
export type VoiceStatus = ValueOf<typeof VOICE_STATUS>

export const MIC_ERROR = { denied: 'denied', noDevice: 'no-device' } as const
export type MicError = ValueOf<typeof MIC_ERROR> | null

export const VOICE_CHANNEL = keys(['main', 'wolves'])
export type VoiceChannel = ValueOf<typeof VOICE_CHANNEL>
