import { useMutation } from '@tanstack/react-query'
import { useState, type SubmitEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { loginAsGuest } from '../api'
import { ErrorText } from '@/components/error-text'

const NAME_MIN = 2
const NAME_MAX = 24 // REST.md: displayName 2–24 chars

export function GuestForm({ onDone }: { onDone?: () => void }) {
  const [name, setName] = useState('')
  const [nameError, setNameError] = useState<string | null>(null)
  const login = useMutation({ mutationFn: loginAsGuest, onSuccess: () => onDone?.() })

  function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    const displayName = name.trim()
    if (displayName.length < NAME_MIN || displayName.length > NAME_MAX) {
      setNameError(`Tên cần từ ${String(NAME_MIN)} đến ${String(NAME_MAX)} ký tự.`)
      return
    }
    login.mutate(displayName)
  }

  const error = nameError ?? (login.isError ? 'Không vào được, thử lại sau nhé.' : null)

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-2">
      <Label htmlFor="guest-name">Tên hiển thị</Label>
      <Input
        id="guest-name"
        value={name}
        maxLength={NAME_MAX}
        onChange={(e) => {
          setName(e.target.value)
          setNameError(null)
        }}
        aria-invalid={error !== null}
        aria-describedby={error ? 'guest-name-error' : undefined}
        className="h-11 bg-background"
      />
      {error && <ErrorText id="guest-name-error">{error}</ErrorText>}
      <Button type="submit" className="h-11" disabled={login.isPending}>
        Chơi với tư cách khách
      </Button>
    </form>
  )
}
