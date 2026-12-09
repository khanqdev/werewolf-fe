import { useState, type SubmitEvent } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { parseRoomInput } from '../lib/parse-room-input'
import { ErrorText } from '@/components/error-text'

const ERROR_MESSAGES = {
  INVALID: 'Mã hoặc link không hợp lệ.',
  FOREIGN_LINK: 'Link không thuộc ứng dụng.',
}

export function JoinRoomForm() {
  const navigate = useNavigate()
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)

  function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    const result = parseRoomInput(value)
    if ('error' in result) {
      setError(ERROR_MESSAGES[result.error])
      return
    }
    void navigate(`/r/${result.code}`)
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex w-full max-w-md flex-col gap-2">
      <Label htmlFor="room-input">Mã phòng hoặc link mời</Label>
      <div className="flex gap-2 max-md:flex-col">
        <Input
          id="room-input"
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            setError(null)
          }}
          placeholder="Nhập mã phòng hoặc dán link mời"
          aria-invalid={error !== null}
          aria-describedby={error ? 'room-input-error' : undefined}
          className="h-11 bg-card"
        />
        <Button type="submit" className="h-11">
          Vào phòng
        </Button>
      </div>
      {error && <ErrorText id="room-input-error">{error}</ErrorText>}
    </form>
  )
}
