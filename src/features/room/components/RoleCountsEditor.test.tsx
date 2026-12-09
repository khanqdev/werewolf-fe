import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import type { RoleCounts } from '../api'
import { suggestRoles } from '../lib/roles'
import { RoleCountsEditor } from './RoleCountsEditor'

function Harness({ playing, initial }: { playing: number; initial: RoleCounts }) {
  const [value, setValue] = useState(initial)
  return <RoleCountsEditor value={value} playing={playing} onChange={setValue} />
}

const eight = { WEREWOLF: 2, SEER: 1, BODYGUARD: 1, WITCH: 1, VILLAGER: 3 }

describe('RoleCountsEditor', () => {
  it('counts cards against players and offers villagers for extra players', async () => {
    const user = userEvent.setup()
    render(<Harness playing={9} initial={eight} />)
    expect(screen.getByRole('heading', { name: 'Phân vai (8)' })).toBeInTheDocument()
    expect(screen.getByText('Thừa 1 người, thêm 1 vai')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Thêm 1 Dân làng' }))
    expect(screen.getByRole('heading', { name: 'Phân vai (9)' })).toBeInTheDocument()
  })

  it('says how many people are still missing', () => {
    render(<Harness playing={3} initial={eight} />)
    expect(screen.getByText('Cần thêm 5 người')).toBeInTheDocument()
  })

  it('keeps wolves and villagers at 1 or more and the total at 20 or less', async () => {
    const user = userEvent.setup()
    render(<Harness playing={20} initial={suggestRoles(20)} />)
    expect(screen.getByRole('button', { name: 'Tăng Ma sói' })).toBeDisabled()
    expect(screen.getByRole('switch', { name: 'Sói nguyền' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    await user.click(screen.getByRole('switch', { name: 'Thợ săn' }))
    expect(screen.getByRole('button', { name: 'Tăng Ma sói' })).toBeEnabled()
    for (let i = 0; i < 4; i++)
      await user.click(screen.getByRole('button', { name: 'Giảm Ma sói' }))
    expect(screen.getByRole('button', { name: 'Giảm Ma sói' })).toBeDisabled()
  })

  it('is read-only without onChange', () => {
    render(<RoleCountsEditor value={eight} playing={2} />)
    expect(screen.getByLabelText('Ma sói: 2')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
