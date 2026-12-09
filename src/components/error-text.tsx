import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** Inline error line announced to screen readers (role="alert"). */
export function ErrorText({
  as: Tag = 'p',
  className,
  ...props
}: ComponentProps<'p'> & { as?: 'p' | 'span' }) {
  return <Tag role="alert" className={cn('text-sm text-destructive', className)} {...props} />
}
