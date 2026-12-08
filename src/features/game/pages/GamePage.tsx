import { Eye, MicOff, Moon, Skull, Sun, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/features/auth/auth-store'
import { leaveRoom } from '@/features/room/api'
import { ChatPanel } from '@/features/room/components/ChatPanel'
import { ConnectionBanner } from '@/features/room/components/ConnectionBanner'
import { LockRoomButton } from '@/features/room/components/LockRoomButton'
import { ReactionBar, ReactionBubble } from '@/features/room/components/Reactions'
import { LeaveRoomButton } from '@/features/room/components/LeaveRoomButton'
import { NarratorLine } from '@/features/room/components/NarratorLine'
import { normalizeRoomCode } from '@/features/room/lib/parse-room-input'
import { useRoomStore } from '@/features/room/room-store'
import { useRoomSession, type Session } from '@/features/room/RoomSession'
import { useVoice } from '@/features/voice/use-voice'
import { VoiceBar } from '@/features/voice/VoiceBar'
import { cn } from '@/lib/utils'
import { voiceRules } from '@/features/voice/voice-rules'
import { ActionPanel } from '../components/ActionPanel'
import { CardTable } from '../components/CardTable'
import { NarratorSwitch } from '../components/NarratorSwitch'
import { RulesButton } from '../components/RulesButton'
import { Countdown } from '../components/Countdown'
import { PlayerGrid } from '../components/PlayerGrid'
import { PlayerAvatar } from '@/features/room/components/PlayerAvatar'
import { RoleCard } from '../components/RoleCard'
import { useGameStore } from '../game-store'
import { isChatPhase, isNightPhase, isWolf, PHASE_LABEL } from '../lib/labels'
import { useGameSounds } from '../lib/sounds'

/** Game screen (design S2/S3, C1–C3, W6–W9), driven by server events. */
export function GamePage() {
  const code = normalizeRoomCode(useParams().code ?? '')
  const session = useRoomSession()
  return code && session ? <Game code={code} session={session} /> : <Navigate to="/" replace />
}

function Game({ code, session }: { code: string; session: Session }) {
  const navigate = useNavigate()
  const me = useAuthStore((s) => s.user)
  const room = useRoomStore((s) => (s.room?.code === code ? s.room : null))
  const narration = useRoomStore((s) => s.narration)
  const g = useGameStore()
  const { join, sendAction, sendChat, sendReaction } = session
  const [cardBack, setCardBack] = useState(false)
  const sound = useGameSounds(g.phase, g.players.filter((p) => !p.alive).length)

  // RETURNED_TO_LOBBY (or opening /play when no game runs) goes back to the role-assignment screen.
  const backInLobby = room?.status === 'LOBBY' && g.phase === null
  useEffect(() => {
    if (backInLobby) void navigate(`/r/${code}`, { replace: true })
  }, [backInLobby, code, navigate])

  // Voice runs while a game runs; the token is re-issued when the role (wolf channel) changes.
  const rules = voiceRules(g.phase, g.me)
  const voice = useVoice(code, g.phase !== null, g.me.role ?? '', rules)

  // Day phases switch the whole page to the day palette (tokens.css [data-phase='day']).
  const night = isNightPhase(g.phase)
  useEffect(() => {
    document.documentElement.dataset.phase = night ? 'night' : 'day'
    return () => {
      delete document.documentElement.dataset.phase
    }
  }, [night])

  if (join.isError)
    return (
      <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
        <p role="alert">Không vào được ván này.</p>
        <Button render={<Link to={`/r/${code}`} />} variant="outline" className="h-11">
          Về phòng
        </Button>
      </main>
    )
  if (!room || !g.phase) return <p className="p-6 text-muted-foreground">Đang vào ván…</p>

  const { phase, me: mine } = g
  const people = new Map(room.players.map((p) => [p.id, p]))
  const nameOf = (id: string | null | undefined) =>
    (id && (people.get(id)?.displayName ?? g.players.find((p) => p.id === id)?.displayName)) || '?'
  const avatars = new Map(room.players.map((p) => [p.id, p.avatarUrl]))
  const dead = !mine.alive && !mine.isSpectator && !mine.isNarrator
  const watching = mine.isSpectator || mine.isNarrator || !mine.alive
  const isHost = room.hostId === me?.id

  // Who this viewer may see the role of: everyone (spectator/narrator view), the dead, the end.
  const viewRoles = new Map(g.view?.roles.map((r) => [r.playerId, r.role]))
  const roleOf = (id: string) =>
    viewRoles.get(id) ??
    g.players.find((p) => p.id === id)?.revealedRole ??
    (id === me?.id ? mine.role : null)

  // Tapping a tile: night target, hunter shot, witch poison (local until confirmed) or day vote.
  const { action } = g
  const candidates = new Set(action?.candidates)
  const blocked = action?.constraints?.cannotProtect ?? action?.constraints?.cannotSilence
  let selectable: ((id: string) => boolean) | undefined
  let onSelect: ((id: string) => void) | undefined
  if (action && (phase === 'NIGHT' || phase === 'HUNTER_SHOT' || phase === 'NIGHT_WITCH')) {
    const canPick = action.role !== 'WITCH' || action.constraints?.potions?.poison === true
    selectable = (id) => canPick && candidates.has(id) && id !== blocked
    onSelect = (id) => {
      const target = g.choice === id ? null : id
      if (action.role === 'WITCH') useGameStore.getState().setChoice(target)
      else
        sendAction({
          type: action.role === 'HUNTER' ? 'HUNTER_SHOT' : 'NIGHT_TARGET',
          targetId: target,
        })
    }
  } else if (phase === 'DAY_VOTE' && mine.alive && !mine.silenced && !watching) {
    selectable = (id) => id !== me?.id && g.players.some((p) => p.id === id && p.alive)
    onSelect = (id) => sendAction({ type: 'VOTE', targetId: g.choice === id ? null : id })
  }

  const tags = new Map<string, string>()
  // The Minion gets the wolves as teammates too, but they do not know it back (GAME_RULES §2).
  if (isWolf(mine.role) || mine.role === 'MINION')
    for (const id of mine.teammates) tags.set(id, mine.role === 'MINION' ? '🐺 Sói' : '🐺 Đồng đội')
  for (const r of mine.seerHistory)
    tags.set(r.targetId, r.isWerewolf ? '🔍 là Sói' : '🔍 không phải Sói')
  if (g.view)
    for (const c of g.view.nightChoices)
      if (c.targetId) tags.set(c.playerId, `→ ${nameOf(c.targetId)}`)

  // Who picked whom, drawn on the target's tile: teammates at night (WOLF_TARGETS, wolves only),
  // everyone's ballot during the day vote (VOTE_TARGETS, public).
  const pickedBy = new Map<string, string[]>()
  const add = (targetId: string | null, by: string) => {
    if (targetId) pickedBy.set(targetId, [...(pickedBy.get(targetId) ?? []), by])
  }
  let picks: { by: Map<string, string[]>; label: string; ring: string } | undefined
  if (phase === 'NIGHT') {
    for (const t of g.wolfTargets) if (t.wolfId !== me?.id) add(t.targetId, t.wolfId)
    picks = { by: pickedBy, label: 'Sói chọn', ring: 'ring-wolf' }
  } else if (phase === 'DAY_VOTE' || phase === 'VOTE_RESULT') {
    for (const v of g.voteTargets) add(v.targetId, v.voterId)
    picks = { by: pickedBy, label: 'Bỏ phiếu', ring: 'ring-primary' }
  }

  const roomChatReason =
    watching && !mine.isNarrator
      ? 'Chỉ người chơi còn sống mới chat ở đây'
      : mine.silenced
        ? 'Bạn bị câm lặng, không thể chat'
        : !isChatPhase(phase)
          ? 'Làng đang ngủ, chưa chat được'
          : null
  const wolfChatOpen = isWolf(mine.role) && mine.alive && phase === 'NIGHT'

  return (
    <main
      className="mx-auto flex min-h-svh max-w-6xl flex-col gap-4 p-4 sm:p-6"
      data-phase={night ? 'night' : 'day'}
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{room.name}</p>
          <h1 className="flex items-center gap-2 font-display text-2xl font-bold">
            {night ? (
              <Moon className="size-5" aria-hidden />
            ) : (
              <Sun className="size-5" aria-hidden />
            )}
            {g.day > 0 && `${night ? 'Đêm' : 'Ngày'} ${String(g.day)} · `}
            {PHASE_LABEL[phase]}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          {g.endsAt && <Countdown endsAt={g.endsAt} className="font-mono text-lg tabular-nums" />}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11"
            aria-pressed={sound.on}
            aria-label={sound.on ? 'Tắt âm thanh' : 'Bật âm thanh'}
            onClick={sound.toggle}
          >
            {sound.on ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}
          </Button>
          <RulesButton />
          <LeaveRoomButton
            inGame={phase !== 'ENDED' && !watching}
            onLeave={() => {
              void leaveRoom(code).finally(() => void navigate('/'))
            }}
          />
        </div>
      </header>

      <ConnectionBanner />

      {isHost && (
        <section aria-label="Quản lý phòng" className="flex flex-wrap items-center gap-3">
          <LockRoomButton code={code} locked={room.locked} />
          {phase !== 'ENDED' && (
            <NarratorSwitch
              code={code}
              narratorId={g.narrator.playerId}
              candidates={room.players.filter((p) => p.isSpectator || p.id === g.narrator.playerId)}
            />
          )}
        </section>
      )}

      {mine.isSpectator && (
        <p role="status" className="flex items-center gap-2 rounded-card bg-muted p-3 text-moon">
          <Eye className="size-4 shrink-0" aria-hidden /> Bạn đang xem với tư cách khán giả. Bạn
          thấy vai của mọi người, người chơi thì không.
        </p>
      )}
      {!mine.isSpectator && !mine.isNarrator && !mine.alive && (
        <p role="status" className="flex items-center gap-2 rounded-card bg-muted p-3">
          <Skull className="size-4 shrink-0" aria-hidden /> Bạn đã bị loại. Bạn vẫn xem được và chat
          ở kênh khán giả.
        </p>
      )}
      {mine.silenced && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-card border border-dashed border-silenced bg-silenced-surface p-3 text-silenced"
        >
          <MicOff className="size-4 shrink-0" aria-hidden /> Hôm nay bạn không thể nói, chat, bỏ
          phiếu hay làm gì.
        </p>
      )}

      <VoiceBar voice={voice} rules={rules} />

      <ActionPanel nameOf={nameOf} isHost={isHost} send={sendAction} />

      {phase === 'ROLE_PICK' ? (
        <CardTable
          players={room.players}
          spectator={watching}
          pick={(index) => sendAction({ type: 'PICK_CARD', index })}
        />
      ) : (
        // Design sketch (Kam 04/12): my role card on the left, the other players beside it.
        <div
          className={cn(
            'grid items-start gap-4',
            mine.role && 'lg:grid-cols-[minmax(14rem,18rem)_1fr]',
          )}
        >
          {mine.role && (
            <div className="relative flex flex-col gap-2">
              {me && <ReactionBubble playerId={me.id} className="top-2 right-2 text-4xl" />}
              <RoleCard
                role={mine.role}
                side={cardBack ? 'back' : 'front'}
                onTap={() => {
                  setCardBack((b) => !b)
                }}
                className={cn('mx-auto max-w-60 lg:max-w-none', dead && 'opacity-40 grayscale')}
              />
              {dead && (
                <p className="flex items-center justify-center gap-1 text-sm font-medium">
                  <Skull className="size-4" aria-hidden /> Bạn đã chết
                </p>
              )}
              {/* My tile is hidden, so who picked me shows here instead. */}
              {me && picks && (picks.by.get(me.id)?.length ?? 0) > 0 && (
                <p className="flex flex-wrap items-center justify-center gap-2 text-sm">
                  <span>{phase === 'NIGHT' ? 'Đồng đội Sói chọn bạn:' : 'Đang bầu bạn:'}</span>
                  {picks.by.get(me.id)?.map((id) => (
                    <span key={id} className="inline-flex items-center gap-1">
                      <PlayerAvatar
                        name={nameOf(id)}
                        url={avatars.get(id) ?? ''}
                        className={cn('size-5 ring-1', picks.ring)}
                      />
                      {nameOf(id)}
                    </span>
                  ))}
                </p>
              )}
            </div>
          )}
          <PlayerGrid
            className={mine.role ? 'lg:grid-cols-3' : undefined}
            players={g.players}
            // My own tile is redundant next to my role card.
            hideId={mine.role ? me?.id : undefined}
            avatars={avatars}
            meId={me?.id}
            roleOf={roleOf}
            silencedId={g.view?.silencedId ?? null}
            selectedId={g.choice}
            selectable={selectable}
            onSelect={onSelect}
            tags={tags}
            speaking={voice.speaking}
            picks={picks}
          />
        </div>
      )}

      <NarratorLine messages={narration} />

      {/* Same rights as the room chat, so nobody gives away being awake at night. */}
      {roomChatReason === null && !mine.isNarrator && <ReactionBar send={sendReaction} />}

      <div className="grid gap-4 lg:grid-cols-2">
        <ChatPanel
          title="Chat"
          players={room.players}
          send={(text) => sendChat(text)}
          disabledReason={roomChatReason}
        />
        {watching && !mine.silenced && (
          <ChatPanel
            title="Chat khán giả"
            players={room.players}
            messages={g.spectatorChat}
            send={(text) => sendChat(text, 'SPECTATOR')}
            placeholder="Nhắn cho khán giả và người đã loại…"
          />
        )}
        {(isWolf(mine.role) || g.wolfChat.length > 0) && (
          <ChatPanel
            title="Chat Sói"
            players={room.players}
            messages={g.wolfChat}
            send={(text) => sendAction({ type: 'WOLF_CHAT', text })}
            disabledReason={wolfChatOpen ? null : 'Bầy Sói chỉ nói chuyện ban đêm'}
            placeholder="Nhắn cho bầy Sói…"
          />
        )}
      </div>
    </main>
  )
}
