import { create } from 'zustand'
import type { Role } from '@/features/room/api'
import {
  DEATH_CAUSE,
  EVENT,
  NARRATOR_MODE,
  PHASE,
  ROLE,
  type NarratorMode,
  type Phase,
  type ValueOf,
  type Winner,
} from '@/lib/constants'

// Types mirror werewolf-be docs/api/WEBSOCKET.md (sprint 3).
export type { Phase }

export type GamePlayer = {
  id: string
  displayName: string
  seat: number
  alive: boolean
  revealedRole?: Role | null
  /** Left mid-game (PLAYER_DIED cause LEFT): counts as dead, role still hidden. */
  left?: boolean
}

export type ChatLine = { id: string; fromId: string; text: string }

/** NARRATOR_VIEW / SPECTATOR_VIEW: everything, for a person narrating or a spectator. */
export type FullView = {
  roles: { playerId: string; role: Role; alive: boolean }[]
  nightChoices: { playerId: string; role: Role; targetId: string | null }[]
  silencedId: string | null
  bittenId: string | null
  curseIntent: boolean
}

export type ActionRequired = {
  role: Role
  candidates: string[]
  endsAt: string
  constraints?: {
    cannotProtect?: string | null
    cannotSilence?: string | null
    bittenId?: string | null
    /** CURSED_WOLF step only: the one-time curse is still unused. */
    curseAvailable?: boolean
    potions?: { heal: boolean; poison: boolean }
  }
}

export type VoteResult = {
  day: number
  tally: { targetId: string; votes: number; voterIds: string[] }[]
  blank: number
  eliminated: { playerId: string; role?: Role | null } | null
}

type Me = {
  role: Role | null
  alive: boolean
  isNarrator: boolean
  isSpectator: boolean
  silenced: boolean
  teammates: string[]
  seerHistory: { targetId: string; isWerewolf: boolean }[]
}

export type GameState = {
  /** null: no game running (lobby). */
  phase: Phase | null
  day: number
  endsAt: string | null
  players: GamePlayer[]
  narrator: { mode: Extract<NarratorMode, 'AUTO' | 'PLAYER'>; playerId: string | null }
  me: Me
  /** ROLE_PICK: picker id per face-down card, '' when taken by someone unknown (after a sync), null when free. */
  cards: (string | null)[]
  myCard: number | null
  autoPicked: boolean
  /** My current night target / vote, as the server acknowledged it. */
  choice: string | null
  curse: boolean
  action: ActionRequired | null
  wolfTargets: { wolfId: string; targetId: string | null }[]
  /** DAY_VOTE: everyone's current ballot, public to the whole room (VOTE_TARGETS). */
  voteTargets: { voterId: string; targetId: string | null }[]
  wolfChat: ChatLine[]
  spectatorChat: ChatLine[]
  view: FullView | null
  /** Night step: which role the server is waking now (null outside the night). */
  step: Role | null
  votes: { votedCount: number; aliveCount: number } | null
  voteResult: VoteResult | null
  ended: { winner: Winner; roles: FullView['roles'] } | null
}

const noMe: Me = {
  role: null,
  alive: false,
  isNarrator: false,
  isSpectator: false,
  silenced: false,
  teammates: [],
  seerHistory: [],
}

export const initialGame: GameState = {
  phase: null,
  day: 0,
  endsAt: null,
  players: [],
  narrator: { mode: NARRATOR_MODE.AUTO, playerId: null },
  me: noMe,
  cards: [],
  myCard: null,
  autoPicked: false,
  choice: null,
  curse: false,
  action: null,
  wolfTargets: [],
  voteTargets: [],
  wolfChat: [],
  spectatorChat: [],
  view: null,
  step: null,
  votes: null,
  voteResult: null,
  ended: null,
}

const CHAT_LIMIT = 100
const append = (list: ChatLine[], line: ChatLine) => [...list, line].slice(-CHAT_LIMIT)

// Roles stay hidden on death even if the server sends one; GAME_ENDED reveals everybody's.
function kill(s: GameState, deaths: { playerId: string }[], meId?: string, left = false) {
  const dead = new Set(deaths.map((d) => d.playerId))
  return {
    players: s.players.map((p) =>
      dead.has(p.id) ? { ...p, alive: false, ...(left && { left: true }) } : p,
    ),
    me: meId && dead.has(meId) ? { ...s.me, alive: false } : s.me,
  }
}

type Snapshot = {
  gameId: string
  phase: Phase
  day: number
  endsAt: string | null
  step?: Role | null
  players: GamePlayer[]
  narrator: GameState['narrator']
  me: Partial<Me> & {
    currentChoice?: string | null
    cards?: { index: number; taken: boolean; mine: boolean }[]
  }
  votes?: GameState['votes']
  voteTargets?: GameState['voteTargets']
}

