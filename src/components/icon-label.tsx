import type { ComponentProps, ComponentType } from 'react'
import { cn } from '@/lib/utils'

/** Small icon followed by text on one line; the icon is decorative. */
export function IconLabel({
  icon: Icon,
  iconClassName = 'size-3',
  className,
  children,
  ...props
}: {
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
  iconClassName?: string
} & ComponentProps<'span'>) {
  return (
    <span className={cn('inline-flex items-center gap-1', className)} {...props}>
      <Icon className={iconClassName} aria-hidden /> {children}
    </span>
  )
}
