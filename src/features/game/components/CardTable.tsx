import { Moon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import type { Player } from '@/features/room/api'
import { PlayerAvatar } from '@/features/room/components/PlayerAvatar'
import { ROLE_BY_ID } from '@/features/room/lib/roles'
import { useRoomStore } from '@/features/room/room-store'
import { cn } from '@/lib/utils'
import { useShallow } from 'zustand/react/shallow'
import { Countdown } from './Countdown'
import { RoleCard } from './RoleCard'
import { CARD_BACK } from '../lib/card-styles'
import { useGameStore } from '../game-store'

const CARD_W = 88 // px; >= 44 touch target
const CARD_H = Math.round((CARD_W * 7) / 5)

const PICK_ERRORS: Record<string, string> = {
  CARD_TAKEN: 'Thẻ này vừa có người chọn, chọn thẻ khác nhé.',
  ALREADY_PICKED: 'Bạn đã chọn thẻ rồi.',
}

/**
 * Design C3 CardTable (roleDealing PICK): a grid of face-down cards (same 1/2/3/4 columns as S1b);
 * each player takes one.
 * Taken cards show who took them, never the role. Spectators watch without touching.
 */
export function CardTable({
  players,
  spectator,
  pick,
}: {
  players: Player[]
  spectator: boolean
  pick: (index: number) => void
}) {
  const { cards, endsAt, myCard, autoPicked } = useGameStore(
    useShallow((s) => ({
      cards: s.cards,
      endsAt: s.endsAt,
      myCard: s.myCard,
      autoPicked: s.autoPicked,
    })),
  )
  const myRole = useGameStore((s) => s.me.role)
  const actionError = useRoomStore((s) => s.actionError)
  const [sealed, setSealed] = useState(false)
  const [back, setBack] = useState(false)
  const n = cards.length
  // ring radius so neighbouring cards keep a ~20% gap
  const radius = Math.max(120, Math.round((CARD_W / 2 / Math.tan(Math.PI / Math.max(n, 3))) * 1.2))
  const taken = cards.filter((p) => p !== null).length
  const byId = (id: string) => players.find((p) => p.id === id)
  const roleLabel = myRole ? ROLE_BY_ID[myRole].label : undefined
  const error = actionError && PICK_ERRORS[actionError.code]

  return (
    <section aria-labelledby="pick-title" className="flex flex-col gap-4">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="pick-title" className="font-display text-2xl font-bold">
          {spectator ? 'Mọi người đang chọn thẻ' : myCard === null ? 'Chọn 1 thẻ' : 'Vai của bạn'}
        </h2>
        <p className="text-sm text-muted-foreground">
          <Countdown endsAt={endsAt} /> · {taken}/{cards.length} đã chọn
        </p>
      </header>

      {myRole && myCard !== null && (
        <RoleCard
          role={myRole}
          side={sealed ? 'sealed' : back ? 'back' : 'front'}
          onTap={() => {
            if (sealed) setSealed(false)
            else setBack((b) => !b)
          }}
          className="mx-auto"
        />
      )}

      <div className="overflow-x-clip py-4 [perspective:1100px]" style={{ height: CARD_H + 32 }}>
        <ul
          aria-label="Bàn thẻ"
          className="relative mx-auto animate-ring-spin [transform-style:preserve-3d] focus-within:[animation-play-state:paused] hover:[animation-play-state:paused] active:[animation-play-state:paused]"
          style={
            {
              width: CARD_W,
              height: CARD_H,
              '--ring-r': `${String(radius)}px`,
            } as React.CSSProperties
          }
        >
          {cards.map((pickerId, i) => {
            const mine = i === myCard
            const picker = pickerId ? byId(pickerId) : undefined // '' = taken, picker unknown (after a sync)
            const open = mine && roleLabel && !sealed
            const locked = spectator || pickerId !== null || myCard !== null
            const label = mine
              ? `Thẻ số ${String(i + 1)}, thẻ của bạn${open ? `: ${roleLabel}` : ''}`
              : pickerId !== null
                ? `Thẻ số ${String(i + 1)}, ${picker?.displayName ?? 'một người'} đã chọn`
                : `Thẻ số ${String(i + 1)}, còn trống`
            return (
              <li
                key={i}
                className="absolute inset-0 [backface-visibility:hidden]"
                style={{
                  transform: `rotateY(${String((360 / n) * i)}deg) translateZ(${String(radius)}px)`,
                }}
              >
                <button
                  type="button"
                  aria-label={label}
                  aria-disabled={locked && !mine}
                  onClick={() => {
                    if (mine) {
                      setSealed((s) => !s)
                      setBack(false)
                    } else if (!locked) pick(i)
                  }}
                  className={cn(
                    CARD_BACK,
                    'flex size-full flex-col items-center justify-center gap-1 p-1 transition-opacity',
                    pickerId !== null && !mine && 'opacity-50',
                    mine && 'ring-2 ring-primary',
                    !locked && 'hover:border-[var(--rc-gold)]',
                  )}
                >
                  {open ? (
                    <span className="font-display text-sm font-bold sm:text-base">{roleLabel}</span>
                  ) : picker ? (
                    <>
                      <PlayerAvatar
                        name={picker.displayName}
                        url={picker.avatarUrl}
                        className="size-8"
                      />
                      <span className="max-w-full truncate text-xs text-[var(--rc-text)]">
                        {mine ? 'Bạn' : picker.displayName}
                      </span>
                    </>
                  ) : (
                    <Moon className="size-6" aria-hidden />
                  )}
                  <span
                    className="absolute top-1 left-1.5 text-[10px] text-[var(--rc-gold-dim)]"
                    aria-hidden
                  >
                    {i + 1}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>

      <div aria-live="polite" className="flex flex-col items-start gap-2 text-sm">
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        {spectator ? (
          <p className="text-muted-foreground">Bạn đang xem, không chọn thẻ.</p>
        ) : myCard === null ? (
          <p className="text-muted-foreground">Chạm vào một thẻ để nhận vai.</p>
        ) : roleLabel ? (
          <>
            <p>
              {autoPicked && 'Hệ thống đã chọn giúp bạn. '}
              {sealed ? 'Thẻ đã úp. Chạm thẻ của bạn để xem lại.' : `Bạn là ${roleLabel}.`}
            </p>
            {!sealed && (
              <Button
                type="button"
                variant="outline"
                className="h-11"
                onClick={() => {
                  setSealed(true)
                  setBack(false)
                }}
              >
                Tôi đã nhớ vai
              </Button>
            )}
          </>
        ) : (
          <p className="text-muted-foreground">Đang lật thẻ…</p>
        )}
      </div>
    </section>
  )
}
