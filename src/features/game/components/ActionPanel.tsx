import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import { useGameStore } from '../game-store'
import { isWolf, NIGHT_PROMPT, roleLabel } from '../lib/labels'
import { ACTION, NARRATOR_MODE, PHASE, ROLE, WINNER } from '@/lib/constants'

type Send = (action: { type: string } & Record<string, unknown>) => boolean

/**
 * The line of instructions and buttons under the phase bar: what this viewer can do right now.
 * Target picking itself happens on the player grid (see `useTargeting`).
 */
export function ActionPanel({
  nameOf,
  isHost,
  send,
}: {
  nameOf: (id: string | null | undefined) => string
  isHost: boolean
  send: Send
}) {
  const g = useGameStore()
  const { phase, me, action, choice } = g
  const canAct = me.alive && !me.isSpectator && !me.isNarrator && !me.silenced

  const narratorTools = (me.isNarrator || (isHost && g.narrator.mode === NARRATOR_MODE.AUTO)) && (
    <div className="flex flex-wrap gap-2">
      {phase === PHASE.DAY_DISCUSSION && !me.silenced && (
        <Button
          type="button"
          variant="outline"
          className="h-11"
          onClick={() => send({ type: ACTION.SKIP_DISCUSSION })}
        >
          Bỏ qua thảo luận
        </Button>
      )}
      {me.isNarrator && phase !== PHASE.ENDED && (
        <Button
          type="button"
          variant="outline"
          className="h-11"
          onClick={() => send({ type: ACTION.ADVANCE_PHASE })}
        >
          Chuyển pha
        </Button>
      )}
    </div>
  )

  let body: React.ReactNode = null
  if (phase === PHASE.ROLE_REVEAL && me.role) {
    body = (
      <p>
        Bạn là <strong className="font-display">{roleLabel(me.role)}</strong>.
        {me.teammates.length > 0 &&
          (me.role === ROLE.MINION
            ? ` Các Sói: ${me.teammates.map(nameOf).join(', ')}. Họ không biết bạn là ai.`
            : ` Đồng đội Sói: ${me.teammates.map(nameOf).join(', ')}.`)}
      </p>
    )
  } else if (
    phase === PHASE.NIGHT &&
    g.step === ROLE.CURSED_WOLF &&
    action?.role === ROLE.CURSED_WOLF &&
    action.constraints?.curseAvailable
  ) {
    // Own night step: the curse is a switch, there is no target to pick.
    body = (
      <div className="flex items-center gap-3">
        <Switch
          id="curse"
          checked={g.curse}
          onCheckedChange={(on) => {
            if (send({ type: ACTION.CURSE, enabled: on })) useGameStore.getState().setCurse(on)
          }}
        />
        <Label htmlFor="curse">Nguyền mục tiêu đêm nay thay vì giết (một lần mỗi ván)</Label>
      </div>
    )
  } else if (
    (phase === PHASE.NIGHT || phase === PHASE.HUNTER_SHOT) &&
    action &&
    action.role !== ROLE.WITCH
  ) {
    body = (
      <div className="flex flex-col gap-2">
        <p className="font-medium">{NIGHT_PROMPT[action.role]}</p>
        <p className="text-sm text-muted-foreground">
          {choice ? `Đang chọn: ${nameOf(choice)}` : 'Chạm vào một người trong lưới.'}
        </p>
        {isWolf(me.role) && g.wolfTargets.length > 0 && (
          <p className="text-sm">
            Bầy Sói:{' '}
            {g.wolfTargets
              .map((t) => `${nameOf(t.wolfId)} → ${t.targetId ? nameOf(t.targetId) : 'chưa chọn'}`)
              .join(' · ')}
          </p>
        )}
        <div>
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={() =>
              send({
                type: action.role === ROLE.HUNTER ? ACTION.HUNTER_SHOT : ACTION.NIGHT_TARGET,
                targetId: null,
              })
            }
          >
            {action.role === ROLE.HUNTER ? 'Không bắn' : 'Bỏ lượt'}
          </Button>
        </div>
      </div>
    )
  } else if (phase === PHASE.NIGHT_WITCH && action?.role === ROLE.WITCH) {
    body = <WitchPanel key={action.endsAt} nameOf={nameOf} send={send} />
  } else if (phase === PHASE.NIGHT || phase === PHASE.NIGHT_WITCH) {
    body = (
      <p className="text-muted-foreground">
        {g.step ? `Đang thức: ${roleLabel(g.step)}…` : 'Làng đang ngủ…'}
      </p>
    )
  } else if (phase === PHASE.HUNTER_SHOT) {
    body = <p className="text-muted-foreground">Thợ săn đang ngắm…</p>
  } else if (phase === PHASE.DAY_VOTE) {
    body = canAct ? (
      <div className="flex flex-col gap-2">
        <p className="font-medium">Chạm vào người bạn muốn loại.</p>
        <p className="text-sm text-muted-foreground">
          {choice ? `Bạn bầu: ${nameOf(choice)}` : 'Chưa bầu.'}
          {g.votes && ` · Đã bầu ${String(g.votes.votedCount)} người`}
        </p>
        <div>
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={() => send({ type: ACTION.VOTE, targetId: null })}
          >
            Bỏ phiếu trắng
          </Button>
        </div>
      </div>
    ) : (
      <p className="text-muted-foreground">
        Mọi người đang bỏ phiếu
        {g.votes && ` (đã bầu ${String(g.votes.votedCount)} người)`}…
      </p>
    )
  } else if (phase === PHASE.VOTE_RESULT && g.voteResult) {
    const { tally, blank, eliminated } = g.voteResult
    body = (
      <div className="flex flex-col gap-1 text-sm">
        <p className="font-medium">
          {eliminated ? `${nameOf(eliminated.playerId)} bị loại.` : 'Không ai bị loại.'}
        </p>
        <ul>
          {tally.map((t) => (
            <li key={t.targetId}>
              {nameOf(t.targetId)}: {t.votes} phiếu ({t.voterIds.map(nameOf).join(', ')})
            </li>
          ))}
          {blank > 0 && <li>Phiếu trắng: {blank}</li>}
        </ul>
      </div>
    )
  } else if (phase === PHASE.ENDED && g.ended) {
    // Host or narrator may send everyone back to the lobby now (the server also does after 15s).
    const canReplay = isHost || me.isNarrator
    body = (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-display text-xl font-bold">
          {g.ended.winner === WINNER.VILLAGERS
            ? 'Dân làng thắng!'
            : me.role === ROLE.MINION
              ? 'Phe Sói thắng, bạn cùng phe!'
              : 'Ma sói thắng!'}{' '}
          <span className="font-sans text-sm font-normal text-muted-foreground">
            {canReplay
              ? 'Cả phòng sẽ về sảnh.'
              : 'Chờ chủ phòng chơi lại, hoặc phòng tự về sảnh sau ít giây.'}
          </span>
        </p>
        {canReplay && (
          <Button
            type="button"
            className="h-11"
            onClick={() => send({ type: ACTION.ADVANCE_PHASE })}
          >
            Chơi lại
          </Button>
        )}
      </div>
    )
  }

  if (me.role === ROLE.SEER && me.seerHistory.length > 0 && phase !== PHASE.ROLE_PICK) {
    body = (
      <>
        {body}
        <p className="text-sm text-muted-foreground">
          Đã soi:{' '}
          {me.seerHistory
            .map((r) => `${nameOf(r.targetId)} ${r.isWerewolf ? 'là Sói' : 'không phải Sói'}`)
            .join(' · ')}
        </p>
      </>
    )
  }

  if (!body && !narratorTools) return null
  return (
    <section
      aria-label="Hành động"
      aria-live="polite"
      className="flex flex-col gap-3 rounded-card border border-border bg-card p-4"
    >
      {body}
      {narratorTools}
    </section>
  )
}

