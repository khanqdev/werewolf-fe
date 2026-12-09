import { useQuery } from '@tanstack/react-query'
import { ConnectionState, Room, RoomEvent, Track } from 'livekit-client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getRtcToken } from '@/features/room/api'
import { ApiError } from '@/lib/api'
import type { VoiceRules } from './voice-rules'
import {
  MIC_ERROR,
  VOICE_CHANNEL,
  VOICE_STATUS,
  type MicError,
  type VoiceChannel,
  type VoiceStatus,
} from '@/lib/constants'

export type { MicError, VoiceStatus }

const CHANNELS: VoiceChannel[] = [VOICE_CHANNEL.main, VOICE_CHANNEL.wolves]

const setMuted = (els: Set<HTMLMediaElement>, muted: boolean) => {
  for (const el of els) el.muted = muted
}

/**
 * Audio-only LiveKit voice for a running game. Tokens come from the backend (never keys in the FE).
 * `tokenKey` changes when the member's token must be re-issued (game start, new role): ADR-0006.
 * The server owns who may publish/subscribe; `rules` only keeps the UI honest and stops local
 * playback of channels this viewer should not hear.
 */
export function useVoice(code: string, active: boolean, tokenKey: string, rules: VoiceRules) {
  const [attempt, setAttempt] = useState(0)
  const token = useQuery({
    queryKey: ['rtc-token', code, tokenKey, attempt],
    queryFn: () => getRtcToken(code),
    enabled: active,
    retry: false,
    staleTime: Infinity,
  })
  const [state, setState] = useState<ConnectionState | null>(null)
  const [speaking, setSpeaking] = useState<ReadonlySet<string>>(new Set())
  const [micsOn, setMicsOn] = useState<ReadonlySet<string>>(new Set())
  const [live, setLive] = useState<{ token: unknown; canPublish: boolean } | null>(null)
  const [audioBlocked, setAudioBlocked] = useState(false)
  const [wantMic, setWantMic] = useState(false)
  const [micError, setMicError] = useState<MicError>(null)
  const audioEls = useRef<Record<VoiceChannel, Set<HTMLMediaElement>>>({
    main: new Set(),
    wolves: new Set(),
  })
  const hearRef = useRef(rules.hear)

  const { data } = token
  // Constructing a Room has no side effects; the effect below connects and tears it down.
  // `attempt` makes a retry build fresh rooms.
  const rooms = useMemo<Partial<Record<VoiceChannel, Room>>>(() => {
    return data ? { main: new Room(), ...(data.wolfRoom && { wolves: new Room() }) } : {}
  }, [data])
  const serverCanPublish =
    (live?.token === data ? live?.canPublish : undefined) ?? data?.canPublish ?? true
  useEffect(() => {
    if (!data) return
    const next = rooms
    const talking: Record<VoiceChannel, string[]> = { main: [], wolves: [] }
    const els = audioEls.current
    const joinedRooms = CHANNELS.flatMap((ch) => {
      const room = next[ch]
      return room ? [[ch, room] as const] : []
    })
    for (const [ch, room] of joinedRooms) {
      room.on(RoomEvent.TrackSubscribed, (track) => {
        if (track.kind !== Track.Kind.Audio) return
        const el = track.attach()
        el.muted = !hearRef.current.includes(ch)
        els[ch].add(el)
      })
      room.on(RoomEvent.TrackUnsubscribed, (track) => {
        for (const el of track.detach()) els[ch].delete(el)
      })
      room.on(RoomEvent.ActiveSpeakersChanged, (list) => {
        talking[ch] = list.map((p) => p.identity)
        setSpeaking(new Set(Object.values(talking).flat()))
      })
      room.on(RoomEvent.AudioPlaybackStatusChanged, () => {
        setAudioBlocked(!room.canPlaybackAudio)
      })
      if (ch === VOICE_CHANNEL.main) {
        // Whose mic is live in the main channel (shown next to each name; the host may mute it).
        const syncMics = () => {
          const everyone = [room.localParticipant, ...room.remoteParticipants.values()]
          setMicsOn(new Set(everyone.filter((p) => p.isMicrophoneEnabled).map((p) => p.identity)))
        }
        for (const e of [
          RoomEvent.Connected,
          RoomEvent.TrackMuted,
          RoomEvent.TrackUnmuted,
          RoomEvent.TrackPublished,
          RoomEvent.TrackUnpublished,
          RoomEvent.LocalTrackPublished,
          RoomEvent.LocalTrackUnpublished,
          RoomEvent.ParticipantDisconnected,
        ])
          room.on(e, syncMics)
        // The host muted me (server mute): turn my mic button off so it says so.
        room.on(RoomEvent.TrackMuted, (pub, p) => {
          if (p === room.localParticipant && pub.source === Track.Source.Microphone)
            setWantMic(false)
        })
        room.on(RoomEvent.ConnectionStateChanged, setState)
        room.on(RoomEvent.ParticipantPermissionsChanged, (_prev, p) => {
          if (p === room.localParticipant)
            setLive({ token: data, canPublish: p.permissions?.canPublish ?? true })
        })
      }
    }
    const tokens = { main: data.room.token, wolves: data.wolfRoom?.token }
    for (const [ch, room] of joinedRooms) {
      const t = tokens[ch]
      if (t) room.connect(data.url, t).catch(() => void room.disconnect())
    }
    return () => {
      for (const [, room] of joinedRooms) void room.disconnect()
      for (const ch of CHANNELS) {
        for (const el of els[ch]) el.remove()
        els[ch].clear()
      }
      setSpeaking(new Set())
      setMicsOn(new Set())
      setState(null)
    }
  }, [data, rooms])

  // Stop local playback of channels this viewer must not hear.
  useEffect(() => {
    hearRef.current = rules.hear
    for (const ch of CHANNELS) setMuted(audioEls.current[ch], !rules.hear.includes(ch))
  }, [rules.hear])

  const target = wantMic && serverCanPublish ? rules.speakIn : null
  const connected = state === ConnectionState.Connected
  useEffect(() => {
    if (!connected) return
    for (const ch of CHANNELS) {
      const room = rooms[ch]
      if (room?.state !== ConnectionState.Connected) continue
      room.localParticipant.setMicrophoneEnabled(ch === target).catch((e: unknown) => {
        if (ch !== target) return
        setMicError(
          e instanceof DOMException && e.name === 'NotAllowedError'
            ? MIC_ERROR.denied
            : MIC_ERROR.noDevice,
        )
        setWantMic(false)
      })
    }
  }, [rooms, connected, target])

  const toggleMic = useCallback(() => {
    setMicError(null)
    setWantMic((v) => !v)
  }, [])

  let status: VoiceStatus = VOICE_STATUS.connecting
  if (token.error instanceof ApiError && token.error.status === 503)
    status = VOICE_STATUS.unavailable
  else if (token.isError) status = VOICE_STATUS.disconnected
  else if (data) {
    if (state === ConnectionState.Connected) status = VOICE_STATUS.connected
    else if (state === ConnectionState.Reconnecting) status = VOICE_STATUS.reconnecting
    else if (state === ConnectionState.Disconnected) status = VOICE_STATUS.disconnected
  }

  return {
    status,
    speaking,
    micsOn,
    micOn: target !== null,
    micError,
    audioBlocked,
    /** Needs a click: browsers block playback until the user acts. */
    enableAudio: () => {
      for (const room of Object.values(rooms)) void room.startAudio()
    },
    toggleMic,
    retry: () => {
      setAttempt((n) => n + 1)
    },
    canPublish: serverCanPublish,
  }
}
