import { AlertTriangle } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import type { RoleCounts } from '../api'
import {
  count,
  MAX_TOTAL,
  MIN_TOTAL,
  ROLE_BLURB,
  ROLE_PRESETS,
  ROLES,
  sameCounts,
  startBlocker,
  suggestRoles,
  totalRoles,
} from '../lib/roles'
import { RoleBadge } from './RoleBadge'
import { Stepper } from './Stepper'
import { TEAM } from '@/lib/constants'
import { IconLabel } from '@/components/icon-label'

const TEAMS = [
  { team: TEAM.WOLF, label: 'Phe Ma sói', dot: 'bg-wolf' },
  { team: TEAM.VILLAGE, label: 'Phe Dân làng', dot: 'bg-village' },
] as const

/** Design S1b grid: 1 column at 320px, 2 from 480px, 3 from 768px, 4 from 1024px. */
export const CARD_GRID = 'grid grid-cols-1 gap-2 grid-cols-2 md:grid-cols-3 lg:grid-cols-4'

/**
 * Role-assignment list (design S1b). The card total is the game size; the counter compares it with
 * the people playing. Wolves/villagers use steppers (min 1), unique roles are switches, and the total
 * never goes past 20. Without `onChange` it is read-only (everyone but the host).
 */
export function RoleCountsEditor({
  value,
  playing,
  compact = false,
  onChange,
}: {
  value: RoleCounts
  playing: number
  /** Small screens: two columns, no suggested sets, blurb only when a card is tapped. */
  compact?: boolean
  onChange?: (value: RoleCounts) => void
}) {
  const [open, setOpen] = useState<keyof RoleCounts | null>(null)
  const total = totalRoles(value)
  const room = MAX_TOTAL - total
  const blocker = startBlocker(value, playing)
  const extraPlayers = playing - total
  // Sets for 8/10/12/16 players, plus one sized to the people in the room when it is none of those.
  const presets = ROLE_PRESETS.map((p) => ({ label: `${String(p.size)} người`, counts: p.counts }))
  if (playing >= MIN_TOTAL && playing <= MAX_TOTAL && !ROLE_PRESETS.some((p) => p.size === playing))
    presets.push({ label: `Vừa ${String(playing)} người`, counts: suggestRoles(playing) })
  const set = (role: keyof RoleCounts, n: number) => {
    onChange?.({ ...value, [role]: n })
  }

  return (
    <section aria-labelledby="roles-title" className="flex flex-col gap-3">
      <h2 id="roles-title" className="font-display text-lg font-semibold">
        Phân vai (<span>{total}</span>)
      </h2>

      {onChange && !compact && (
        <div
          role="group"
          aria-labelledby="presets-title"
          className="flex flex-wrap items-center gap-2"
        >
          <span id="presets-title" className="text-sm text-muted-foreground">
            Bộ vai gợi ý
          </span>
          {presets.map(({ label, counts }) => (
            <Button
              key={label}
              type="button"
              variant="outline"
              aria-pressed={sameCounts(value, counts)}
              className="h-11 aria-pressed:border-primary aria-pressed:text-primary"
              onClick={() => {
                onChange(counts)
              }}
            >
              {label}
            </Button>
          ))}
        </div>
      )}

      <p
        aria-live="polite"
        className={cn(
          'flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium',
          blocker ? 'text-primary' : 'text-muted-foreground',
        )}
      >
        {blocker && (
          <IconLabel icon={AlertTriangle} iconClassName="size-4">
            {blocker}
          </IconLabel>
        )}
        {onChange && extraPlayers > 0 && extraPlayers <= room && (
          <Button
            type="button"
            variant="link"
            className="h-auto p-0"
            onClick={() => {
              set('VILLAGER', count(value, 'VILLAGER') + extraPlayers)
            }}
          >
            Thêm {extraPlayers} Dân làng
          </Button>
        )}
      </p>

      {TEAMS.map(({ team, label, dot }) => (
        <div key={team} className="flex flex-col gap-2">
          <h3 className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <span className={cn('size-2 rounded-full', dot)} aria-hidden /> {label}
          </h3>
          <ul className={compact ? 'grid grid-cols-2 gap-2' : CARD_GRID}>
            {ROLES.filter((r) => r.team === team).map(({ role, label: name, unique }) => {
              const n = count(value, role)
              const wolf = team === TEAM.WOLF
              return (
                <li
                  key={role}
                  role="group"
                  aria-label={`${name}, ${String(n)} người`}
                  className={cn(
                    'flex min-h-18 flex-row items-center gap-3 rounded-card border bg-linear-to-b to-card p-3.5 transition-[opacity,border-color] duration-(--dur-base) min-[480px]:min-h-33 min-[480px]:flex-col min-[480px]:items-start min-[480px]:justify-between',
                    wolf ? 'from-wolf/8' : 'from-village/8',
                    n > 0
                      ? wolf
                        ? 'border-wolf/45'
                        : 'border-village/45'
                      : 'border-border opacity-70',
                    compact && 'min-h-28 flex-col items-start justify-between',
                  )}
                >
                  <div
                    className={cn(
                      'flex min-w-0 flex-1 items-center gap-3 min-[480px]:w-full min-[480px]:flex-col min-[480px]:items-start min-[480px]:gap-2',
                      compact && 'w-full flex-none items-start gap-2',
                    )}
                  >
                    <RoleBadge role={role} on={n > 0} />
                    <div className="min-w-0 min-[480px]:w-full">
                      {compact ? (
                        <button
                          type="button"
                          id={`role-${role}`}
                          aria-expanded={open === role}
                          className="block min-h-11 text-left font-display font-semibold"
                          onClick={() => {
                            setOpen(open === role ? null : role)
                          }}
                        >
                          {name}
                        </button>
                      ) : (
                        <span id={`role-${role}`} className="block font-display font-semibold">
                          {name}
                        </span>
                      )}
                      {(!compact || open === role) && (
                        <span className="line-clamp-2 text-xs text-muted-foreground">
                          {ROLE_BLURB[role]}
                        </span>
                      )}
                    </div>
                  </div>
                  {!onChange ? (
                    <span className="text-lg font-semibold" aria-label={`${name}: ${String(n)}`}>
                      {n}
                    </span>
                  ) : unique ? (
                    <Switch
                      aria-labelledby={`role-${role}`}
                      checked={n > 0}
                      disabled={n === 0 && room === 0}
                      onCheckedChange={(on) => {
                        set(role, on ? 1 : 0)
                      }}
                    />
                  ) : (
                    <Stepper
                      label={name}
                      value={n}
                      min={1}
                      max={n + room}
                      onChange={(next) => {
                        set(role, next)
                      }}
                    />
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </section>
  )
}