/** The `game` part of ROOM_SNAPSHOT, which carries everything this user may know. */
export function fromSnapshot(game: Snapshot | null, meId?: string): GameState {
  if (!game) return initialGame
  const { cards, currentChoice, ...me } = game.me
  return {
    ...initialGame,
    phase: game.phase,
    day: game.day,
    endsAt: game.endsAt,
    // Roles of the dead stay hidden until the game ends.
    players:
      game.phase === PHASE.ENDED
        ? game.players
        : game.players.map((p) => ({ ...p, revealedRole: null })),
    narrator: game.narrator,
    me: { ...noMe, ...me, teammates: me.teammates ?? [], seerHistory: me.seerHistory ?? [] },
    cards: (cards ?? []).map((c) => (c.mine ? (meId ?? '') : c.taken ? '' : null)),
    myCard: cards?.find((c) => c.mine)?.index ?? null,
    choice: currentChoice ?? null,
    step: game.step ?? null,
    votes: game.votes ?? null,
    voteTargets: game.voteTargets ?? [],
  }
}

/** Pure reducer for one game event; `meId` tells which events are about me. */
export function applyGameEvent(
  s: GameState,
  event: { type: string; payload: unknown },
  meId: string | undefined,
): GameState {
  switch (event.type) {
    case EVENT.GAME_STARTED: {
      const { players, narrator } = event.payload as {
        players: Omit<GamePlayer, 'alive'>[]
        narrator: GameState['narrator']
      }
      const playing = players.some((x) => x.id === meId)
      return {
        ...initialGame,
        players: players.map((x) => ({ ...x, alive: true })),
        narrator,
        me: {
          ...noMe,
          alive: playing,
          isNarrator: narrator.playerId === meId,
          isSpectator: !playing && narrator.playerId !== meId,
        },
      }
    }
    case EVENT.PHASE_CHANGED: {
      const { phase, day, endsAt, step } = event.payload as {
        phase: Phase
        day: number
        endsAt: string
        step?: Role | null
      }
      // PHASE_CHANGED repeats for every night step: only a fresh night resets the night state.
      const night =
        (phase === PHASE.NIGHT || phase === PHASE.NIGHT_WITCH) &&
        s.phase !== PHASE.NIGHT &&
        s.phase !== PHASE.NIGHT_WITCH
      return {
        ...s,
        phase,
        day,
        endsAt,
        step: step ?? null,
        action: null,
        choice: null,
        curse: night ? false : s.curse,
        // Wolves' picks are visible only during the WEREWOLF step; any other step clears them.
        wolfTargets: night || step !== ROLE.WEREWOLF ? [] : s.wolfTargets,
        // The silence lasts one day; a new night lifts it.
        me: night ? { ...s.me, silenced: false } : s.me,
        votes: phase === PHASE.DAY_VOTE ? null : s.votes,
        voteTargets: phase === PHASE.DAY_VOTE || night ? [] : s.voteTargets,
        voteResult: night ? null : s.voteResult,
      }
    }
    case EVENT.ROLE_PICK_STARTED: {
      const { cardCount, endsAt } = event.payload as { cardCount: number; endsAt: string }
      return {
        ...s,
        phase: PHASE.ROLE_PICK,
        endsAt,
        cards: Array<string | null>(cardCount).fill(null),
        myCard: null,
      }
    }
    case EVENT.CARD_PICKED: {
      const { index, playerId, auto } = event.payload as {
        index: number
        playerId: string
        auto: boolean
      }
      const mine = playerId === meId
      return {
        ...s,
        cards: s.cards.map((x, i) => (i === index ? playerId : x)),
        myCard: mine ? index : s.myCard,
        autoPicked: mine ? auto : s.autoPicked,
      }
    }
    case EVENT.ROLE_ASSIGNED: {
      const { role, teammates } = event.payload as { role: Role; teammates?: string[] }
      return { ...s, me: { ...s.me, role, teammates: teammates ?? s.me.teammates } }
    }
    case EVENT.NIGHT_RESULT: {
      const { deaths } = event.payload as { deaths: { playerId: string; role?: Role | null }[] }
      return { ...s, ...kill(s, deaths, meId) }
    }
    // Private line from the narrator: the only way I learn that I am silenced.
    case EVENT.SILENCED:
      return { ...s, me: { ...s.me, silenced: true } }
    case EVENT.NARRATOR_MESSAGE:
      return (event.payload as { key?: string }).key === 'SILENCED'
        ? { ...s, me: { ...s.me, silenced: true } }
        : s
    case EVENT.PLAYER_DIED: {
      const died = event.payload as { playerId: string; cause?: ValueOf<typeof DEATH_CAUSE> }
      return { ...s, ...kill(s, [died], meId, died.cause === DEATH_CAUSE.LEFT) }
    }
    case EVENT.VOTE_PROGRESS:
      return { ...s, votes: event.payload as GameState['votes'] }
    case EVENT.VOTE_RESULT: {
      const result = event.payload as VoteResult
      return {
        ...s,
        voteResult: result,
        ...(result.eliminated ? kill(s, [result.eliminated], meId) : {}),
      }
    }
    case EVENT.GAME_ENDED: {
      const ended = event.payload as GameState['ended'] & {}
      const roles = new Map(ended.roles.map((r) => [r.playerId, r]))
      return {
        ...s,
        ended,
        players: s.players.map((x) => ({
          ...x,
          revealedRole: roles.get(x.id)?.role ?? x.revealedRole,
          alive: roles.get(x.id)?.alive ?? x.alive,
        })),
      }
    }
    case EVENT.NIGHT_ACTION_REQUIRED:
      return { ...s, action: event.payload as ActionRequired }
    case EVENT.ACTION_ACK: {
      const { actionType, targetId } = event.payload as {
        actionType: string
        targetId: string | null
      }
      return actionType === 'CURSE' ? s : { ...s, choice: targetId }
    }
    case EVENT.WOLF_TARGETS:
      return { ...s, wolfTargets: (event.payload as { choices: GameState['wolfTargets'] }).choices }
    case EVENT.VOTE_TARGETS:
      return { ...s, voteTargets: (event.payload as { votes: GameState['voteTargets'] }).votes }
    case EVENT.WOLF_CHAT:
      return { ...s, wolfChat: append(s.wolfChat, event.payload as ChatLine) }
    case EVENT.SPECTATOR_CHAT:
      return { ...s, spectatorChat: append(s.spectatorChat, event.payload as ChatLine) }
    case EVENT.SEER_RESULT:
      return {
        ...s,
        me: {
          ...s.me,
          seerHistory: [
            ...s.me.seerHistory,
            event.payload as { targetId: string; isWerewolf: boolean },
          ],
        },
      }
    case EVENT.NARRATOR_VIEW:
    case EVENT.SPECTATOR_VIEW:
      return { ...s, view: event.payload as FullView }
    case EVENT.NARRATOR_CHANGED: {
      // Host handed the game to the system or a spectator; a person who narrated now spectates.
      const { playerId, previousId } = event.payload as {
        playerId: string | null
        previousId: string | null
      }
      const me =
        meId === playerId
          ? { ...s.me, isNarrator: true, isSpectator: false }
          : meId === previousId
            ? { ...s.me, isNarrator: false, isSpectator: true }
            : s.me
      return {
        ...s,
        narrator: { mode: playerId ? NARRATOR_MODE.PLAYER : NARRATOR_MODE.AUTO, playerId },
        me,
      }
    }
    default:
      return s
  }
}

