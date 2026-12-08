import { useMutation } from '@tanstack/react-query'
import { Bot, Lock, LockKeyhole, Settings2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { useAuthStore } from '@/features/auth/auth-store'
import {
  addBot,
  kickMember,
  leaveRoom,
  muteMember,
  startGame,
  updateSettings,
  type Narrator,
  type RoleDealing,
} from '../api'
import { ChatPanel } from '../components/ChatPanel'
import { ConnectionBanner } from '../components/ConnectionBanner'
import { CopyButton } from '../components/CopyButton'
import { LockRoomButton } from '../components/LockRoomButton'
import { ReactionBar } from '../components/Reactions'
import { GameSettingsDialog } from '../components/GameSettingsDialog'
import { LeaveRoomButton } from '../components/LeaveRoomButton'
import { NarratorLine } from '../components/NarratorLine'
import { GlassPanel, MysticBackdrop } from '../components/MysticBackdrop'
import { NarratorPicker } from '../components/NarratorPicker'
import { PasswordDialog } from '../components/PasswordDialog'
import { PlayerList } from '../components/PlayerList'
import { SpectatorList } from '../components/SpectatorList'
import { narratorLabel } from '../lib/narrator-label'
import { normalizeRoomCode } from '../lib/parse-room-input'
import { startBlocker, totalRoles } from '../lib/roles'
import { RoleCountsEditor } from '../components/RoleCountsEditor'
import { useRoomStore } from '../room-store'
import { useRoomSession, type Session } from '../RoomSession'
import { errorMessage, isCode, JOIN_ERRORS, START_ERRORS } from '../lib/lobby-errors'
import { useRoleDraft } from '../use-role-draft'
import { Button } from '@/components/ui/button'
import { useVoice } from '@/features/voice/use-voice'
import { VoiceBar } from '@/features/voice/VoiceBar'
import type { VoiceRules } from '@/features/voice/voice-rules'
import { cn } from '@/lib/utils'
import { useIsCompact } from '@/lib/use-media-query'
import { LobbyMenu } from '../components/LobbyMenu'
import { RulesButton } from '@/features/game/components/RulesButton'

// GAME_RULES §5: in the lobby everyone, spectators included, talks and hears in one channel.
const LOBBY_VOICE: VoiceRules = { speakIn: 'main', hear: ['main'], reason: null }

type LobbyTab = 'roles' | 'players' | 'chat'
const TABS: { id: LobbyTab; label: string }[] = [
  { id: 'roles', label: 'Vai' },
  { id: 'players', label: 'Người chơi' },
  { id: 'chat', label: 'Chat' },
]

const DEALING = [
  { value: 'PICK', label: 'Tự lật thẻ' },
  { value: 'AUTO', label: 'Hệ thống chia' },
] as const

export function RoomLobbyPage() {
  const params = useParams()
  const code = normalizeRoomCode(params.code ?? '')
  const session = useRoomSession()
  const kicked = useRoomStore((s) => s.kicked)
  // Unmounting the lobby also drops voice.
  if (kicked) return <LobbyError message={JOIN_ERRORS.KICKED ?? ''} />
  if (!code) return <LobbyError message="Mã phòng không hợp lệ." />
  if (code !== params.code) return <Navigate to={`/r/${code}`} replace />
  return session ? <Lobby code={code} session={session} /> : null
}

function Lobby({ code, session }: { code: string; session: Session }) {
  const navigate = useNavigate()
  const me = useAuthStore((s) => s.user)
  const room = useRoomStore((s) => s.room)
  const setRoom = useRoomStore((s) => s.setRoom)
  const narration = useRoomStore((s) => s.narration)
  const [editing, setEditing] = useState(false)
  const compact = useIsCompact()
  // Below `lg` the lobby shows one panel at a time; from `lg` up every panel is visible.
  const [tab, setTab] = useState<LobbyTab>('roles')
  const chatCount = useRoomStore((s) => s.chat.length)
  const [chatSeen, setChatSeen] = useState(0)
  const unread = tab === 'chat' ? 0 : Math.max(0, chatCount - chatSeen)
  const showTab = (t: LobbyTab) => {
    if (tab === 'chat') setChatSeen(chatCount)
    setTab(t)
  }
  const shown = (t: LobbyTab) => !compact || tab === t

  const { join, joined, sendChat, sendReaction } = session
  const voice = useVoice(code, join.isSuccess, 'lobby', LOBBY_VOICE)
  const mute = useMutation({ mutationFn: (playerId: string) => muteMember(code, playerId) })
  const kick = useMutation({ mutationFn: (playerId: string) => kickMember(code, playerId) })
  const bot = useMutation({ mutationFn: () => addBot(code), onSuccess: setRoom })

  const start = useMutation({
    mutationFn: async () => {
      await startGame(code)
    },
  })
  const changeDealing = useMutation({
    mutationFn: (roleDealing: RoleDealing) => updateSettings(code, { roleDealing }),
    onSuccess: setRoom,
  })
  const changeNarrator = useMutation({
    mutationFn: (narrator: Narrator) => updateSettings(code, { narrator }),
    onSuccess: setRoom,
  })
  const { draftRoles, setDraftRoles, changeRoles } = useRoleDraft(code)
  const leave = useMutation({
    mutationFn: () => leaveRoom(code),
    onSettled: () => void navigate('/'),
  })

  const inGame = room?.code === code && room.status === 'IN_GAME'
  useEffect(() => {
    if (inGame) void navigate(`/r/${code}/play`)
  }, [inGame, code, navigate])

  if (isCode(join.error, 'WRONG_PASSWORD', 'RATE_LIMITED'))
    return (
      <PasswordDialog
        code={code}
        initiallyLocked={isCode(join.error, 'RATE_LIMITED')}
        onJoined={joined}
        onCancel={() => void navigate('/')}
      />
    )
  if (join.isError) return <LobbyError message={errorMessage(join.error, JOIN_ERRORS)} />
  if (room?.code !== code) return <p className="p-6 text-muted-foreground">Đang vào phòng…</p>

  const isHost = room.hostId === me?.id
  const { narrator } = room.settings
  const roleCounts = draftRoles ?? room.settings.roleCounts
  const members = room.players.filter((p) => !p.isSpectator)
  const spectators = room.players.filter((p) => p.isSpectator)
  // A person narrating (chosen or drawn) does not count as a player (REST.md /start).
  const playing = members.length - (narrator.mode === 'AUTO' ? 0 : 1)
  const startHint = startBlocker(roleCounts, playing)

  const seats = totalRoles(roleCounts)
  const timersSummary = `Đêm ${String(room.settings.nightSeconds)}s · Thảo luận ${String(room.settings.discussionSeconds)}s · Bỏ phiếu ${String(room.settings.voteSeconds)}s`

  return (
    <MysticBackdrop>
      <main className="mx-auto flex min-h-svh max-w-6xl flex-col gap-6 p-4 pb-40 sm:p-6 sm:pb-40 lg:pb-6">
        <header className="flex flex-wrap items-center justify-between gap-3 max-lg:flex-nowrap">
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 font-display text-2xl font-bold max-lg:text-xl">
              {room.hasPassword && <Lock className="size-5 shrink-0" aria-label="Có mật khẩu" />}
              <span className="truncate">{room.name}</span>
            </h1>
            {compact ? (
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                <SeatDots filled={members.length} total={seats} />
                <span>
                  {members.length}/{seats} người
                  {spectators.length > 0 && ` · 👁 ${String(spectators.length)}`}
                </span>
              </p>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  Mã {room.code}
                  {spectators.length > 0 && ` · 👁 ${String(spectators.length)}`}
                </p>
                <SeatDots filled={members.length} total={seats} />
              </>
            )}
          </div>
          {compact ? (
            <div className="flex shrink-0 items-center gap-2">
              <CopyButton text={room.code} label={room.code} />
              <LobbyMenu timers={timersSummary}>
                <CopyButton text={room.inviteUrl} label="Sao chép link" />
                {isHost && <LockRoomButton code={code} locked={room.locked} />}
                {!isHost && room.locked && (
                  <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
                    <LockKeyhole className="size-4" aria-hidden /> Phòng đã khoá
                  </span>
                )}
                <RulesButton />
                {isHost && (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11"
                    onClick={() => {
                      setEditing(true)
                    }}
                  >
                    <Settings2 aria-hidden /> Thời gian
                  </Button>
                )}
                <LeaveRoomButton
                  onLeave={() => {
                    leave.mutate()
                  }}
                  pending={leave.isPending}
                />
              </LobbyMenu>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {isHost ? (
                <LockRoomButton code={code} locked={room.locked} />
              ) : (
                room.locked && (
                  <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
                    <LockKeyhole className="size-4" aria-hidden /> Phòng đã khoá
                  </span>
                )
              )}
              <RulesButton />
              <LeaveRoomButton
                onLeave={() => {
                  leave.mutate()
                }}
                pending={leave.isPending}
              />
            </div>
          )}
        </header>

        <ConnectionBanner />

        {!compact && (
          <section aria-label="Mời bạn bè" className="flex flex-wrap gap-2">
            <CopyButton text={room.inviteUrl} label="Sao chép link" />
            <CopyButton text={room.code} label="Sao chép mã phòng" />
          </section>
        )}

        {compact && (
          <div
            role="tablist"
            aria-label="Phần của sảnh"
            className="flex rounded-card border border-border bg-card p-1"
          >
            {TABS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`tab-${id}`}
                aria-selected={tab === id}
                aria-controls={`panel-${id}`}
                onClick={() => {
                  showTab(id)
                }}
                className="h-11 flex-1 rounded-md text-sm font-medium text-muted-foreground aria-selected:bg-primary aria-selected:text-primary-foreground"
              >
                {label}
                {id === 'chat' && unread > 0 && (
                  <span className="ml-1.5 rounded-full bg-wolf px-1.5 text-xs text-white">
                    {unread}
                    <span className="sr-only"> tin chưa đọc</span>
                  </span>
                )}
              </button>
            ))}
          </div>
        )}

        <div className="mx-auto grid w-full max-w-180 grid-cols-[minmax(0,1fr)] gap-6 lg:max-w-none lg:grid-cols-[minmax(0,880px)_360px] lg:items-start lg:justify-center">
          <div className="flex min-w-0 flex-col gap-6">
            <div
              id="panel-roles"
              role={compact ? 'tabpanel' : undefined}
              aria-labelledby={compact ? 'tab-roles' : undefined}
              className={shown('roles') ? 'flex flex-col gap-6' : 'hidden'}
            >
              <section aria-label="Cách chia vai" className="flex flex-wrap items-center gap-3">
                <span id="dealing-label" className="font-medium">
                  Chia vai
                </span>
                {isHost ? (
                  <div
                    role="radiogroup"
                    aria-labelledby="dealing-label"
                    className="flex rounded-lg border border-border p-0.5"
                  >
                    {DEALING.map((d) => (
                      <Button
                        key={d.value}
                        type="button"
                        role="radio"
                        aria-checked={room.settings.roleDealing === d.value}
                        variant={room.settings.roleDealing === d.value ? 'default' : 'ghost'}
                        disabled={changeDealing.isPending}
                        onClick={() => {
                          changeDealing.mutate(d.value)
                        }}
                        className="h-10"
                      >
                        {d.label}
                      </Button>
                    ))}
                  </div>
                ) : (
                  <span className="text-muted-foreground">
                    {DEALING.find((d) => d.value === room.settings.roleDealing)?.label}
                  </span>
                )}
              </section>

              <RoleCountsEditor
                value={roleCounts}
                playing={playing}
                compact={compact}
                onChange={
                  isHost
                    ? (next) => {
                        setDraftRoles(next)
                      }
                    : undefined
                }
              />
              {(changeRoles.isError || changeDealing.isError) && (
                <p role="alert" className="text-sm text-destructive">
                  Không lưu được, thử lại nhé.
                </p>
              )}
            </div>

            <div
              id="panel-chat"
              role={compact ? 'tabpanel' : undefined}
              aria-labelledby={compact ? 'tab-chat' : undefined}
              className={shown('chat') ? 'flex flex-col gap-6' : 'hidden'}
            >
              <NarratorLine messages={narration} />
              <ReactionBar send={sendReaction} />
              <ChatPanel players={room.players} send={sendChat} />
            </div>
          </div>

          <GlassPanel
            as="aside"
            plain
            className="flex flex-col gap-6 lg:sticky lg:top-(--header-h) lg:rounded-card lg:border lg:border-border lg:bg-card lg:p-4 lg:supports-backdrop-filter:bg-[color-mix(in_oklab,var(--card)_72%,transparent)] lg:supports-backdrop-filter:backdrop-blur-md"
          >
            <section
              id="panel-players"
              role={compact ? 'tabpanel' : undefined}
              aria-labelledby="players-title"
              className={shown('players') ? 'flex flex-col gap-3' : 'hidden'}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="players-title" className="font-display text-lg font-semibold">
                  Người chơi ({members.length}/{seats})
                </h2>
                {isHost && (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11"
                    disabled={bot.isPending || members.length >= room.maxPlayers}
                    onClick={() => {
                      bot.mutate()
                    }}
                  >
                    <Bot aria-hidden /> Thêm bot
                  </Button>
                )}
              </div>
              {bot.isError && (
                <p role="alert" className="text-sm text-destructive">
                  {errorMessage(bot.error, { ROOM_FULL: 'Phòng đã đủ chỗ, không thêm bot được.' })}
                </p>
              )}
              <VoiceBar voice={voice} rules={LOBBY_VOICE} />
              <PlayerList
                players={members}
                meId={me?.id}
                seats={seats}
                voice={voice}
                onMute={
                  isHost
                    ? (id) => {
                        mute.mutate(id)
                      }
                    : undefined
                }
                onKick={
                  isHost
                    ? (id) => {
                        kick.mutate(id)
                      }
                    : undefined
                }
              />
              {mute.isError && (
                <p role="alert" className="text-sm text-destructive">
                  Không tắt được mic, thử lại nhé.
                </p>
              )}
              {kick.isError && (
                <p role="alert" className="text-sm text-destructive">
                  Không mời ra được, thử lại nhé.
                </p>
              )}
              <SpectatorList spectators={spectators} />
            </section>

            {!compact && (
              <section
                aria-label="Thời gian các pha"
                className="flex flex-wrap items-center gap-2 text-sm"
              >
                <span className="text-muted-foreground">{timersSummary}</span>
                {isHost && (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11"
                    onClick={() => {
                      setEditing(true)
                    }}
                  >
                    <Settings2 aria-hidden /> Thời gian
                  </Button>
                )}
              </section>
            )}
            {editing && (
              <GameSettingsDialog
                room={room}
                onSaved={setRoom}
                onClose={() => {
                  setEditing(false)
                }}
              />
            )}

            <footer className="flex flex-col gap-3 border-t border-border pt-4 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-10 max-lg:grid max-lg:grid-cols-2 max-lg:items-end max-lg:gap-2 max-lg:border-t max-lg:bg-background/95 max-lg:p-3 max-lg:backdrop-blur">
              {isHost ? (
                <>
                  <NarratorPicker
                    players={members.filter((p) => !p.isBot)}
                    value={narrator}
                    compact={compact}
                    disabled={changeNarrator.isPending}
                    onChange={(next) => {
                      changeNarrator.mutate(next)
                    }}
                  />
                  {changeNarrator.isError && (
                    <p role="alert" className="text-sm text-destructive max-lg:col-span-2">
                      Không đổi được quản trò, thử lại nhé.
                    </p>
                  )}
                  <p
                    id="start-hint"
                    role="status"
                    className="text-sm text-muted-foreground max-lg:order-first max-lg:col-span-2 max-lg:text-xs"
                  >
                    {start.isError ? errorMessage(start.error, START_ERRORS) : startHint}
                  </p>
                  <Button
                    type="button"
                    disabled={startHint !== '' || draftRoles !== null || start.isPending}
                    aria-describedby="start-hint"
                    onClick={() => {
                      start.mutate()
                    }}
                    size="lg"
                    className="h-11"
                  >
                    Bắt đầu
                  </Button>
                </>
              ) : (
                <div className="flex flex-col gap-1 text-muted-foreground max-lg:col-span-2">
                  <p>Quản trò: {narratorLabel(narrator, room.players)}</p>
                  <p>Đang chờ chủ phòng bắt đầu…</p>
                </div>
              )}
            </footer>
          </GlassPanel>
        </div>
      </main>
    </MysticBackdrop>
  )
}

/** One dot per seat, lit when taken. Decorative: the heading and hint carry the same count in words. */
function SeatDots({ filled, total }: { filled: number; total: number }) {
  return (
    <span aria-hidden className="mt-2 flex flex-wrap gap-1.5">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={cn(
            'rounded-full border',
            total > 12 ? 'size-2' : 'size-2.5 sm:size-3',
            i < filled ? 'border-primary bg-primary' : 'border-border',
          )}
        />
      ))}
    </span>
  )
}

function LobbyError({ message }: { message: string }) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
      <p role="alert" className="text-lg">
        {message}
      </p>
      <Button render={<Link to="/" />} variant="outline" className="h-11">
        Về trang chủ
      </Button>
    </main>
  )
}
