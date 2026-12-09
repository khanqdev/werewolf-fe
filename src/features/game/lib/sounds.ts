import { useEffect, useRef, useState } from 'react'
import type { Phase } from '../game-store'
import { PHASE } from '@/lib/constants'

export type Sound = 'howl' | 'dawn' | 'toll'

type Moment = { phase: Phase | null; dead: number }

/** Which cues to play between two moments of the game: night falls, day breaks, someone died. */
export function soundsFor(prev: Moment, next: Moment): Sound[] {
  const out: Sound[] = []
  if (next.phase !== prev.phase) {
    if (next.phase === PHASE.NIGHT) out.push('howl')
    if (next.phase === PHASE.DAY_ANNOUNCE) out.push('dawn')
  }
  if (prev.phase !== null && next.dead > prev.dead) out.push('toll')
  return out
}

let ctx: AudioContext | null = null

/** Synthesised with Web Audio so there are no audio files to load. */
function play(sound: Sound) {
  if (typeof AudioContext === 'undefined') return
  ctx ??= new AudioContext()
  void ctx.resume()
  const now = ctx.currentTime
  const out = ctx.createGain()
  out.gain.value = 0.18
  out.connect(ctx.destination)

  const tone = (
    type: OscillatorType,
    freqs: [number, number][],
    start: number,
    length: number,
    peak = 1,
  ) => {
    const c = ctx as AudioContext
    const osc = c.createOscillator()
    const env = c.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freqs[0]?.[1] ?? 440, now + start)
    for (const [at, f] of freqs.slice(1)) osc.frequency.linearRampToValueAtTime(f, now + start + at)
    env.gain.setValueAtTime(0.0001, now + start)
    env.gain.exponentialRampToValueAtTime(peak, now + start + Math.min(0.25, length / 4))
    env.gain.exponentialRampToValueAtTime(0.0001, now + start + length)
    osc.connect(env).connect(out)
    osc.start(now + start)
    osc.stop(now + start + length + 0.05)
  }

  if (sound === 'howl') {
    // Rising then sagging pitch, softened by a low-pass: a distant wolf.
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 1200
    out.disconnect()
    out.connect(lp).connect(ctx.destination)
    tone(
      'sawtooth',
      [
        [0, 320],
        [0.5, 620],
        [1.4, 560],
        [2.1, 380],
      ],
      0,
      2.2,
      0.6,
    )
    tone(
      'triangle',
      [
        [0, 322],
        [0.5, 626],
        [1.4, 566],
        [2.1, 384],
      ],
      0.02,
      2.2,
      0.5,
    )
  } else if (sound === 'dawn') {
    // Three bright bell notes going up.
    tone('sine', [[0, 784]], 0, 0.9)
    tone('sine', [[0, 988]], 0.18, 0.9)
    tone('sine', [[0, 1319]], 0.36, 1.4)
  } else {
    // One low church-bell toll.
    tone('sine', [[0, 110]], 0, 2.8)
    tone('sine', [[0, 220.5]], 0, 2.2, 0.5)
    tone('sine', [[0, 331]], 0, 1.4, 0.25)
  }
}

const KEY = 'werewolf-sound'

/**
 * Plays the cues as the game moves on; never on the first render, so a reload does not replay them.
 * Returns the on/off switch, remembered on this device.
 */
export function useGameSounds(phase: Phase | null, dead: number) {
  const [on, setOn] = useState(() => localStorage.getItem(KEY) !== 'off')
  const prev = useRef<Moment | null>(null)
  useEffect(() => {
    const next = { phase, dead }
    if (prev.current && on) for (const s of soundsFor(prev.current, next)) play(s)
    prev.current = next
  }, [phase, dead, on])
  const toggle = () => {
    setOn((v) => {
      localStorage.setItem(KEY, v ? 'off' : 'on')
      return !v
    })
  }
  return { on, toggle }
}
