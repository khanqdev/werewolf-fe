import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

/** Full-page notice with one way out, for "not found" and "cannot join" states. */
export function CenteredMessage({
  children,
  to,
  action,
}: {
  children: ReactNode
  to: string
  action: string
}) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
      {children}
      <Button render={<Link to={to} />} variant="outline" className="h-11">
        {action}
      </Button>
    </main>
  )
}
