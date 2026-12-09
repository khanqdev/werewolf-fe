import { cn } from '@/lib/utils'

/** Gold corner ticks inside the frame (design preview `.rc__face::after`). */
export const CORNERS =
  "after:pointer-events-none after:absolute after:inset-1.5 after:rounded-lg after:opacity-70 after:content-[''] after:[background:linear-gradient(var(--rc-gold),var(--rc-gold))_top_left/10px_1px_no-repeat,linear-gradient(var(--rc-gold),var(--rc-gold))_top_left/1px_10px_no-repeat,linear-gradient(var(--rc-gold),var(--rc-gold))_top_right/10px_1px_no-repeat,linear-gradient(var(--rc-gold),var(--rc-gold))_top_right/1px_10px_no-repeat,linear-gradient(var(--rc-gold),var(--rc-gold))_bottom_left/10px_1px_no-repeat,linear-gradient(var(--rc-gold),var(--rc-gold))_bottom_left/1px_10px_no-repeat,linear-gradient(var(--rc-gold),var(--rc-gold))_bottom_right/10px_1px_no-repeat,linear-gradient(var(--rc-gold),var(--rc-gold))_bottom_right/1px_10px_no-repeat]"

/** Face-down card look, shared with the face-down cards on the table. */
export const CARD_BACK = cn(
  'relative overflow-hidden rounded-card border border-(--rc-frame) text-(--rc-gold)',
  'bg-[radial-gradient(circle_at_50%_38%,var(--rc-bg-2)_0,var(--rc-bg)_70%)]',
  CORNERS,
)
