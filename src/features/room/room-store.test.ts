import { player, room } from '@/test/fixtures'
import { applyRoomEvent, narratorText, useRoomStore } from './room-store'

describe('applyRoomEvent', () => {
  const base = room([player('a'), player('b')])

  it('adds a joined player once', () => {
    const joined = { type: 'PLAYER_JOINED', payload: { player: player('c') } }
    const next = applyRoomEvent(applyRoomEvent(base, joined), joined)
    expect(next.players.map((p) => p.id)).toEqual(['a', 'b', 'c'])
    expect(next.playerCount).toBe(3)
  })

  it('removes a player and moves the host', () => {
    const next = applyRoomEvent(base, {
      type: 'PLAYER_LEFT',
      payload: { playerId: 'a', newHostId: 'b' },
    })
    expect(next.hostId).toBe('b')
    expect(next.players).toEqual([expect.objectContaining({ id: 'b', isHost: true })])
    expect(next.playerCount).toBe(1)
  })

  it('locks the room and swaps the narrator in and out of spectating', () => {
    const watching = room([player('a'), { ...player('s'), isSpectator: true }])
    expect(applyRoomEvent(base, { type: 'ROOM_LOCKED', payload: { locked: true } }).locked).toBe(
      true,
    )
    const next = applyRoomEvent(watching, {
      type: 'NARRATOR_CHANGED',
      payload: { playerId: 's', previousId: 'a' },
    })
    expect(next.players.map((p) => [p.id, p.isSpectator])).toEqual([
      ['a', true],
      ['s', false],
    ])
  })

  it('updates connection state', () => {
    const next = applyRoomEvent(base, {
      type: 'PLAYER_CONNECTION',
      payload: { playerId: 'b', connected: false },
    })
    expect(next.players[1]?.connected).toBe(false)
  })

  it('updates settings and max players', () => {
    const settings = { ...base.settings, maxPlayers: 16 }
    expect(applyRoomEvent(base, { type: 'SETTINGS_UPDATED', payload: { settings } })).toMatchObject(
      {
        maxPlayers: 16,
        settings,
      },
    )
  })

  it('marks the room in game when the game starts', () => {
    expect(applyRoomEvent(base, { type: 'GAME_STARTED', payload: {} }).status).toBe('IN_GAME')
  })

  it('ignores unknown events', () => {
    expect(applyRoomEvent(base, { type: 'PHASE_CHANGED', payload: {} })).toBe(base)
  })

  it('does not count spectators as players', () => {
    const next = applyRoomEvent(base, {
      type: 'PLAYER_JOINED',
      payload: { player: player('s', { isSpectator: true }) },
    })
    expect(next.players).toHaveLength(3)
    expect(next.playerCount).toBe(2)
  })
})

describe('narratorText', () => {
  it('uses the server text, else builds Vietnamese from the key', () => {
    const m = (key: string, params: unknown = {}, text?: string) => ({ id: '1', key, params, text })
    expect(narratorText(m('NIGHT_WAKE', { role: 'SEER' }, 'Đã có'))).toBe('Đã có')
    expect(narratorText(m('NIGHT_WAKE', { role: 'SEER' }))).toBe('Tiên tri thức dậy')
    expect(narratorText(m('NIGHT_SLEEP', { role: 'SEER' }))).toBe('Tiên tri nhắm mắt')
    expect(narratorText(m('BODYGUARD_PROMPT'))).toContain('hãy hành động')
    expect(narratorText(m('NIGHT_WAKE', { role: 'MINION' }))).toBe('Kẻ phản bội thức dậy')
    expect(narratorText(m('NIGHT_SLEEP', { role: 'CURSED_WOLF' }))).toBe('Sói nguyền nhắm mắt')
    expect(narratorText(m('MINION_PROMPT'))).toBe('Kẻ phản bội, hãy hành động')
    expect(narratorText(m('CURSED_WOLF_PROMPT'))).toBe('Sói nguyền, hãy hành động')
    expect(narratorText(m('SILENCED'))).toBe('Bạn bị câm lặng hôm nay')
  })
})

describe('useRoomStore', () => {
  beforeEach(() => {
    useRoomStore.getState().setRoom(null)
  })

  it('collects chat and all narrator lines, kept across reloads of the same room', () => {
    const { setRoom, applyEvent } = useRoomStore.getState()
    setRoom(room([player('a')]))
    applyEvent({ type: 'CHAT_MESSAGE', payload: { id: '1', fromId: 'a', text: 'chào' } })
    for (const id of ['1', '2', '3'])
      applyEvent({ type: 'NARRATOR_MESSAGE', payload: { id, text: id, key: 'K', params: {} } })
    setRoom(room([player('a'), player('b')]))

    const s = useRoomStore.getState()
    expect(s.chat).toEqual([{ id: '1', fromId: 'a', text: 'chào' }])
    expect(s.narration.map((n) => n.id)).toEqual(['1', '2', '3'])
    expect(s.room?.players).toHaveLength(2)

    setRoom(null)
    expect(useRoomStore.getState().chat).toEqual([])
  })

  it('clears narrator lines and the narrator’s chat when a game starts', () => {
    const { setRoom, applyEvent } = useRoomStore.getState()
    setRoom(room([player('a'), player('b')]))
    applyEvent({ type: 'CHAT_MESSAGE', payload: { id: '1', fromId: 'a', text: 'tôi dẫn' } })
    applyEvent({ type: 'CHAT_MESSAGE', payload: { id: '2', fromId: 'b', text: 'ok' } })
    applyEvent({ type: 'NARRATOR_MESSAGE', payload: { id: 'n', text: 'x', key: 'K', params: {} } })
    applyEvent({ type: 'GAME_STARTED', payload: { narrator: { mode: 'PLAYER', playerId: 'a' } } })

    const s = useRoomStore.getState()
    expect(s.narration).toEqual([])
    expect(s.chat.map((m) => m.id)).toEqual(['2'])
    expect(s.room?.status).toBe('IN_GAME')
  })
})