export const GAME_EVENTS: ReadonlySet<string> = new Set<string>([
  EVENT.GAME_STARTED,
  EVENT.PHASE_CHANGED,
  EVENT.ROLE_PICK_STARTED,
  EVENT.CARD_PICKED,
  EVENT.ROLE_ASSIGNED,
  EVENT.NIGHT_RESULT,
  EVENT.PLAYER_DIED,
  EVENT.VOTE_PROGRESS,
  EVENT.VOTE_RESULT,
  EVENT.GAME_ENDED,
  EVENT.NIGHT_ACTION_REQUIRED,
  EVENT.ACTION_ACK,
  EVENT.WOLF_TARGETS,
  EVENT.VOTE_TARGETS,
  EVENT.WOLF_CHAT,
  EVENT.SPECTATOR_CHAT,
  EVENT.SEER_RESULT,
  EVENT.NARRATOR_VIEW,
  EVENT.SPECTATOR_VIEW,
  EVENT.NARRATOR_CHANGED,
  EVENT.SILENCED,
  EVENT.NARRATOR_MESSAGE,
])

type GameStore = GameState & {
  apply: (event: { type: string; payload: unknown }, meId: string | undefined) => void
  load: (state: GameState) => void
  setCurse: (curse: boolean) => void
  /** Local pick not yet sent (the witch's poison target). */
  setChoice: (choice: string | null) => void
  reset: () => void
}

export const useGameStore = create<GameStore>()((set) => ({
  ...initialGame,
  apply: (event, meId) => {
    set((s) => applyGameEvent(s, event, meId))
  },
  load: (state) => {
    set(state)
  },
  setCurse: (curse) => {
    set({ curse })
  },
  setChoice: (choice) => {
    set({ choice })
  },
  reset: () => {
    set(initialGame)
  },
}))
