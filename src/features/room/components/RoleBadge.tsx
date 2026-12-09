import type { ComponentType, CSSProperties, SVGProps } from 'react'
import { cn } from '@/lib/utils'
import type { Role } from '../api'
import { ROLE_BY_ID } from '../lib/roles'
import { TEAM } from '@/lib/constants'

type Icon = ComponentType<SVGProps<SVGSVGElement>>

// The crystal ball is drawn here (docs/design/assets/role-icons.svg); wolf, cursed wolf and mute use the art in RoleArt.

/**
 * Art kept as files in public/icons/roles. Drawn as a mask over `currentColor` so the badge still
 * sets the colour (an <img> would ignore it).
 */
const fileIcon =
  (name: string): Icon =>
  ({ className }) => {
    const url = `url(/icons/roles/${name}.svg)`
    return (
      <span
        className={cn('bg-current', className)}
        style={{
          WebkitMaskImage: url,
          maskImage: url,
          WebkitMaskRepeat: 'no-repeat',
          maskRepeat: 'no-repeat',
          WebkitMaskPosition: 'center',
          maskPosition: 'center',
          WebkitMaskSize: 'contain',
          maskSize: 'contain',
        }}
      />
    )
  }

const ROLE_ICON: Record<Role, Icon> = {
  WEREWOLF: fileIcon('wolf'),
  CURSED_WOLF: fileIcon('cursed'),
  VILLAGER: fileIcon('villager'),
  SEER: fileIcon('crystal-ball'),
  BODYGUARD: fileIcon('shield'),
  WITCH: fileIcon('flask-conical'),
  HUNTER: fileIcon('crosshair'),
  SILENCER: fileIcon('mute'),
  MINION: fileIcon('mask'),
}

/** The role's icon alone, drawn in `currentColor`. */
export function RoleIcon({ role, className }: { role: Role; className?: string }) {
  const Icon = ROLE_ICON[role]
  return <Icon className={className} />
}

/** Round team-coloured badge; `on` lights it, off is a dashed, unlit ring. Decorative: the name sits beside it. */
export function RoleBadge({
  role,
  on = true,
  className,
  style,
}: {
  role: Role
  on?: boolean
  className?: string
  style?: CSSProperties
}) {
  const Icon = ROLE_ICON[role]
  const wolf = ROLE_BY_ID[role].team === TEAM.WOLF
  const team = wolf ? 'var(--wolf)' : 'var(--village)'
  return (
    <span
      aria-hidden
      style={{
        ...(on && {
          boxShadow: `0 0 0 4px color-mix(in oklab, ${team} 18%, transparent), 0 0 24px color-mix(in oklab, ${team} 35%, transparent)`,
        }),
        ...style,
      }}
      className={cn(
        'inline-flex size-12 shrink-0 items-center justify-center rounded-full transition-[background-color,box-shadow,color] duration-(--dur-base) lg:size-14',
        on
          ? cn(
              'border-[1.5px] border-solid',
              wolf
                ? 'border-wolf/70 bg-wolf-surface text-wolf'
                : 'border-village/70 bg-village-surface text-village',
            )
          : 'border-[1.5px] border-dashed border-muted-foreground bg-secondary text-muted-foreground',
        className,
      )}
    >
      <Icon className="size-7 lg:size-8" />
    </span>
  )
}
