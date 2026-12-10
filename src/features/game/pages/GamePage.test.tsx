import { RoomSession } from '@/features/room/RoomSession'
import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useAuthStore } from '@/features/auth/auth-store'
import { dispatchServerEvent } from '@/features/room/use-room-events'
import { mockFetch } from '@/test/fetch-mock'
import { player, room } from '@/test/fixtures'
import { renderRoutes } from '@/test/render'
import { useGameStore } from '../game-store'
import { GamePage } from './GamePage'

const sendAction = vi.fn(() => true)
const sendChat = vi.fn(() => true)
vi.mock('@/features/room/use-room-events', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useRoomEvents: () => ({ sendAction, sendChat }),
}))

const ids = ['me', 'b', 'c', 'd']
const people = ids.map((id) => player(id, { displayName: id.toUpperCase() }))
const inGame = { ...room(people), status: 'IN_GAME' as const }

function snapshot(me: object, extra: object = {}) {
  act(() => {
    dispatchServerEvent({
      type: 'ROOM_SNAPSHOT',
      payload: {
        room: inGame,
        publicSeq: 1,
        game: {
          gameId: 'g',
          phase: 'NIGHT',
          day: 1,
          endsAt: new Date(Date.now() + 30_000).toISOString(),
          narrator: { mode: 'AUTO', playerId: null },
          players: ids.map((id, seat) => ({
            id,
            displayName: id.toUpperCase(),
            seat,
            alive: true,
          })),
          me: {
            role: 'VILLAGER',
            alive: true,
            isNarrator: false,
            isSpectator: false,
            silenced: false,
            ...me,
          },
          ...extra,
        },
      },
    })
  })
}
const emit = (type: string, payload: unknown) => {
  act(() => {
    dispatchServerEvent({ type, payload })
  })
}

async function renderGame(me: object, extra?: object) {
  mockFetch({ 'POST /rooms/ABC123/join': { body: inGame } })
  const router = renderRoutes(
    [
      {
        path: '/r/:code',
        element: <RoomSession />,
        children: [
          { index: true, element: <p>lobby</p> },
          { path: 'play', element: <GamePage /> },
        ],
      },
    ],
    '/r/ABC123/play',
  )
  await screen.findByText('Đang vào ván…')
  snapshot(me, extra)
  return router
}

beforeEach(() => {
  useAuthStore.setState({ user: { id: 'me', displayName: 'ME', avatarUrl: '', kind: 'GUEST' } })
  useGameStore.getState().reset()
  sendAction.mockClear()
})

