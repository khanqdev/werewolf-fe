import { applyGameEvent, fromSnapshot, initialGame, type GameState } from './game-store'

const run = (events: [string, unknown][], meId = 'me', from: GameState = initialGame) =>
  events.reduce((s, [type, payload]) => applyGameEvent(s, { type, payload }, meId), from)

const started: [string, unknown] = [
  'GAME_STARTED',
  {
    gameId: 'g',
    narrator: { mode: 'AUTO', playerId: null },
    players: ['me', 'b', 'c'].map((id, seat) => ({ id, displayName: id, seat })),
  },
]

describe('applyGameEvent', () => {
  it('starts with everyone alive; a non-player is a spectator', () => {
    expect(run([started]).me).toMatchObject({ alive: true, isSpectator: false })
    expect(run([started], 'z').me).toMatchObject({ alive: false, isSpectator: true })
  })

  it('deals cards, marks mine, then my role', () => {
    const s = run([
      started,
      ['ROLE_PICK_STARTED', { cardCount: 3, endsAt: 'x' }],
      ['CARD_PICKED', { index: 0, playerId: 'b', auto: false }],
      ['CARD_PICKED', { index: 2, playerId: 'me', auto: true }],
      ['ROLE_ASSIGNED', { role: 'SEER' }],
    ])
    expect(s).toMatchObject({ cards: ['b', null, 'me'], myCard: 2, autoPicked: true })
    expect(s.me.role).toBe('SEER')
  })

  it('applies night deaths with roles kept hidden and silences me for the day only', () => {
    const day = run([
      started,
      ['PHASE_CHANGED', { phase: 'NIGHT', day: 1, endsAt: 'x' }],
      ['NIGHT_ACTION_REQUIRED', { role: 'SEER', candidates: ['b', 'c'], endsAt: 'x' }],
      ['ACTION_ACK', { actionType: 'NIGHT_TARGET', targetId: 'b' }],
      ['NIGHT_RESULT', { day: 1, deaths: [{ playerId: 'c', role: 'WEREWOLF' }] }],
      ['NARRATOR_MESSAGE', { id: 's', key: 'SILENCED', text: 'x', params: {} }],
      ['PHASE_CHANGED', { phase: 'DAY_ANNOUNCE', day: 1, endsAt: 'x' }],
    ])
    const c = day.players.find((p) => p.id === 'c')
    expect(c?.alive).toBe(false)
    expect(c?.revealedRole).toBeUndefined()
    expect(day).toMatchObject({ action: null, choice: null })
    expect(day.me.silenced).toBe(true)

    const night = run([['PHASE_CHANGED', { phase: 'NIGHT', day: 2, endsAt: 'x' }]], 'me', day)
    expect(night.me.silenced).toBe(false)
  })

  it('keeps night state across night steps and tracks who is awake', () => {
    const s = run([
      started,
      ['PHASE_CHANGED', { phase: 'NIGHT', day: 1, endsAt: 'x', step: 'SEER' }],
      ['PHASE_CHANGED', { phase: 'NIGHT', day: 1, endsAt: 'x', step: 'WEREWOLF' }],
      ['WOLF_TARGETS', { choices: [{ wolfId: 'w', targetId: 'b' }] }],
    ])
    expect(s.step).toBe('WEREWOLF')
    expect(s.wolfTargets).toHaveLength(1)
  })

  it('follows the new night order: minion and cursed wolf steps, witch mid-night', () => {
    const step = (phase: string, role: string): [string, unknown] => [
      'PHASE_CHANGED',
      { phase, day: 1, endsAt: 'x', step: role },
    ]
    const s = run([
      started,
      step('NIGHT', 'MINION'),
      ['WOLF_TARGETS', { choices: [{ wolfId: 'w', targetId: 'b' }] }],
      step('NIGHT', 'CURSED_WOLF'),
      step('NIGHT_WITCH', 'WITCH'),
      step('NIGHT', 'SEER'),
    ])
    expect(s).toMatchObject({ phase: 'NIGHT', step: 'SEER', curse: false })
    // Wolves' picks vanish as soon as the WEREWOLF step ends.
    expect(s.wolfTargets).toHaveLength(0)
  })

  it('records votes and the eliminated player, including me', () => {
    const s = run([
      started,
      ['VOTE_PROGRESS', { votedCount: 1, aliveCount: 3 }],
      ['VOTE_RESULT', { day: 1, tally: [], blank: 0, eliminated: { playerId: 'me' } }],
    ])
    expect(s.votes).toEqual({ votedCount: 1, aliveCount: 3 })
    expect(s.me.alive).toBe(false)
  })

  it('marks a player who left mid-game as dead and gone, role hidden', () => {
    const s = run([started, ['PLAYER_DIED', { playerId: 'b', role: 'WEREWOLF', cause: 'LEFT' }]])
    const b = s.players.find((p) => p.id === 'b')
    expect(b).toMatchObject({ alive: false, left: true })
    expect(b?.revealedRole).toBeUndefined()
  })

  it('keeps wolf and spectator chat, full views and the final roles', () => {
    const s = run([
      started,
      ['WOLF_CHAT', { id: '1', fromId: 'b', text: 'cáº¯n c' }],
      ['SPECTATOR_CHAT', { id: '2', fromId: 'z', text: 'hay' }],
      [
        'SPECTATOR_VIEW',
        { roles: [], nightChoices: [], silencedId: null, bittenId: 'c', curseIntent: false },
      ],
      [
        'GAME_ENDED',
        { winner: 'VILLAGERS', roles: [{ playerId: 'b', role: 'WEREWOLF', alive: false }] },
      ],
    ])
    expect(s.wolfChat).toHaveLength(1)
    expect(s.spectatorChat).toHaveLength(1)
    expect(s.view?.bittenId).toBe('c')
    expect(s.ended?.winner).toBe('VILLAGERS')
    expect(s.players.find((p) => p.id === 'b')).toMatchObject({ revealedRole: 'WEREWOLF' })
  })
})

describe('fromSnapshot', () => {
  it('restores phase, my state, cards and current choice', () => {
    const s = fromSnapshot(
      {
        gameId: 'g',
        phase: 'ROLE_PICK',
        day: 0,
        endsAt: 'x',
        players: [{ id: 'me', displayName: 'me', seat: 0, alive: true }],
        narrator: { mode: 'AUTO', playerId: null },
        me: {
          role: 'WITCH',
          alive: true,
          isNarrator: false,
          isSpectator: false,
          silenced: true,
          currentChoice: 'b',
          cards: [
            { index: 0, taken: true, mine: false },
            { index: 1, taken: true, mine: true },
            { index: 2, taken: false, mine: false },
          ],
        },
      },
      'me',
    )
    expect(s).toMatchObject({ phase: 'ROLE_PICK', cards: ['', 'me', null], myCard: 1, choice: 'b' })
    expect(s.me).toMatchObject({ role: 'WITCH', silenced: true, teammates: [] })
    expect(fromSnapshot(null)).toBe(initialGame)
  })

  it('hands the game to a spectator narrator, and the old one spectates', () => {
    const change = (playerId: string | null, previousId: string | null): [string, unknown] => [
      'NARRATOR_CHANGED',
      { playerId, previousId },
    ]
    const me = run([started, change('me', null)], 'me').me
    expect(me).toMatchObject({ isNarrator: true, isSpectator: false })
    const s = run([started, change('me', null), change(null, 'me')], 'me')
    expect(s.me).toMatchObject({ isNarrator: false, isSpectator: true })
    expect(s.narrator).toEqual({ mode: 'AUTO', playerId: null })
  })
})
