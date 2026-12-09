import { Mic, MicOff, Volume2, WifiOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { useVoice } from './use-voice'
import type { VoiceRules } from './voice-rules'
import { MIC_ERROR, VOICE_STATUS } from '@/lib/constants'

type Voice = ReturnType<typeof useVoice>

/** Mic toggle plus one line saying why it is locked or what is wrong (never colour alone). */
export function VoiceBar({ voice, rules }: { voice: Voice; rules: VoiceRules }) {
  const { status, micOn, micError } = voice
  const locked = rules.speakIn === null || !voice.canPublish
  const unavailable = status === VOICE_STATUS.unavailable

  let note: string | null = null
  if (unavailable) note = 'Chưa có voice, bạn vẫn chơi và chat bình thường'
  else if (status === VOICE_STATUS.disconnected) note = 'Mất kết nối voice'
  else if (status === VOICE_STATUS.reconnecting) note = 'Đang nối lại voice…'
  else if (status === VOICE_STATUS.connecting) note = 'Đang kết nối voice…'
  else if (micError === MIC_ERROR.denied)
    note = 'Trình duyệt đang chặn micro. Cho phép micro trong cài đặt trang rồi bấm lại.'
  else if (micError === MIC_ERROR.noDevice) note = 'Không tìm thấy micro'
  else if (locked) note = rules.reason ?? 'Mic đang bị khoá'

  const Icon = micOn ? Mic : MicOff
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant={micOn ? 'default' : 'outline'}
        className="h-11"
        disabled={unavailable || status === VOICE_STATUS.connecting}
        aria-disabled={locked || undefined}
        aria-pressed={micOn}
        aria-label={micOn ? 'Tắt mic' : 'Bật mic'}
        onClick={() => {
          if (!locked) voice.toggleMic()
        }}
      >
        <Icon aria-hidden /> {micOn ? 'Đang bật mic' : 'Mic tắt'}
      </Button>
      {voice.audioBlocked && (
        <Button type="button" variant="outline" className="h-11" onClick={voice.enableAudio}>
          <Volume2 aria-hidden /> Bật âm thanh
        </Button>
      )}
      {status === VOICE_STATUS.disconnected && (
        <Button type="button" variant="outline" className="h-11" onClick={voice.retry}>
          <WifiOff aria-hidden /> Kết nối lại
        </Button>
      )}
      {note && (
        <p role="status" className="text-sm text-muted-foreground">
          {note}
        </p>
      )}
    </div>
  )
}