describe('GamePage', () => {
  it('seer picks a night target among candidates', async () => {
    const user = userEvent.setup()
    await renderGame({ role: 'SEER' })
    expect(screen.getByRole('heading', { name: /Đêm 1 · Ban đêm/ })).toBeInTheDocument()
    expect(screen.getByText('Làng đang ngủ…')).toBeInTheDocument()

    emit('NIGHT_ACTION_REQUIRED', { role: 'SEER', candidates: ['b', 'c'], endsAt: 'x' })
    expect(screen.getByText('Chọn người để soi')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^D(\s|$)/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^B(\s|$)/ }))
    expect(sendAction).toHaveBeenCalledWith({ type: 'NIGHT_TARGET', targetId: 'b' })
    expect(screen.getByLabelText('Tin nhắn chat')).toBeDisabled()
  })

  it('bodyguard cannot protect the same person twice', async () => {
    await renderGame({ role: 'BODYGUARD' })
    emit('NIGHT_ACTION_REQUIRED', {
      role: 'BODYGUARD',
      candidates: ['me', 'b', 'c'],
      endsAt: 'x',
      constraints: { cannotProtect: 'b' },
    })
    expect(screen.queryByRole('button', { name: /^B(\s|$)/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^C(\s|$)/ })).toBeInTheDocument()
  })

  it('a silenced player sees why and can neither vote nor chat', async () => {
    await renderGame({ silenced: true }, { phase: 'DAY_VOTE' })
    expect(screen.getByText(/Hôm nay bạn không thể nói, chat, bỏ phiếu/)).toBeInTheDocument()
    expect(screen.getByLabelText('Tin nhắn chat')).toHaveAttribute(
      'placeholder',
      'Bạn bị câm lặng, không thể chat',
    )
    expect(screen.queryByRole('button', { name: 'Bỏ phiếu trắng' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^B(\s|$)/ })).not.toBeInTheDocument()
  })

  it('a living player votes by tapping, or votes blank', async () => {
    const user = userEvent.setup()
    await renderGame({}, { phase: 'DAY_VOTE' })
    await user.click(screen.getByRole('button', { name: /^C(\s|$)/ }))
    expect(sendAction).toHaveBeenCalledWith({ type: 'VOTE', targetId: 'c' })
    await user.click(screen.getByRole('button', { name: 'Bỏ phiếu trắng' }))
    expect(sendAction).toHaveBeenLastCalledWith({ type: 'VOTE', targetId: null })
    expect(screen.getByLabelText('Tin nhắn chat')).toBeEnabled()
  })

  it('a vote can be changed and the ring stays on the latest pick', async () => {
    const user = userEvent.setup()
    await renderGame({}, { phase: 'DAY_VOTE' })
    emit('ACTION_ACK', { actionType: 'VOTE', targetId: 'c' })
    await user.click(screen.getByRole('button', { name: /^D(\s|$)/ }))
    expect(sendAction).toHaveBeenLastCalledWith({ type: 'VOTE', targetId: 'd' })
    emit('ACTION_ACK', { actionType: 'VOTE', targetId: 'd' })
    expect(screen.getByRole('button', { name: /^D(\s|$)/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /^C(\s|$)/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('says so when my own player is dead', async () => {
    await renderGame({ role: 'SEER', alive: false })
    expect(screen.getByText('Bạn đã chết')).toBeInTheDocument()
  })

  it('spectators see every role and get their own chat', async () => {
    await renderGame({ role: null, alive: false, isSpectator: true })
    emit('SPECTATOR_VIEW', {
      roles: [
        { playerId: 'b', role: 'WEREWOLF', alive: true },
        { playerId: 'c', role: 'SEER', alive: true },
      ],
      nightChoices: [{ playerId: 'b', role: 'WEREWOLF', targetId: 'c' }],
      silencedId: null,
      bittenId: null,
      curseIntent: false,
    })
    expect(screen.getByText(/Bạn đang xem với tư cách khán giả/)).toBeInTheDocument()
    expect(screen.getByText('Ma sói')).toBeInTheDocument()
    expect(screen.getByText('Tiên tri')).toBeInTheDocument()
    expect(screen.getByText('→ C')).toBeInTheDocument()
    expect(screen.getByLabelText('Tin nhắn chat khán giả')).toBeEnabled()
    expect(screen.getByLabelText('Tin nhắn chat')).toBeDisabled()
  })

  it('wolves chat at night', async () => {
    const user = userEvent.setup()
    await renderGame({ role: 'WEREWOLF', teammates: ['b'] })
    expect(screen.getByText('🐺 Đồng đội')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Tin nhắn chat sói'), 'cắn C{Enter}')
    expect(sendAction).toHaveBeenCalledWith({ type: 'WOLF_CHAT', text: 'cắn C' })
  })

  it("wolves see their teammates' picks on the target's tile", async () => {
    await renderGame({ role: 'WEREWOLF', teammates: ['b', 'd'] })
    emit('PHASE_CHANGED', { phase: 'NIGHT', day: 1, endsAt: 'x', step: 'WEREWOLF' })
    emit('WOLF_TARGETS', {
      choices: [
        { wolfId: 'b', targetId: 'c' },
        { wolfId: 'd', targetId: 'c' },
        { wolfId: 'me', targetId: 'c' },
      ],
    })
    expect(screen.getByText('Sói chọn: B, D')).toBeInTheDocument()
    emit('WOLF_TARGETS', { choices: [{ wolfId: 'b', targetId: 'd' }] })
    expect(screen.getByText('Sói chọn: B')).toBeInTheDocument()
    expect(screen.queryByText('Sói chọn: B, D')).not.toBeInTheDocument()
    // Once another role wakes up, the picks disappear.
    emit('PHASE_CHANGED', { phase: 'NIGHT', day: 1, endsAt: 'x', step: 'WITCH' })
    expect(screen.queryByText('Sói chọn: B')).not.toBeInTheDocument()
  })

  it('shows everyone who voted for whom during the day vote', async () => {
    await renderGame({ role: 'VILLAGER' }, { phase: 'DAY_VOTE' })
    emit('VOTE_TARGETS', {
      votes: [
        { voterId: 'b', targetId: 'c' },
        { voterId: 'me', targetId: 'c' },
        { voterId: 'd', targetId: null },
      ],
    })
    expect(screen.getByText('Bỏ phiếu: B, ME')).toBeInTheDocument()
    emit('VOTE_TARGETS', { votes: [{ voterId: 'b', targetId: 'me' }] })
    expect(screen.getByText('Đang bầu bạn:').parentElement).toHaveTextContent('B')
    emit('PHASE_CHANGED', { phase: 'NIGHT', day: 2, endsAt: new Date().toISOString() })
    expect(screen.queryByText(/Bỏ phiếu:/)).not.toBeInTheDocument()
  })

  it('keeps my role card beside the players and flips it', async () => {
    const user = userEvent.setup()
    await renderGame({ role: 'SEER' })
    await user.click(screen.getByRole('button', { name: /Thẻ Tiên tri, mặt trước/ }))
    expect(screen.getByRole('button', { name: /Thẻ Tiên tri, mặt sau/ })).toBeInTheDocument()
  })

  it("drops emoji on players' avatars by day, not at night", async () => {
    await renderGame({})
    expect(screen.queryByRole('group', { name: 'Thả emoji' })).not.toBeInTheDocument()
    emit('PHASE_CHANGED', { phase: 'DAY_DISCUSSION', day: 1, endsAt: 'x' })
    expect(screen.getByRole('group', { name: 'Thả emoji' })).toBeInTheDocument()
    emit('REACTION', { fromId: 'b', emoji: '😂' })
    expect(screen.getByText('😂', { selector: '.animate-reaction' })).toBeInTheDocument()
  })

  it('asks before leaving the room', async () => {
    const user = userEvent.setup()
    await renderGame({})
    await user.click(screen.getByRole('button', { name: 'Rời phòng' }))
    const dialog = screen.getByRole('dialog', { name: 'Rời phòng?' })
    expect(dialog).toHaveTextContent(/vai của bạn vẫn được giữ kín/)
    await user.click(screen.getByRole('button', { name: 'Ở lại' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('minion sees the wolves but has no wolf chat', async () => {
    await renderGame({ role: 'MINION', teammates: ['b'] })
    expect(screen.getByText('🐺 Sói')).toBeInTheDocument()
    expect(screen.queryByLabelText('Tin nhắn chat sói')).not.toBeInTheDocument()
  })

  it('cursed wolf curses only at its own CURSED_WOLF step', async () => {
    const user = userEvent.setup()
    await renderGame({ role: 'CURSED_WOLF' }, { phase: 'NIGHT' })
    emit('PHASE_CHANGED', { phase: 'NIGHT', day: 1, endsAt: 'x', step: 'WEREWOLF' })
    emit('NIGHT_ACTION_REQUIRED', { role: 'CURSED_WOLF', candidates: ['b', 'c'], endsAt: 'x' })
    expect(screen.getByText('Chọn người để tấn công')).toBeInTheDocument()
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    emit('PHASE_CHANGED', { phase: 'NIGHT', day: 1, endsAt: 'x', step: 'CURSED_WOLF' })
    emit('NIGHT_ACTION_REQUIRED', {
      role: 'CURSED_WOLF',
      candidates: [],
      endsAt: 'x',
      constraints: { curseAvailable: true },
    })
    await user.click(screen.getByRole('switch', { name: /Nguyền mục tiêu/ }))
    expect(sendAction).toHaveBeenCalledWith({ type: 'CURSE', enabled: true })
  })

  it('shows who is awake for the minion and cursed wolf steps', async () => {
    await renderGame({ role: 'VILLAGER' }, { phase: 'NIGHT' })
    emit('PHASE_CHANGED', { phase: 'NIGHT', day: 1, endsAt: 'x', step: 'MINION' })
    expect(screen.getByText('Đang thức: Kẻ phản bội…')).toBeInTheDocument()
    emit('PHASE_CHANGED', { phase: 'NIGHT', day: 1, endsAt: 'x', step: 'CURSED_WOLF' })
    expect(screen.getByText('Đang thức: Sói nguyền…')).toBeInTheDocument()
  })

  it('witch saves the bitten player and poisons someone', async () => {
    const user = userEvent.setup()
    await renderGame({ role: 'WITCH' }, { phase: 'NIGHT_WITCH' })
    emit('NIGHT_ACTION_REQUIRED', {
      role: 'WITCH',
      candidates: ['b', 'c', 'd'],
      endsAt: 'x',
      constraints: { bittenId: 'b', potions: { heal: true, poison: true } },
    })
    expect(screen.getByText('Đêm nay Sói cắn B.')).toBeInTheDocument()
    await user.click(screen.getByRole('switch', { name: 'Dùng bình cứu cho B' }))
    await user.click(screen.getByRole('button', { name: /^D(\s|$)/ }))
    await user.click(screen.getByRole('button', { name: 'Xác nhận' }))
    expect(sendAction).toHaveBeenCalledWith({
      type: 'WITCH_ACTION',
      heal: true,
      poisonTargetId: 'd',
    })
  })

  it('witch can pick another poison target and resend', async () => {
    const user = userEvent.setup()
    await renderGame({ role: 'WITCH' }, { phase: 'NIGHT_WITCH' })
    emit('NIGHT_ACTION_REQUIRED', {
      role: 'WITCH',
      candidates: ['b', 'c', 'd'],
      endsAt: 'x',
      constraints: { bittenId: null, potions: { heal: false, poison: true } },
    })
    await user.click(screen.getByRole('button', { name: /^C(\s|$)/ }))
    await user.click(screen.getByRole('button', { name: 'Xác nhận' }))
    await user.click(screen.getByRole('button', { name: /^D(\s|$)/ }))
    await user.click(screen.getByRole('button', { name: /Xác nhận|gửi lại/ }))
    expect(sendAction).toHaveBeenLastCalledWith({
      type: 'WITCH_ACTION',
      heal: false,
      poisonTargetId: 'd',
    })
  })

  it('witch with both potions used still sees the prompt, with the options disabled', async () => {
    await renderGame({ role: 'WITCH' }, { phase: 'NIGHT_WITCH' })
    emit('NIGHT_ACTION_REQUIRED', {
      role: 'WITCH',
      candidates: ['b', 'c', 'd'],
      endsAt: 'x',
      constraints: { bittenId: 'b', potions: { heal: false, poison: false } },
    })
    expect(screen.queryByText(/Sói cắn/)).not.toBeInTheDocument() // hết bình cứu: không lộ người bị cắn
    expect(screen.getByRole('switch', { name: 'Bình cứu: đã dùng' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    expect(screen.getByText('Bình độc: đã dùng')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^D(\s|$)/ })).not.toBeInTheDocument()
  })

  it('shows deaths and the winner, then goes back to the lobby', async () => {
    const router = await renderGame({})
    emit('NIGHT_RESULT', { day: 1, deaths: [{ playerId: 'c', role: 'SEER' }] })
    expect(screen.getByText('Đã loại')).toBeInTheDocument()
    expect(screen.queryByText('Câm')).not.toBeInTheDocument()
    expect(screen.queryByText('Tiên tri')).not.toBeInTheDocument()
    emit('PHASE_CHANGED', { phase: 'ENDED', day: 1, endsAt: 'x' })
    emit('GAME_ENDED', {
      winner: 'WEREWOLVES',
      roles: [
        { playerId: 'b', role: 'WEREWOLF', alive: true },
        { playerId: 'c', role: 'SEER', alive: false },
      ],
    })
    expect(screen.getByText(/Ma sói thắng!/)).toBeInTheDocument()
    expect(screen.getByText('Tiên tri')).toBeInTheDocument()
    // I host this room, so I can send everyone back for another game right away.
    await userEvent.click(screen.getByRole('button', { name: 'Chơi lại' }))
    expect(sendAction).toHaveBeenCalledWith({ type: 'ADVANCE_PHASE' })
    emit('RETURNED_TO_LOBBY', { room: room(people) })
    await vi.waitFor(() => {
      expect(router.state.location.pathname).toBe('/r/ABC123')
    })
  })
})
