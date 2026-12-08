import { Crosshair, DoorOpen, MicOff, Skull, Volume2 } from 'lucide-react'
import type { Role } from '@/features/room/api'
import { PlayerAvatar } from '@/features/room/components/PlayerAvatar'
import { ReactionBubble } from '@/features/room/components/Reactions'
import { CARD_GRID } from '@/features/room/components/RoleCountsEditor'
import { cn } from '@/lib/utils'
import type { GamePlayer } from '../game-store'
import { isWolf, roleLabel } from '../lib/labels'

/**
 * Design C1/C2 player tiles. Shows death (icon + "Đã loại", greyscale), the silenced badge, a role
 * badge when this viewer may know it, and a selection ring. Tiles are buttons only while selectable.
 */
export function PlayerGrid({
  players,
  avatars,
  meId,
  roleOf,
  silencedId,
  selectedId,
  selectable,
  onSelect,
  tags,
  speaking,
  picks,
  hideId,
  className,
}: {
  players: GamePlayer[]
  avatars: Map<string, string>
  meId: string | undefined
  roleOf: (id: string) => Role | null | undefined
  silencedId: string | null
  selectedId?: string | null
  selectable?: (id: string) => boolean
  onSelect?: (id: string) => void
  /** Extra short text per tile, e.g. "2 phiếu" or who a wolf targets. */
  tags?: Map<string, string>
  /** Voice: ids currently talking (ring + icon + text, not colour alone). */
  speaking?: ReadonlySet<string>
  /** Target id → who picked it, drawn as stacked avatars: wolves at night, voters by day. */
  picks?: { by: Map<string, string[]>; label: string; ring: string }
  /** A player left out of the grid (still named when they picked someone). */
  hideId?: string
  className?: string
}) {
  const names = new Map(players.map((p) => [p.id, p.displayName]))
  return (
    <ul aria-label="Người chơi" className={cn(CARD_GRID, className)}>
      {players
        .filter((p) => p.id !== hideId)
        .map((p) => {
          const role = roleOf(p.id)
          const canSelect = selectable?.(p.id) ?? false
          const selected = selectedId === p.id
          const silenced = silencedId === p.id
          const talking = speaking?.has(p.id) ?? false
          const pickers = picks?.by.get(p.id) ?? []
          const body = (
            <>
              {/* The name follows, so the photo stays out of the tile's accessible name. */}
              <span aria-hidden className="relative shrink-0">
                <PlayerAvatar
                  name={p.displayName}
                  url={avatars.get(p.id) ?? ''}
                  className={cn(
                    'size-12',
                    !p.alive && 'grayscale',
                    talking && 'ring-2 ring-speaking ring-offset-2 ring-offset-card',
                  )}
                />
                <ReactionBubble playerId={p.id} />
              </span>
              <div className="min-w-0 flex-1 self-start pr-6 text-left">
                <p className="truncate font-medium">
                  {p.displayName}
                  {p.id === meId && <span className="ml-1 text-xs text-moon">(Bạn)</span>}
                </p>
                <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                  {!p.alive && (
                    <span className="inline-flex items-center gap-1">
                      {p.left ? (
                        <>
                          <DoorOpen className="size-3" aria-hidden /> Đã rời phòng
                        </>
                      ) : (
                        <>
                          <Skull className="size-3" aria-hidden /> Đã loại
                        </>
                      )}
                    </span>
                  )}
                  {talking && (
                    <span className="inline-flex items-center gap-1 text-speaking">
                      <Volume2 className="size-3" aria-hidden /> Đang nói
                    </span>
                  )}
                  {silenced && (
                    <span className="inline-flex items-center gap-1 text-silenced">
                      <MicOff className="size-3" aria-hidden /> Câm
                    </span>
                  )}
                  {role && (
                    <span className={isWolf(role) ? 'text-destructive' : 'text-primary'}>
                      {roleLabel(role)}
                    </span>
                  )}
                  {tags?.get(p.id) && <span>{tags.get(p.id)}</span>}
                </p>
              </div>
              {selected && (
                <Crosshair
                  className="absolute top-2 right-2 size-5 text-primary"
                  aria-label="Đang chọn"
                />
              )}
              {pickers.length > 0 && (
                // Who picked this player, bottom-right (Kam's sketch); 20px avatars, each covering a quarter of the previous.
                <span className="absolute right-2 bottom-2 flex -space-x-[5px]">
                  <span className="sr-only">
                    {picks?.label}: {pickers.map((id) => names.get(id) ?? '?').join(', ')}
                  </span>
                  {pickers.map((id) => (
                    <span key={id} aria-hidden title={names.get(id)}>
                      <PlayerAvatar
                        name={names.get(id) ?? '?'}
                        url={avatars.get(id) ?? ''}
                        className={cn('size-5 ring-1', picks?.ring)}
                      />
                    </span>
                  ))}
                </span>
              )}
            </>
          )
          const tile = cn(
            'relative flex min-h-20 w-full items-center gap-3 rounded-card border bg-card p-3',
            selected ? 'border-primary ring-2 ring-primary' : 'border-border',
            silenced && 'border-dashed border-silenced bg-silenced-surface',
            !p.alive && 'opacity-60',
          )
          return (
            <li key={p.id}>
              {canSelect ? (
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onSelect?.(p.id)}
                  className={cn(tile, 'min-h-11 hover:border-primary')}
                >
                  {body}
                </button>
              ) : (
                <div className={tile}>{body}</div>
              )}
            </li>
          )
        })}
    </ul>
  )
}
