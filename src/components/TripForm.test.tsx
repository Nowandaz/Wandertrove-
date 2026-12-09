// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TripForm } from './TripForm'

afterEach(cleanup)

function setup() {
  const onSubmit = vi.fn().mockResolvedValue(undefined)
  render(<TripForm submitLabel="Save trip" onSubmit={onSubmit} />)
  return { onSubmit, user: userEvent.setup() }
}

async function fillBasics(user: ReturnType<typeof userEvent.setup>, start = '2027-01-10', end = '2027-01-12') {
  await user.type(screen.getByLabelText('Trip name'), 'Laikipia loop')
  await user.type(screen.getByLabelText('Location'), 'Nanyuki')
  fireEvent.change(screen.getByLabelText('Start date'), { target: { value: start } })
  fireEvent.change(screen.getByLabelText('End date'), { target: { value: end } })
}

describe('TripForm', () => {
  it('submits the trip with its stops in the order shown', async () => {
    const { onSubmit, user } = setup()
    await fillBasics(user)
    for (const name of ['A', 'B', 'C']) {
      await user.click(screen.getByRole('button', { name: 'Add stop' }))
      await user.type(screen.getByLabelText(`Stop ${['A', 'B', 'C'].indexOf(name) + 1} name`), name)
    }
    await user.click(screen.getByRole('button', { name: 'Move stop 3 up' }))
    await user.selectOptions(screen.getAllByLabelText('Type')[0], 'fuel')
    await user.click(screen.getByLabelText(/make this trip public/i))
    await user.click(screen.getByRole('button', { name: 'Save trip' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    const values = onSubmit.mock.calls[0][0]
    expect(values).toMatchObject({ name: 'Laikipia loop', location: 'Nanyuki', startDate: '2027-01-10', endDate: '2027-01-12', isPublic: true })
    expect(values.stops).toEqual([
      { name: 'A', type: 'fuel' },
      { name: 'C', type: 'food' },
      { name: 'B', type: 'food' },
    ])
  })

  it('removes a stop', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Add stop' }))
    await user.click(screen.getByRole('button', { name: 'Add stop' }))
    await user.click(screen.getByRole('button', { name: 'Remove stop 1' }))
    expect(screen.getAllByLabelText(/^Stop \d+ name$/)).toHaveLength(1)
  })

  it('blocks an end date before the start date', async () => {
    const { onSubmit, user } = setup()
    await fillBasics(user, '2027-02-10', '2027-02-01')
    await user.click(screen.getByRole('button', { name: 'Save trip' }))
    expect(await screen.findByText('End date cannot be before the start date')).toBeTruthy()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('blocks a stop with no name and an empty form', async () => {
    const { onSubmit, user } = setup()
    await user.click(screen.getByRole('button', { name: 'Save trip' }))
    expect(await screen.findByText('Give your trip a name')).toBeTruthy()
    await fillBasics(user)
    await user.click(screen.getByRole('button', { name: 'Add stop' }))
    await user.click(screen.getByRole('button', { name: 'Save trip' }))
    expect(await screen.findByText('Name this stop')).toBeTruthy()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('disables moving the first stop up and the last stop down', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Add stop' }))
    await user.click(screen.getByRole('button', { name: 'Add stop' }))
    expect((screen.getByRole('button', { name: 'Move stop 1 up' }) as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole('button', { name: 'Move stop 2 down' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
