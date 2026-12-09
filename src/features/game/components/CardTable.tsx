import { Moon } from 'lucide-react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import type { Player } from '@/features/room/api'
import { PlayerAvatar } from '@/features/room/components/PlayerAvatar'
import { ROLE_BY_ID } from '@/features/room/lib/roles'
import { useRoomStore } from '@/features/room/room-store'
import { useMediaQuery } from '@/lib/use-media-query'
import { cn } from '@/lib/utils'
import { useShallow } from 'zustand/react/shallow'
import { Countdown } from './Countdown'
import { RoleCard } from './RoleCard'
import { CARD_BACK } from '../lib/card-styles'
import { useGameStore } from '../game-store'

const AUTO_DEG_PER_FRAME = 0.12 // ~7°/s: slow idle spin
const RESUME_AFTER_MS = 2500 // idle time after a touch/drag before the ring spins again

/**
 * Hook for the 3D ring (design demo_vong_tron_3d): angle lives in a CSS var on the ring element
 * (no re-render per frame), only the front card's index is React state. Auto-spins slowly, pauses on
 * hover/touch/drag/focus, supports drag/swipe, wheel, arrow keys and snapping to the nearest card.
 */
function useRing(n: number) {
  const ringRef = useRef<HTMLUListElement>(null)
  const angle = useRef(0)
  const dragging = useRef(false)
  const hovering = useRef(false)
  const lastTouch = useRef(0)
  const moved = useRef(false)
  const [front, setFront] = useState(0)
  const [snapping, setSnapping] = useState(false)
  const step = 360 / n

  const set = (deg: number) => {
    angle.current = deg
    ringRef.current?.style.setProperty('--ring-angle', `${deg.toFixed(2)}deg`)
    const idx = ((Math.round(-deg / step) % n) + n) % n
    setFront((f) => (f === idx ? f : idx))
  }
  const snapTo = (deg: number) => {
    setSnapping(true)
    set(Math.round(deg / step) * step)
  }
  const go = (dir: 1 | -1) => {
    lastTouch.current = performance.now()
    snapTo(Math.round(angle.current / step) * step + dir * step)
  }

  useEffect(() => {
    if (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return
    let raf = 0
    const tick = () => {
      const idle = performance.now() - lastTouch.current > RESUME_AFTER_MS
      if (!dragging.current && !hovering.current && idle) {
        setSnapping(false)
        set(angle.current - AUTO_DEG_PER_FRAME)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- set() only reads refs and n
  }, [n])

  const scene = {
    onPointerEnter: (e: React.PointerEvent) => {
      if (e.pointerType === 'mouse') hovering.current = true
    },
    onPointerLeave: (e: React.PointerEvent) => {
      if (e.pointerType === 'mouse') hovering.current = false
    },
    onFocus: () => {
      hovering.current = true
    },
    onBlur: () => {
      hovering.current = false
    },
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      dragging.current = true
      moved.current = false
      lastTouch.current = performance.now()
      setSnapping(false)
      const startX = e.clientX
      const startAngle = angle.current
      const move = (ev: PointerEvent) => {
        const dx = ev.clientX - startX
        if (Math.abs(dx) > 4) moved.current = true
        set(startAngle + dx * 0.3)
      }
      const up = () => {
        dragging.current = false
        lastTouch.current = performance.now()
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', up)
        window.removeEventListener('pointercancel', up)
        if (moved.current) snapTo(angle.current)
      }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up)
      window.addEventListener('pointercancel', up)
    },
    onWheel: (e: React.WheelEvent) => {
      lastTouch.current = performance.now()
      setSnapping(false)
      set(angle.current - (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * 0.22)
    },
  }
  const swallowClick = () => {
    const was = moved.current
    moved.current = false
    return was
  }
  return { ringRef, front, snapping, scene, go, swallowClick }
}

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
  const wide = useMediaQuery('(min-width: 640px)')
  const cardW = wide ? 210 : 165
  // regular-polygon radius R = (w/2)/tan(π/n) + 35px gap, as in the design demo
  const radius = Math.round(cardW / 2 / Math.tan(Math.PI / Math.max(n, 3))) + 35
  const { ringRef, front, snapping, scene, go, swallowClick } = useRing(Math.max(n, 1))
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

      <div
        {...scene}
        onClickCapture={(e) => {
          if (swallowClick()) e.stopPropagation()
        }}
        className="flex h-[300px] cursor-grab touch-pan-y items-center justify-center overflow-hidden select-none [perspective:1100px] sm:h-[380px]"
      >
        <ul
          ref={ringRef}
          aria-label="Bàn thẻ"
          className={cn(
            'relative aspect-[5/7] w-[165px] [transform-style:preserve-3d] sm:w-[210px]',
            '[transform:translateZ(calc(var(--ring-r)*-1))_rotateY(var(--ring-angle,0deg))]',
            snapping && 'transition-transform duration-500 ease-out',
          )}
          style={{ '--ring-r': `${String(radius)}px` } as React.CSSProperties}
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
                className="absolute inset-0"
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
                    'flex size-full flex-col items-center justify-center gap-1 p-1 transition-[opacity,filter]',
                    front === i ? 'border-[var(--rc-gold)]' : 'brightness-75',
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
                </button>
              </li>
            )
          })}
        </ul>
      </div>

      <div className="flex items-center justify-center gap-4">
        <Button
          type="button"
          variant="outline"
          className="h-11 w-11"
          aria-label="Thẻ trước"
          onClick={() => {
            go(1)
          }}
        >
          <ChevronLeft aria-hidden />
        </Button>
        <span className="min-w-20 text-center text-sm text-muted-foreground">
          Thẻ {front + 1} / {n}
        </span>
        <Button
          type="button"
          variant="outline"
          className="h-11 w-11"
          aria-label="Thẻ sau"
          onClick={() => {
            go(-1)
          }}
        >
          <ChevronRight aria-hidden />
        </Button>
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
