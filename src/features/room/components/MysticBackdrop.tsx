import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Page ground for the create-room and role-assignment screens: the phase glow plus two thin
 * concentric moon rings above the fold (docs/design/screens/create-room.md). Static, no image.
 */
export function MysticBackdrop({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('relative isolate min-h-svh overflow-hidden', className)}>
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0" style={{ background: 'var(--phase-glow)' }} />
        {[1100, 1700].map((size) => (
          <div
            key={size}
            className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-(--rc-frame) opacity-[0.12]"
            style={{ width: size, height: size }}
          />
        ))}
      </div>
      {children}
    </div>
  )
}

// Two gold ticks, top-left and bottom-right (create-room-preview.html `.glass::before/::after`).
const CORNERS = [
  'top-1.5 left-1.5 border-t border-l',
  'right-1.5 bottom-1.5 border-r border-b',
] as const

/** Frosted panel with gold corner arcs, the same frame language as the role card. */
export function GlassPanel({
  children,
  className,
  as: Tag = 'section',
  plain,
  ...rest
}: {
  children: ReactNode
  className?: string
  as?: 'section' | 'aside'
  /** No frame of its own: the caller adds it at the breakpoints where it wants one (a fixed child cannot live inside backdrop-filter). */
  plain?: boolean
} & React.HTMLAttributes<HTMLElement>) {
  return (
    <Tag
      {...rest}
      className={cn(
        'relative',
        !plain &&
          'rounded-card border border-border bg-card supports-backdrop-filter:bg-[color-mix(in_oklab,var(--card)_72%,transparent)] supports-backdrop-filter:backdrop-blur-md',
        className,
      )}
    >
      {CORNERS.map((c) => (
        <span
          key={c}
          aria-hidden
          className={cn(
            'pointer-events-none absolute size-2.5 border-(--rc-frame)',
            plain && 'max-lg:hidden',
            c,
          )}
        />
      ))}
      {children}
    </Tag>
  )
}
