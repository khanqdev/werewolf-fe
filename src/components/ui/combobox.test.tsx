import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Combobox } from './combobox'

const options = [
  { value: 'a', label: 'An' },
  { value: 'b', label: 'Bình' },
]

describe('Combobox', () => {
  it('shows the selected label, filters by search and reports the picked value', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Combobox options={options} value="a" onValueChange={onValueChange} id="x" />)
    const trigger = screen.getByRole('combobox')
    expect(trigger).toHaveTextContent('An')
    await user.click(trigger)
    await user.type(await screen.findByRole('combobox', { name: 'Tìm' }), 'bì')
    expect(screen.queryByRole('option', { name: 'An' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('option', { name: 'Bình' }))
    expect(onValueChange).toHaveBeenCalledWith('b')
  })
})