function WitchPanel({
  nameOf,
  send,
}: {
  nameOf: (id: string | null | undefined) => string
  send: Send
}) {
  const action = useGameStore((s) => s.action)
  const choice = useGameStore((s) => s.choice)
  const potions = action?.constraints?.potions ?? { heal: false, poison: false }
  // hết bình cứu thì không được biết ai bị cắn
  const bittenId = potions.heal ? (action?.constraints?.bittenId ?? null) : null
  const canHeal = potions.heal && bittenId !== null
  const [heal, setHeal] = useState(false)
  const [sent, setSent] = useState(false)
  return (
    <div className="flex flex-col gap-3">
      {potions.heal && (
        <p className="font-medium">
          {bittenId ? `Đêm nay Sói cắn ${nameOf(bittenId)}.` : 'Đêm nay Sói không cắn ai.'}
        </p>
      )}
      <div className="flex items-center gap-3">
        <Switch id="heal" checked={heal && canHeal} onCheckedChange={setHeal} disabled={!canHeal} />
        <Label htmlFor="heal" className={cn(!canHeal && 'text-muted-foreground')}>
          {!potions.heal
            ? 'Bình cứu: đã dùng'
            : bittenId
              ? `Dùng bình cứu cho ${nameOf(bittenId)}`
              : 'Bình cứu: không có ai bị cắn'}
        </Label>
      </div>
      <p className="text-sm text-muted-foreground">
        {potions.poison
          ? choice
            ? `Bình độc: ${nameOf(choice)} (chạm lại để bỏ)`
            : 'Bình độc: chạm vào một người trong lưới nếu muốn dùng.'
          : 'Bình độc: đã dùng'}
      </p>
      <div>
        <Button
          type="button"
          className="h-11"
          onClick={() => {
            setSent(
              send({
                type: ACTION.WITCH_ACTION,
                heal: heal && canHeal,
                poisonTargetId: potions.poison ? choice : null,
              }),
            )
          }}
        >
          {sent ? 'Đã gửi, gửi lại' : 'Xác nhận'}
        </Button>
      </div>
    </div>
  )
}
