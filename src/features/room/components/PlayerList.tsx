import { Bot, Crown, Mic, MicOff, UserX, Volume2, WifiOff } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import type { Player } from '../api'
import { cn } from '@/lib/utils'
import { PlayerAvatar } from './PlayerAvatar'
import { ReactionBubble } from './Reactions'

/**
 * `seats` adds dashed "Chỗ trống" placeholders on desktop so the panel shows who is still missing.
 * `voice` marks who talks and whose mic is on; `onMute` (host only) mutes another member's mic.
 * `onKick` (host only) removes a member after a second tap to confirm.
 */
export function PlayerList({
  players,
  meId,
  seats = 0,
  voice,
  onMute,
  onKick,
}: {
  players: Player[]
  meId: string | undefined
  seats?: number
  voice?: { speaking: ReadonlySet<string>; micsOn: ReadonlySet<string> }
  onMute?: (id: string) => void
  onKick?: (id: string) => void
}) {
  const [confirmKick, setConfirmKick] = useState<string | null>(null)
  return (
    <ul className="grid grid-cols-2 gap-2 overflow-x-auto pb-1 sm:overflow-visible lg:grid-cols-1">
      {players.map((p) => {
        const talking = voice?.speaking.has(p.id) ?? false
        const micOn = voice?.micsOn.has(p.id) ?? false
        return (
          <li
            key={p.id}
            className={cn(
              'flex min-w-44 shrink-0 items-center gap-3 rounded-card border border-border bg-card p-3 sm:min-w-0',
              talking && 'ring-2 ring-speaking',
            )}
          >
            <span className="relative shrink-0">
              <PlayerAvatar
                name={p.displayName}
                url={p.avatarUrl}
                className={p.connected ? undefined : 'opacity-50'}
              />
              <ReactionBubble playerId={p.id} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{p.displayName}</p>
              <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                {p.id === meId && <span>Bạn</span>}
                {p.isBot && (
                  <span className="inline-flex items-center gap-1">
                    <Bot className="size-3" aria-hidden /> Bot
                  </span>
                )}
                {p.isHost && (
                  <span className="inline-flex items-center gap-1">
                    <Crown className="size-3" aria-hidden /> Chủ phòng
                  </span>
                )}
                {talking ? (
                  <span className="inline-flex items-center gap-1 text-speaking">
                    <Volume2 className="size-3" aria-hidden /> Đang nói
                  </span>
                ) : (
                  micOn && (
                    <span className="inline-flex items-center gap-1">
                      <Mic className="size-3" aria-hidden /> Mic bật
                    </span>
                  )
                )}
                {!p.connected && (
                  <span className="inline-flex items-center gap-1">
                    <WifiOff className="size-3" aria-hidden /> Mất kết nối
                  </span>
                )}
              </p>
            </div>
            {onMute && micOn && p.id !== meId && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-11 shrink-0"
                aria-label={`Tắt mic của ${p.displayName}`}
                onClick={() => {
                  onMute(p.id)
                }}
              >
                <MicOff aria-hidden />
              </Button>
            )}
            {onKick &&
              p.id !== meId &&
              (confirmKick === p.id ? (
                <Button
                  type="button"
                  variant="destructive"
                  className="h-11 shrink-0"
                  // Focus moves here so Tab/click elsewhere cancels the kick.
                  autoFocus
                  onBlur={() => {
                    setConfirmKick(null)
                  }}
                  onClick={() => {
                    setConfirmKick(null)
                    onKick(p.id)
                  }}
                >
                  Mời ra
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-11 shrink-0"
                  aria-label={`Mời ${p.displayName} ra khỏi phòng`}
                  onClick={() => {
                    setConfirmKick(p.id)
                  }}
                >
                  <UserX aria-hidden />
                </Button>
              ))}
          </li>
        )
      })}
      {Array.from({ length: Math.max(0, seats - players.length) }, (_, i) => (
        <li
          key={`free-${String(i)}`}
          aria-hidden
          className="hidden items-center gap-3 rounded-card border border-dashed border-border p-3 text-sm text-muted-foreground lg:flex"
        >
          <span className="size-12 rounded-full border border-dashed border-border" /> Chỗ trống
        </li>
      ))}
    </ul>
  )
}
