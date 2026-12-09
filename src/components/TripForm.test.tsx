// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { findPlace } from '../lib/geocode'
import { TripForm } from './TripForm'

// The real one calls OpenStreetMap over the network.
vi.mock('../lib/geocode', () => ({ findPlace: vi.fn() }))

// Messages are also copied into a hidden region for screen readers; match the one on screen.
const VISIBLE = { ignore: '.sr-only' }
const NO_DETAILS = { stopDate: '', notes: '', url: '' }

afterEach(() => {
  cleanup()
  vi.mocked(findPlace).mockReset()
})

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
      { name: 'A', type: 'fuel', lat: null, lng: null, ...NO_DETAILS },
      { name: 'C', type: 'food', lat: null, lng: null, ...NO_DETAILS },
      { name: 'B', type: 'food', lat: null, lng: null, ...NO_DETAILS },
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

  it('finds a stop on the map and keeps its position when stops are re-ordered', async () => {
    vi.mocked(findPlace).mockResolvedValue({ lat: -0.717, lng: 36.431, label: 'Naivasha, Nakuru, Kenya' })
    const { onSubmit, user } = setup()
    await fillBasics(user)
    await user.click(screen.getByRole('button', { name: 'Add stop' }))
    await user.type(screen.getByLabelText('Stop 1 name'), 'Naivasha')
    await user.click(screen.getByRole('button', { name: 'Add stop' }))
    await user.type(screen.getByLabelText('Stop 2 name'), 'Elsewhere')

    await user.click(screen.getByRole('button', { name: 'Find stop 1 on the map' }))
    expect(await screen.findByText('Found: Naivasha, Nakuru, Kenya', VISIBLE)).toBeTruthy()
    expect(findPlace).toHaveBeenCalledWith('Naivasha', 'Nanyuki')

    await user.click(screen.getByRole('button', { name: 'Move stop 1 down' }))
    // Focus follows the stop that moved, so it can be moved back with the keyboard.
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Move stop 2 up' }))
    await user.click(screen.getByRole('button', { name: 'Save trip' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0][0].stops).toEqual([
      { name: 'Elsewhere', type: 'food', lat: null, lng: null, ...NO_DETAILS },
      { name: 'Naivasha', type: 'food', lat: -0.717, lng: 36.431, ...NO_DETAILS },
    ])
  })

  it('can take a stop off the map again', async () => {
    vi.mocked(findPlace).mockResolvedValue({ lat: 1, lng: 2, label: 'Somewhere' })
    const { onSubmit, user } = setup()
    await fillBasics(user)
    await user.click(screen.getByRole('button', { name: 'Add stop' }))
    await user.type(screen.getByLabelText('Stop 1 name'), 'Somewhere')
    await user.click(screen.getByRole('button', { name: 'Find stop 1 on the map' }))
    await user.click(await screen.findByRole('button', { name: 'Unpin stop 1' }))
    await user.click(screen.getByRole('button', { name: 'Save trip' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0][0].stops).toEqual([{ name: 'Somewhere', type: 'food', lat: null, lng: null, ...NO_DETAILS }])
  })

  it('explains when a stop cannot be found, or has no name yet', async () => {
    vi.mocked(findPlace).mockResolvedValue(null)
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Add stop' }))
    await user.click(screen.getByRole('button', { name: 'Find stop 1 on the map' }))
    expect(await screen.findByText('Name the stop first, then find it on the map.')).toBeTruthy()
    expect(findPlace).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText('Stop 1 name'), 'Zzyzx')
    await user.click(screen.getByRole('button', { name: 'Find stop 1 on the map' }))
    expect(await screen.findByText(/Could not find "Zzyzx"/, VISIBLE)).toBeTruthy()
  })

  it('moves focus to "Add stop" after removing a stop', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Add stop' }))
    await user.click(screen.getByRole('button', { name: 'Remove stop 1' }))
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add stop' }))
  })

  it('saves a stop\'s day, note and link, and checks the day is during the trip', async () => {
    const { onSubmit, user } = setup()
    await fillBasics(user)
    await user.click(screen.getByRole('button', { name: 'Add stop' }))
    await user.type(screen.getByLabelText('Stop 1 name'), 'Naivasha')
    await user.click(screen.getByRole('button', { name: 'Show details for stop 1' }))
    fireEvent.change(screen.getByLabelText('Day of stop 1'), { target: { value: '2027-03-01' } })
    await user.type(screen.getByLabelText('Note for stop 1'), 'Lunch by the lake')
    await user.type(screen.getByLabelText('Link for stop 1'), 'https://example.com/lake')
    await user.click(screen.getByRole('button', { name: 'Save trip' }))
    expect(await screen.findByText('Pick a day during the trip')).toBeTruthy()
    expect(onSubmit).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('Day of stop 1'), { target: { value: '2027-01-11' } })
    await user.click(screen.getByRole('button', { name: 'Save trip' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0][0].stops).toEqual([
      { name: 'Naivasha', type: 'food', lat: null, lng: null, stopDate: '2027-01-11', notes: 'Lunch by the lake', url: 'https://example.com/lake' },
    ])
  })

  it('has a drag handle on every stop', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Add stop' }))
    await user.click(screen.getByRole('button', { name: 'Add stop' }))
    expect(screen.getByRole('button', { name: 'Drag to reorder stop 1' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Drag to reorder stop 2' })).toBeTruthy()
  })
})
