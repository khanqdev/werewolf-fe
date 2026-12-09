import type { Narrator, Player } from '../api'
import { NARRATOR_MODE } from '@/lib/constants'

export function narratorLabel(narrator: Narrator, players: Player[]) {
  if (narrator.mode === NARRATOR_MODE.AUTO) return 'Tự động (hệ thống)'
  if (narrator.mode === NARRATOR_MODE.RANDOM) return 'Bốc thăm khi bắt đầu'
  return players.find((p) => p.id === narrator.playerId)?.displayName ?? 'Người chơi'
}
