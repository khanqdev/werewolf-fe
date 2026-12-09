import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { mockFetch } from '@/test/fetch-mock'
import { player, room } from '@/test/fixtures'
import { renderRoutes } from '@/test/render'
import { CreateRoomPage } from './CreateRoomPage'

function renderPage() {
  return renderRoutes(
    [
      { path: '/new', element: <CreateRoomPage /> },
      { path: '/r/:code', element: <p>lobby</p> },
    ],
    '/new',
  )
}

const body = (fetch: ReturnType<typeof mockFetch>) =>
  JSON.parse(fetch.mock.calls[0]?.[1]?.body as string) as unknown

describe('CreateRoomPage', () => {
  it('creates with just a name and opens the lobby (role assignment happens there)', async () => {
    const fetch = mockFetch({
      'POST /rooms': { status: 201, body: room([player('me')]) },
      'PATCH /rooms/ABC123/settings': { body: room([player('me')]) },
    })
    const router = renderPage()
    await userEvent.type(screen.getByLabelText('Tên phòng *'), '  Làng Sói  ')
    await userEvent.click(screen.getByRole('button', { name: 'Tiếp tục: Phân vai' }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/r/ABC123')
    })
    expect(body(fetch)).toEqual({ name: 'Làng Sói' })
    // BE default 12 seats vs 8 default cards: the room is resized to fill at 8.
    expect(JSON.parse(fetch.mock.calls[1]?.[1]?.body as string)).toEqual({ maxPlayers: 8 })
  })

  it('sends an optional password, with a show/hide toggle', async () => {
    const user = userEvent.setup()
    const fetch = mockFetch({
      'POST /rooms': { status: 201, body: room([player('me')]) },
      'PATCH /rooms/ABC123/settings': { body: room([player('me')]) },
    })
    renderPage()
    await user.type(screen.getByLabelText('Tên phòng *'), 'Đêm Rằm')
    await user.type(screen.getByLabelText('Mật khẩu (không bắt buộc)'), 'trang')
    await user.click(screen.getByRole('button', { name: 'Hiện mật khẩu' }))
    expect(screen.getByLabelText('Mật khẩu (không bắt buộc)')).toHaveAttribute('type', 'text')
    await user.click(screen.getByRole('button', { name: 'Tiếp tục: Phân vai' }))

    await waitFor(() => {
      expect(fetch).toHaveBeenCalled()
    })
    expect(body(fetch)).toEqual({ name: 'Đêm Rằm', password: 'trang' })
  })

  it('blocks a missing name and focuses it', async () => {
    const fetch = mockFetch({})
    renderPage()
    await userEvent.click(screen.getByRole('button', { name: 'Tiếp tục: Phân vai' }))
    expect(screen.getByText('Tên phòng cần 3–30 ký tự')).toBeInTheDocument()
    expect(screen.getByLabelText('Tên phòng *')).toHaveFocus()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('rejects a short password but allows none', async () => {
    renderPage()
    await userEvent.type(screen.getByLabelText('Mật khẩu (không bắt buộc)'), 'abc')
    expect(screen.getByText('Mật khẩu cần 4–32 ký tự')).toBeInTheDocument()
    await userEvent.clear(screen.getByLabelText('Mật khẩu (không bắt buộc)'))
    expect(screen.queryByText('Mật khẩu cần 4–32 ký tự')).not.toBeInTheDocument()
  })
})
