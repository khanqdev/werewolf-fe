import { RoomSession } from '@/features/room/RoomSession'
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useAuthStore } from '@/features/auth/auth-store'
import { mockFetch } from '@/test/fetch-mock'
import { player, room } from '@/test/fixtures'
import { renderRoutes } from '@/test/render'
import { useRoomStore } from '../room-store'
import { RoomLobbyPage } from './RoomLobbyPage'

vi.mock('../use-room-events', () => ({
  useRoomEvents: vi.fn(() => ({ sendChat: () => true, sendAction: () => true })),
}))

const me = {
  id: 'me',
  displayName: 'Tôi',
  avatarUrl: '/avatars/default.png',
  kind: 'GUEST' as const,
}

function renderLobby(path = '/r/ABC123') {
  return renderRoutes(
    [
      {
        path: '/r/:code',
        element: <RoomSession />,
        children: [
          { index: true, element: <RoomLobbyPage /> },
          { path: 'play', element: <p>game</p> },
        ],
      },
      { path: '/', element: <p>home</p> },
    ],
    path,
  )
}

beforeEach(() => {
  useAuthStore.setState({ user: me, accessToken: 'A', refreshToken: 'R' })
})

describe('RoomLobbyPage', () => {
  it('shows players, avatars and host controls; start locked below 8 players', async () => {
    mockFetch({
      'POST /rooms/ABC123/join': {
        body: room([
          player('me', { displayName: 'Tôi' }),
          player('b', { avatarUrl: 'https://x/b.png' }),
        ]),
      },
    })
    renderLobby()

    expect(await screen.findByRole('heading', { name: 'Phòng test' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Người chơi (2/8)' })).toBeInTheDocument()
    expect(screen.getByText('Bạn')).toBeInTheDocument()
    expect(screen.getByText('Chủ phòng')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Bắt đầu' })).toBeDisabled()
    expect(screen.getByText('Cần thêm 6 người', { selector: '#start-hint' })).toBeInTheDocument()

    expect(screen.getByRole('combobox', { name: 'Quản trò' })).toHaveTextContent('Tự động')
  })

  it('host picks a narrator through PATCH settings; a person narrating does not count as player', async () => {
    const players = ['me', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id) => player(id))
    const initial = room(players)
    const updated = room(players)
    updated.settings.narrator = { mode: 'PLAYER', playerId: 'b' }
    const fetch = mockFetch({
      'POST /rooms/ABC123/join': { body: initial },
      'PATCH /rooms/ABC123/settings': { body: updated },
    })
    renderLobby()

    expect(await screen.findByRole('button', { name: 'Bắt đầu' })).toBeEnabled()
    await userEvent.click(screen.getByRole('combobox', { name: 'Quản trò' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Người b' }))

    expect(
      await screen.findByText('Cần thêm 1 người', { selector: '#start-hint' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Quản trò' })).toHaveTextContent('Người b')
    const patch = fetch.mock.calls.find(([, init]) => init?.method === 'PATCH')
    expect(JSON.parse(patch?.[1]?.body as string)).toEqual({
      narrator: { mode: 'PLAYER', playerId: 'b' },
    })
  })

  it('host adds a practice bot', async () => {
    const before = room([player('me', { displayName: 'Tôi' })])
    mockFetch({
      'POST /rooms/ABC123/join': { body: before },
      'POST /rooms/ABC123/bots': {
        body: room([
          player('me', { displayName: 'Tôi' }),
          player('bot', { displayName: 'Bot 1', isBot: true }),
        ]),
      },
    })
    renderLobby()
    await userEvent.click(await screen.findByRole('button', { name: 'Thêm bot' }))
    expect(await screen.findByText('Bot 1')).toBeInTheDocument()
    expect(screen.getByText('Bot', { selector: 'span' })).toBeInTheDocument()
  })

  it('copies the invite link and room code', async () => {
    const user = userEvent.setup()
    mockFetch({ 'POST /rooms/ABC123/join': { body: room([player('me')]) } })
    renderLobby()

    await user.click(await screen.findByRole('button', { name: 'Sao chép link' }))
    expect(await navigator.clipboard.readText()).toBe('https://masoi.app/r/ABC123')
    expect(screen.getByText('Đã sao chép')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Sao chép mã phòng' }))
    expect(await navigator.clipboard.readText()).toBe('ABC123')
  })

  it('host starts the game with 8 players', async () => {
    const players = ['me', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id) => player(id))
    const fetch = mockFetch({
      'POST /rooms/ABC123/join': { body: room(players) },
      'POST /rooms/ABC123/start': { status: 202 },
    })
    renderLobby()

    await userEvent.click(await screen.findByRole('button', { name: 'Bắt đầu' }))
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('/rooms/ABC123/start'),
      expect.objectContaining({ method: 'POST' }),
    )
  })

  it('non-host waits for the host', async () => {
    mockFetch({ 'POST /rooms/ABC123/join': { body: room([player('host'), player('me')]) } })
    renderLobby()
    expect(await screen.findByText('Đang chờ chủ phòng bắt đầu…')).toBeInTheDocument()
    expect(screen.getByText('Quản trò: Tự động (hệ thống)')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Bắt đầu' })).not.toBeInTheDocument()
  })

  it('moves to the game screen when the game starts', async () => {
    mockFetch({ 'POST /rooms/ABC123/join': { body: room([player('me')]) } })
    const router = renderLobby()
    await screen.findByRole('heading', { name: 'Phòng test' })
    act(() => {
      useRoomStore.getState().applyEvent({ type: 'GAME_STARTED', payload: {} })
    })
    expect(router.state.location.pathname).toBe('/r/ABC123/play')
  })

  it.each([
    ['ROOM_NOT_FOUND', 404, 'Phòng không tồn tại hoặc đã kết thúc.'],
    ['ROOM_FULL', 409, 'Phòng đã đầy.'],
    ['GAME_IN_PROGRESS', 409, 'Ván đang diễn ra, chưa vào được.'],
  ])('shows %s', async (code, status, message) => {
    mockFetch({ 'POST /rooms/ABC123/join': { status, body: { code } } })
    renderLobby()
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
  })

  it('normalises a lower-case code in the URL', async () => {
    mockFetch({ 'POST /rooms/ABC123/join': { body: room([player('me')]) } })
    const router = renderLobby('/r/abc123')
    await screen.findByRole('heading', { name: 'Phòng test' })
    expect(router.state.location.pathname).toBe('/r/ABC123')
  })

  it('asks for the password, remembers it for the session, and joins', async () => {
    const user = userEvent.setup()
    let tries = 0
    const fetch = mockFetch({
      'GET /rooms/ABC123': { body: { ...room([]), name: 'Đêm Rằm', hasPassword: true } },
      'POST /rooms/ABC123/join': (init) => {
        tries++
        const { password } = JSON.parse(init.body as string) as { password?: string }
        if (password === 'trang') return { body: { ...room([player('me')]), hasPassword: true } }
        return { status: 403, body: { code: 'WRONG_PASSWORD' } }
      },
    })
    renderLobby()

    expect(await screen.findByRole('dialog', { name: 'Đêm Rằm' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Mật khẩu phòng'), 'sai{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent('Mật khẩu chưa đúng')

    await user.clear(screen.getByLabelText('Mật khẩu phòng'))
    await user.type(screen.getByLabelText('Mật khẩu phòng'), 'trang{Enter}')
    expect(await screen.findByRole('heading', { name: /Phòng test/ })).toBeInTheDocument()
    expect(screen.getByLabelText('Có mật khẩu')).toBeInTheDocument()
    expect(sessionStorage.getItem('werewolf-room-password:ABC123')).toBe('trang')
    expect(tries).toBe(3)
    expect(fetch).toHaveBeenCalled()
  })

  it('locks the password box for 30s when rate limited', async () => {
    const user = userEvent.setup()
    mockFetch({
      'GET /rooms/ABC123': { body: { ...room([]), hasPassword: true } },
      'POST /rooms/ABC123/join': (init) =>
        (JSON.parse(init.body as string) as { password?: string }).password
          ? { status: 429, body: { code: 'RATE_LIMITED' } }
          : { status: 403, body: { code: 'WRONG_PASSWORD' } },
    })
    renderLobby()
    await user.type(await screen.findByLabelText('Mật khẩu phòng'), 'x1234{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent('Thử lại sau 30 giây')
    expect(screen.getByLabelText('Mật khẩu phòng')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Vào phòng' })).toBeDisabled()
  })

  it('lists spectators apart and does not count them as players', async () => {
    mockFetch({
      'POST /rooms/ABC123/join': {
        body: room([
          player('me'),
          player('b'),
          player('s', { displayName: 'Khách xem', isSpectator: true }),
        ]),
      },
    })
    renderLobby()
    expect(await screen.findByText('Mã ABC123 · 👁 1')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Người chơi (2/8)' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Khán giả (1)' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Khách xem' })).not.toBeInTheDocument()
  })

  it('host edits role counts in the lobby and saves the whole object', async () => {
    const user = userEvent.setup()
    const players = ['me', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'].map((id) => player(id))
    const saved = room(players)
    saved.settings.roleCounts = { WEREWOLF: 2, SEER: 1, BODYGUARD: 1, WITCH: 1, VILLAGER: 4 }
    const fetch = mockFetch({
      'POST /rooms/ABC123/join': { body: room(players) },
      'PATCH /rooms/ABC123/settings': { body: saved },
    })
    renderLobby()

    expect(
      await screen.findByText('Thừa 1 người, thêm 1 vai', { selector: '#start-hint' }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Thêm 1 Dân làng' }))

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Bắt đầu' })).toBeEnabled()
    })
    const patch = fetch.mock.calls.find(([, init]) => init?.method === 'PATCH')
    expect(JSON.parse(patch?.[1]?.body as string)).toEqual({
      roleCounts: { WEREWOLF: 2, SEER: 1, BODYGUARD: 1, WITCH: 1, VILLAGER: 4 },
      maxPlayers: 9,
    })
  })

  it('shows roles read-only to non-hosts', async () => {
    mockFetch({ 'POST /rooms/ABC123/join': { body: room([player('host'), player('me')]) } })
    renderLobby()
    expect(await screen.findByLabelText('Ma sói: 2')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Tăng Ma sói' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Thời gian' })).not.toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: 'Tự lật thẻ' })).not.toBeInTheDocument()
  })

  it('host switches the dealing mode', async () => {
    const saved = room([player('me')])
    saved.settings.roleDealing = 'AUTO'
    const fetch = mockFetch({
      'POST /rooms/ABC123/join': {
        body: { ...room([player('me')]), settings: { ...room([]).settings, roleDealing: 'PICK' } },
      },
      'PATCH /rooms/ABC123/settings': { body: saved },
    })
    renderLobby()
    await userEvent.click(await screen.findByRole('radio', { name: 'Hệ thống chia' }))
    expect(await screen.findByRole('radio', { name: 'Hệ thống chia' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    const patch = fetch.mock.calls.find(([, init]) => init?.method === 'PATCH')
    expect(JSON.parse(patch?.[1]?.body as string)).toEqual({ roleDealing: 'AUTO' })
  })
})
