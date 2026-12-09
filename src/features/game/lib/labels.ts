import type { Role } from '@/features/room/api'
import { ROLE_BY_ID } from '@/features/room/lib/roles'
import type { Phase } from '../game-store'
import { PHASE, ROLE } from '@/lib/constants'

export const PHASE_LABEL: Record<Phase, string> = {
  ROLE_PICK: 'Chọn thẻ',
  ROLE_REVEAL: 'Xem vai',
  NIGHT: 'Ban đêm',
  NIGHT_WITCH: 'Phù thủy',
  HUNTER_SHOT: 'Thợ săn',
  DAY_ANNOUNCE: 'Trời sáng',
  DAY_DISCUSSION: 'Thảo luận',
  DAY_VOTE: 'Bỏ phiếu',
  VOTE_RESULT: 'Kết quả',
  ENDED: 'Hết ván',
}

export const isNightPhase = (phase: Phase | null) =>
  phase === PHASE.NIGHT ||
  phase === PHASE.NIGHT_WITCH ||
  phase === PHASE.ROLE_PICK ||
  phase === PHASE.ROLE_REVEAL

/** Day phases where the room chat is open (GAME_RULES §4.1); ENDED is open to everyone. */
export const isChatPhase = (phase: Phase | null) =>
  phase === PHASE.DAY_ANNOUNCE ||
  phase === PHASE.DAY_DISCUSSION ||
  phase === PHASE.DAY_VOTE ||
  phase === PHASE.VOTE_RESULT ||
  phase === PHASE.ENDED

export const roleLabel = (role: Role | null | undefined) => (role ? ROLE_BY_ID[role].label : '')

export const isWolf = (role: Role | null | undefined) =>
  role === ROLE.WEREWOLF || role === ROLE.CURSED_WOLF

/** One-line instruction for NIGHT_ACTION_REQUIRED (design W6). */
export const NIGHT_PROMPT: Partial<Record<Role, string>> = {
  WEREWOLF: 'Chọn người để tấn công',
  CURSED_WOLF: 'Chọn người để tấn công',
  SEER: 'Chọn người để soi',
  BODYGUARD: 'Chọn người để bảo vệ',
  SILENCER: 'Chọn người để câm lặng ngày mai',
  HUNTER: 'Bạn đã chết. Chọn người để bắn',
}
