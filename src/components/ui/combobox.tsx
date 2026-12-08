import { Combobox as ComboboxPrimitive } from '@base-ui/react/combobox'
import { Check, ChevronsUpDown, Search } from 'lucide-react'
import { cn } from '@/lib/utils'

export type ComboboxOption = { value: string; label: string }

/**
 * Single-select dropdown with search, replaces the native select. The trigger is a 44px button
 * showing the selected label; the popup has a search box and the options.
 */
function Combobox({
  options,
  value,
  onValueChange,
  id,
  disabled,
  className,
  searchLabel = 'Tìm',
  searchPlaceholder = 'Tìm…',
  emptyText = 'Không có kết quả.',
  placeholder = 'Chọn…',
}: {
  options: ComboboxOption[]
  value: string
  onValueChange: (value: string) => void
  id?: string
  disabled?: boolean
  className?: string
  searchLabel?: string
  searchPlaceholder?: string
  emptyText?: string
  placeholder?: string
}) {
  const selected = options.find((o) => o.value === value) ?? null
  return (
    <ComboboxPrimitive.Root
      items={options}
      value={selected}
      onValueChange={(o) => {
        if (o) onValueChange(o.value)
      }}
      isItemEqualToValue={(a, b) => a.value === b.value}
      disabled={disabled}
    >
      <ComboboxPrimitive.Trigger
        id={id}
        data-slot="combobox-trigger"
        className={cn(
          'flex h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-md border border-input bg-card px-3 text-left text-sm font-normal shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50',
          className,
        )}
      >
        <span className="truncate">{selected?.label ?? placeholder}</span>
        <ChevronsUpDown className="size-4 shrink-0 opacity-50" aria-hidden />
      </ComboboxPrimitive.Trigger>
      <ComboboxPrimitive.Portal>
        <ComboboxPrimitive.Positioner sideOffset={4} align="start" className="z-50">
          <ComboboxPrimitive.Popup
            data-slot="combobox-popup"
            className="w-(--anchor-width) min-w-52 overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md outline-hidden"
          >
            <div className="flex h-11 items-center gap-2 border-b px-3">
              <Search className="size-4 shrink-0 opacity-50" aria-hidden />
              <ComboboxPrimitive.Input
                aria-label={searchLabel}
                placeholder={searchPlaceholder}
                className="flex h-10 w-full bg-transparent text-sm outline-hidden placeholder:text-muted-foreground"
              />
            </div>
            <ComboboxPrimitive.Empty className="py-6 text-center text-sm empty:hidden">
              {emptyText}
            </ComboboxPrimitive.Empty>
            <ComboboxPrimitive.List className="max-h-64 overflow-x-hidden overflow-y-auto p-1">
              {(o: ComboboxOption) => (
                <ComboboxPrimitive.Item
                  key={o.value}
                  value={o}
                  className="relative flex min-h-11 cursor-default items-center gap-2 rounded-sm px-2 text-sm outline-hidden select-none data-[disabled]:opacity-50 data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground"
                >
                  <span className="truncate">{o.label}</span>
                  <ComboboxPrimitive.ItemIndicator className="ml-auto">
                    <Check className="size-4" aria-hidden />
                  </ComboboxPrimitive.ItemIndicator>
                </ComboboxPrimitive.Item>
              )}
            </ComboboxPrimitive.List>
          </ComboboxPrimitive.Popup>
        </ComboboxPrimitive.Positioner>
      </ComboboxPrimitive.Portal>
    </ComboboxPrimitive.Root>
  )
}

export { Combobox }
