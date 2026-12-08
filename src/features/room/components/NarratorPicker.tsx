import { useState } from 'react'
import { Check, ChevronsUpDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import type { Narrator, Player } from '../api'

/** Option value: 'AUTO', 'RANDOM' or a player id (mode PLAYER). */
const toValue = (n: Narrator) => (n.mode === 'PLAYER' ? (n.playerId ?? '') : n.mode)
const toNarrator = (value: string): Narrator =>
  value === 'AUTO' || value === 'RANDOM'
    ? { mode: value, playerId: null }
    : { mode: 'PLAYER', playerId: value }

export function NarratorPicker({
  players,
  value,
  disabled,
  compact = false,
  onChange,
}: {
  players: Player[]
  value: Narrator
  disabled?: boolean
  /** Short labels, for the one-row bottom bar on small screens. */
  compact?: boolean
  onChange: (value: Narrator) => void
}) {
  const [open, setOpen] = useState(false)
  const options = [
    { value: 'AUTO', label: compact ? 'Tự động' : 'Tự động (hệ thống dẫn bằng chữ)' },
    { value: 'RANDOM', label: compact ? 'Bốc thăm' : 'Bốc thăm ngẫu nhiên' },
    ...players.map((p) => ({ value: p.id, label: p.displayName })),
  ]
  const current = toValue(value)
  const currentLabel = options.find((o) => o.value === current)?.label ?? 'Chọn…'

  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor="narrator">{compact ? 'Người dẫn' : 'Quản trò'}</Label>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id="narrator"
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            disabled={disabled}
            className="h-11 w-full justify-between bg-card font-normal"
          >
            <span className="truncate">{currentLabel}</span>
            <ChevronsUpDown className="size-4 shrink-0 opacity-50" aria-hidden />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-(--radix-popover-trigger-width) min-w-52">
          <Command>
            <CommandInput placeholder="Tìm người chơi…" aria-label="Tìm người dẫn" />
            <CommandList>
              <CommandEmpty>Không thấy ai.</CommandEmpty>
              <CommandGroup>
                {options.map((o) => (
                  <CommandItem
                    key={o.value}
                    value={o.label}
                    onSelect={() => {
                      onChange(toNarrator(o.value))
                      setOpen(false)
                    }}
                  >
                    <span className="truncate">{o.label}</span>
                    <Check
                      className={cn(
                        'ml-auto size-4',
                        o.value === current ? 'opacity-100' : 'opacity-0',
                      )}
                      aria-hidden
                    />
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  )
}
