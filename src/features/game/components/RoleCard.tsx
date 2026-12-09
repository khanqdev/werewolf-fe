import { Eye, Moon, Sparkle } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Role } from '@/features/room/api'
import { RoleIcon } from '@/features/room/components/RoleBadge'
import { ROLE_BY_ID } from '@/features/room/lib/roles'
import { cn } from '@/lib/utils'
import { CARD_BACK, CORNERS } from '../lib/card-styles'
import { ROLE_CARD } from '../lib/role-cards'

export type RoleCardSide = 'sealed' | 'front' | 'back'

/** `**x**` → gold bold. */
const emphasize = (text: string) =>
  text.split('**').map((part, i) =>
    i % 2 ? (
      <b key={i} className="font-semibold text-(--rc-gold)">
        {part}
      </b>
    ) : (
      part
    ),
  )

const FACE = cn(
  'relative flex min-h-max flex-col items-center overflow-hidden rounded-card [grid-area:1/1] border border-[var(--rc-frame)] p-2.5 text-[var(--rc-text)] shadow-[0_18px_40px_rgb(0_0_0/0.6)] backface-hidden',
  'bg-[radial-gradient(120%_70%_at_50%_0,var(--rc-bg-2)_0,var(--rc-bg)_60%)]',
  'motion-reduce:transition-opacity motion-reduce:duration-(--dur-flip-reduced)',
  CORNERS,
)

function Name({ label }: { label: string }) {
  return (
    <>
      <h3
        className={cn(
          'font-display leading-tight font-bold text-(--rc-gold) uppercase',
          label.length > 10 ? 'text-[19px] tracking-[0.08em]' : 'text-[26px] tracking-[0.16em]',
        )}
      >
        {label}
      </h3>
      {/* Divider with a gold diamond in the middle. */}
      <div
        aria-hidden
        className="relative my-0.5 h-2.25 w-[70%] bg-[linear-gradient(90deg,transparent,var(--rc-frame)_40%,transparent)] bg-size-[100%_1px] bg-center bg-no-repeat after:absolute after:top-1/2 after:left-1/2 after:size-1.5 after:-translate-1/2 after:rotate-45 after:bg-(--rc-gold) after:content-['']"
      />
    </>
  )
}

function Section({ icon, title, children }: { icon: ReactNode; title: string; children: string }) {
  return (
    <div className="mt-2 w-full rounded-lg border border-(--rc-section-border) bg-(--rc-section-bg) px-3 py-2">
      <h4 className="text-(--rc-gold)] mb-1 flex items-center gap-1.5 text-[10.5px] tracking-widest uppercase [&_svg]:size-3.25">
        {icon}
        {title}
      </h4>
      <p className="text-[clamp(11px,3.75cqw,12px)] leading-normal">{emphasize(children)}</p>
    </div>
  )
}

/** Moon scene with the role's icon as a silhouette (design preview `.rc__art`). */
function Art({ role }: { role: Role }) {
  return (
    <div
      aria-hidden
      className="relative w-full flex-[0_0_62%] overflow-hidden rounded-lg border border-(--rc-frame) bg-[radial-gradient(75%_75%_at_50%_38%,var(--rc-bg-2),var(--rc-bg))]"
    >
      <div className="absolute top-[8%] left-1/2 aspect-square w-[80%] -translate-x-1/2 rounded-full bg-(--rc-gold) shadow-[0_0_48px_color-mix(in_oklab,var(--rc-gold)_45%,transparent)]" />
      <RoleIcon
        role={role}
        className="absolute top-[20%] left-1/2 block aspect-square w-[52%] -translate-x-1/2 text-(--rc-bg)"
      />
    </div>
  )
}

/**
 * Design role card (docs/design/assets/role-card-preview.html): sealed cover, front (art, name,
 * line), back (faction, night skill, win, tactic). Faces are only rendered while unsealed, so a
 * sealed card never has the role in the page. Tapping cycles sealed → front ⇄ back.
 */
export function RoleCard({
  role,
  side,
  onTap,
  className,
}: {
  role: Role
  side: RoleCardSide
  onTap: () => void
  className?: string
}) {
  const { label } = ROLE_BY_ID[role]
  const text = ROLE_CARD[role]
  const back = side === 'back'

  return (
    // A div, not <button>: the faces hold headings and sections, which a button may not contain.
    <div
      role="button"
      tabIndex={0}
      onClick={onTap}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onTap()
        }
      }}
      aria-pressed={back}
      aria-label={
        side === 'sealed'
          ? 'Thẻ vai đang úp. Nhấn để mở'
          : `Thẻ ${label}, ${back ? 'mặt sau' : 'mặt trước'}. Nhấn để lật`
      }
      className={cn(
        '@container relative grid aspect-5/7 w-full max-w-80 cursor-pointer rounded-card text-left perspective-distant focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-(--rc-gold)',
        className,
      )}
    >
      {side !== 'sealed' && (
        <div
          className={cn(
            // Both faces share one grid cell, so the card grows to fit the longer face instead of scrolling.
            'grid min-h-full transition-transform duration-(--dur-flip) ease-(--ease-standard) transform-3d motion-reduce:transition-none',
            back && 'rotate-y-180 motion-reduce:rotate-y-0',
          )}
        >
          <section aria-hidden={back} className={cn(FACE, back && 'motion-reduce:opacity-0')}>
            <Art role={role} />
            <Name label={label} />
            <p className="px-2 text-center text-[13px] leading-[1.45] text-balance">{text.line}</p>
            <span className="mt-auto pt-1.5 text-[10px] tracking-[0.16em] text-(--rc-gold-dim) uppercase">
              Chạm để lật
            </span>
          </section>
          <section
            aria-hidden={!back}
            className={cn(
              FACE,
              'rotate-y-180 px-4 pt-[18px] pb-3 motion-reduce:rotate-y-0',
              !back && 'motion-reduce:opacity-0',
            )}
          >
            <Name label={label} />
            <Section icon={<Moon aria-hidden />} title="Kỹ năng ban đêm">
              {text.night}
            </Section>
            <Section icon={<Sparkle aria-hidden />} title="Điều kiện thắng">
              {text.win}
            </Section>
            <Section icon={<Eye aria-hidden />} title="Chiến thuật cơ bản">
              {text.tactic}
            </Section>
          </section>
        </div>
      )}
      <div
        aria-hidden={side !== 'sealed'}
        className={cn(
          CARD_BACK,
          'absolute inset-0 z-[2] grid place-content-center gap-2.5 text-center transition-[opacity,transform] duration-(--dur-base) ease-(--ease-standard) motion-reduce:transform-none motion-reduce:duration-(--dur-flip-reduced)',
          side !== 'sealed' && 'pointer-events-none scale-[1.03] opacity-0',
        )}
      >
        <Moon aria-hidden className="mx-auto size-[72px]" />
        <span className="text-[11px] tracking-[0.2em] uppercase">Chạm để mở vai</span>
      </div>
    </div>
  )
}
