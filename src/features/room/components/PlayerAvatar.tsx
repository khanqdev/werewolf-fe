import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { cn } from '@/lib/utils'

export const DEFAULT_AVATAR = '/avatars/default.png'

/** Design S4: the default image shows while loading and when the photo fails, never initials. */
export function PlayerAvatar({
  name,
  url,
  className,
}: {
  name: string
  url: string
  className?: string
}) {
  return (
    <Avatar className={cn('size-12 border border-border', className)}>
      <AvatarImage src={url} alt={`Ảnh của ${name}`} referrerPolicy="no-referrer" loading="lazy" />
      <AvatarFallback render={<img src={DEFAULT_AVATAR} alt={`Ảnh của ${name}`} />} />
    </Avatar>
  )
}
