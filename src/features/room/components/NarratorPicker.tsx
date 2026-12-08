import { Combobox } from '@/components/ui/combobox'
import { Label } from '@/components/ui/label'
import type { Narrator, Player } from '../api'

/** Option value: 'AUTO', 'RANDOM' or a player id (mode PLAYER). */
const toValue = (n: Narrator) => (n.mode === 'PLAYER' ? (n.playerId ?? '') : n.mode)
const toNarrator = (value: string): Narrator =>
  value === 'AUTO' || value === 'RANDOM'
    ? { mode: value, playerId: null }
    : { mode: 'PLAYER', playerId: value }

export function NarratorPicker({
  players,
  value,
  disabled,
  compact = false,
  onChange,
}: {
  players: Player[]
  value: Narrator
  disabled?: boolean
  /** Short labels, for the one-row bottom bar on small screens. */
  compact?: boolean
  onChange: (value: Narrator) => void
}) {
  const options = [
    { value: 'AUTO', label: compact ? 'Tự động' : 'Tự động (hệ thống dẫn bằng chữ)' },
    { value: 'RANDOM', label: compact ? 'Bốc thăm' : 'Bốc thăm ngẫu nhiên' },
    ...players.map((p) => ({ value: p.id, label: p.displayName })),
  ]

  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor="narrator">{compact ? 'Người dẫn' : 'Quản trò'}</Label>
      <Combobox
        id="narrator"
        options={options}
        value={toValue(value)}
        disabled={disabled}
        onValueChange={(v) => {
          onChange(toNarrator(v))
        }}
        searchLabel="Tìm người dẫn"
        searchPlaceholder="Tìm người chơi…"
        emptyText="Không thấy ai."
      />
    </div>
  )
}
