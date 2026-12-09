import { isWolf } from '@/features/game/lib/labels'
import type { GameState, Phase } from '@/features/game/game-store'
import { PHASE, VOICE_CHANNEL, type VoiceChannel } from '@/lib/constants'

export type Channel = VoiceChannel
const { main, wolves } = VOICE_CHANNEL

export type VoiceRules = {
  /** The channel this viewer may publish to, or null when the mic must stay off. */
  speakIn: Channel | null
  hear: Channel[]
  /** Why the mic is locked (shown as text, never colour alone). */
  reason: string | null
}

/**
 * GAME_RULES §5. The server enforces this through LiveKit; the client mirrors it so the UI never
 * offers a mic that the server will refuse (and as a stop-gap until the server updates permissions).
 */
export function voiceRules(phase: Phase | null, me: GameState['me']): VoiceRules {
  const night = phase === PHASE.NIGHT || phase === PHASE.NIGHT_WITCH
  if (me.isNarrator) return { speakIn: main, hear: night ? [main, wolves] : [main], reason: null }
  const open =
    phase === null ||
    phase === PHASE.ENDED ||
    phase === PHASE.ROLE_PICK ||
    phase === PHASE.ROLE_REVEAL
  if (open && !me.isSpectator) return { speakIn: main, hear: [main], reason: null }
  if (phase === PHASE.ENDED) return { speakIn: main, hear: [main], reason: null }
  if (me.isSpectator || !me.alive)
    return {
      speakIn: null,
      hear: night ? [] : [main],
      reason: me.isSpectator ? 'Khán giả chỉ nghe' : 'Người đã loại chỉ nghe',
    }
  if (night)
    return isWolf(me.role)
      ? { speakIn: wolves, hear: [wolves], reason: null }
      : { speakIn: null, hear: [], reason: 'Ban đêm, làng đang ngủ' }
  if (me.silenced) return { speakIn: null, hear: [main], reason: 'Bạn đang bị câm lặng' }
  return { speakIn: main, hear: [main], reason: null }
}
