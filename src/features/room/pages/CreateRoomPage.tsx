import { useMutation } from '@tanstack/react-query'
import { AlertCircle, ArrowLeft } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { createRoom, updateSettings } from '../api'
import { roomSizeFor } from '../lib/roles'
import { GlassPanel, MysticBackdrop } from '../components/MysticBackdrop'
import { PasswordInput } from '../components/PasswordInput'
import { RoleMoon } from '../components/RoleMoon'
import { useRoomStore } from '../room-store'
import { NARRATOR_MODE } from '@/lib/constants'

// Design S1 asks 3–30; BE accepts 1–40, so the stricter FE rule always passes.
const NAME_MIN = 3
const NAME_MAX = 30
const PASSWORD_MIN = 4
const PASSWORD_MAX = 32

/**
 * Step 1 of creating a room (Kam 03/12): name and optional password only. The host then lands in
 * the lobby, which is the role-assignment screen where they wait for players and start.
 */
export function CreateRoomPage() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [touched, setTouched] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  const trimmed = name.trim()
  const nameError =
    trimmed.length < NAME_MIN ? `Tên phòng cần ${String(NAME_MIN)}–${String(NAME_MAX)} ký tự` : null
  const passwordError =
    password && password.length < PASSWORD_MIN
      ? `Mật khẩu cần ${String(PASSWORD_MIN)}–${String(PASSWORD_MAX)} ký tự`
      : null
  const valid = !nameError && !passwordError

  const create = useMutation({
    mutationFn: async () => {
      const room = await createRoom({ name: trimmed, ...(password && { password }) })
      // Design S1b: the room fills at the card total; BE defaults (12 seats, 8 cards) differ.
      const size = roomSizeFor(
        room.settings.roleCounts,
        1,
        room.settings.narrator.mode !== NARRATOR_MODE.AUTO,
      )
      return size === room.maxPlayers ? room : updateSettings(room.code, { maxPlayers: size })
    },
    onSuccess: (room) => {
      useRoomStore.getState().setRoom(room)
      void navigate(`/r/${room.code}`)
    },
  })

  const submit = () => {
    setTouched(true)
    if (create.isPending) return
    if (valid) {
      create.mutate()
      return
    }
    // Button stays clickable (aria-disabled): take the user to the first problem.
    const first = nameError ? nameRef.current : passwordRef.current
    first?.focus()
  }

  return (
    <MysticBackdrop>
      <main className="mx-auto flex min-h-svh max-w-6xl flex-col lg:grid lg:grid-cols-2 lg:items-center lg:gap-10 lg:px-8">
        <div className="flex flex-col lg:col-start-1 lg:row-start-1 lg:self-stretch">
          <header className="flex items-center gap-3 p-4 lg:px-0">
            <Button
              render={<Link to="/" aria-label="Về trang chủ" />}
              variant="ghost"
              size="icon"
              className="size-11"
            >
              <ArrowLeft aria-hidden />
            </Button>
          </header>
          <RoleMoon className="mx-auto w-[120px] sm:w-[200px] lg:my-auto lg:w-[min(420px,100%)]" />
        </div>

        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
          className="flex flex-1 flex-col lg:col-start-2 lg:row-start-1 lg:flex-none"
        >
          <div className="mx-auto flex w-full max-w-[440px] flex-1 flex-col gap-5 px-4 pb-4 lg:px-0">
            <h1 className="pt-4 text-center font-display text-2xl font-bold sm:text-3xl lg:text-left lg:text-[2rem]">
              Tạo phòng
            </h1>
            <GlassPanel className="flex flex-col gap-5 p-5">
              <div className="flex flex-col gap-2">
                <div className="flex justify-between">
                  <Label htmlFor="room-name">Tên phòng *</Label>
                  <span className="text-xs text-muted-foreground" aria-hidden>
                    {trimmed.length}/{NAME_MAX}
                  </span>
                </div>
                <Input
                  id="room-name"
                  ref={nameRef}
                  value={name}
                  maxLength={NAME_MAX}
                  required
                  aria-invalid={touched && !!nameError}
                  aria-describedby={touched && nameError ? 'room-name-error' : undefined}
                  onChange={(e) => {
                    setName(e.target.value)
                  }}
                  onBlur={() => {
                    if (name) setTouched(true)
                  }}
                  placeholder="Làng Sói Đêm Rằm"
                  className="h-12 bg-input/40"
                />
                {touched && nameError && (
                  <p
                    id="room-name-error"
                    className="flex items-center gap-1.5 text-sm text-destructive"
                  >
                    <AlertCircle className="size-4 shrink-0" aria-hidden /> {nameError}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="room-password">Mật khẩu (không bắt buộc)</Label>
                <PasswordInput
                  id="room-password"
                  ref={passwordRef}
                  value={password}
                  maxLength={PASSWORD_MAX}
                  aria-invalid={!!passwordError}
                  aria-describedby="room-password-hint"
                  onChange={(e) => {
                    setPassword(e.target.value)
                  }}
                />
                <p
                  id="room-password-hint"
                  className={
                    passwordError ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'
                  }
                >
                  {passwordError ?? 'Để trống thì ai có link cũng vào được.'}
                </p>
              </div>
            </GlassPanel>
          </div>

          <footer className="sticky bottom-0 mx-auto flex w-full max-w-[440px] flex-col gap-2 border-t border-border bg-background/90 p-4 backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:backdrop-blur-none lg:px-0">
            {create.isError && (
              <p role="alert" className="text-sm text-destructive">
                Không tạo được phòng. Thử lại sau nhé.
              </p>
            )}
            <Button
              type="submit"
              aria-disabled={!valid || create.isPending}
              className="h-12 shadow-[0_0_28px_color-mix(in_oklab,var(--primary)_28%,transparent)] aria-disabled:bg-[color-mix(in_oklab,var(--primary)_30%,var(--card))] aria-disabled:text-foreground aria-disabled:shadow-none"
            >
              Tiếp tục: Phân vai
            </Button>
          </footer>
        </form>
      </main>
    </MysticBackdrop>
  )
}
