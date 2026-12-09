import { SendHorizontal } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useRoomStore } from '../room-store'
import { ErrorText } from '@/components/error-text'

export const CHAT_MAX = 200
const THROTTLE_MS = 1000

const CHAT_ERRORS: Record<string, string> = {
  PLAYER_SILENCED: 'Bạn bị câm lặng, không thể chat.',
  CHAT_NOT_ALLOWED: 'Bạn chưa chat được lúc này.',
}

/**
 * A chat channel (design S2 DayChat): room chat by default, or the wolf/spectator channels in a game.
 * With `disabledReason` the box is locked and says why (night, silenced, dead...). The server
 * still enforces who may chat.
 */
export function ChatPanel({
  players,
  send,
  messages: given,
  title = 'Chat',
  disabledReason,
  placeholder = 'Nhắn cho cả phòng…',
}: {
  players: { id: string; displayName: string }[]
  send: (text: string) => boolean
  messages?: { id: string; fromId: string; text: string }[]
  title?: string
  disabledReason?: string | null
  placeholder?: string
}) {
  const roomChat = useRoomStore((s) => s.chat)
  const messages = given ?? roomChat
  const actionError = useRoomStore((s) => s.actionError)
  const errorId = useId()
  const [text, setText] = useState('')
  const [offline, setOffline] = useState(false)
  const lastSent = useRef(0)
  const listRef = useRef<HTMLOListElement>(null)
  const byId = new Map(players.map((p) => [p.id, p]))

  useEffect(() => {
    const list = listRef.current
    if (list) list.scrollTop = list.scrollHeight
  }, [messages.length])

  const error =
    (actionError && CHAT_ERRORS[actionError.code]) ||
    (offline ? 'Mất kết nối, chưa gửi được tin.' : null)

  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h2 className="font-display text-lg font-semibold">{title}</h2>
      <ol
        ref={listRef}
        aria-live="polite"
        className="flex max-h-64 min-h-16 flex-col gap-2 overflow-y-auto rounded-card border border-border bg-card p-3"
      >
        {messages.length === 0 && (
          <li className="text-sm text-muted-foreground">Chưa có tin nhắn nào.</li>
        )}
        {messages.map((m) => {
          const from = byId.get(m.fromId)
          return (
            <li key={m.id} className="text-sm">
              <p className="wrap-break-words min-w-0">
                <span className="font-semibold">{from?.displayName ?? 'Người đã rời'}: </span>
                {m.text}
              </p>
            </li>
          )
        })}
      </ol>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          const trimmed = text.trim()
          const now = Date.now()
          if (disabledReason || !trimmed || now - lastSent.current < THROTTLE_MS) return
          useRoomStore.getState().setActionError(null)
          const sent = send(trimmed)
          setOffline(!sent)
          if (!sent) return
          lastSent.current = now
          setText('')
        }}
      >
        <Input
          aria-label={`Tin nhắn ${title.toLowerCase()}`}
          value={text}
          maxLength={CHAT_MAX}
          disabled={!!disabledReason}
          placeholder={disabledReason ?? placeholder}
          aria-describedby={error ? errorId : undefined}
          onChange={(e) => {
            setText(e.target.value)
          }}
          className="h-11 disabled:bg-silenced-surface disabled:opacity-100"
        />
        <Button
          type="submit"
          size="icon"
          aria-label="Gửi"
          aria-disabled={!!disabledReason}
          className="size-11 shrink-0 aria-disabled:opacity-50"
        >
          <SendHorizontal aria-hidden />
        </Button>
      </form>
      {error && <ErrorText id={errorId}>{error}</ErrorText>}
    </section>
  )
}
