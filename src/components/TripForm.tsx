import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useRef, useState } from 'react'
import { useFieldArray, useForm, useWatch } from 'react-hook-form'
import { findPlace } from '../lib/geocode'
import { MAX_STOPS, STOP_TYPES, STOP_TYPE_LABELS, tripSchema, type TripFormValues } from '../lib/schemas'
import { Field } from './Field'

const EMPTY: TripFormValues = {
  name: '',
  location: '',
  startDate: '',
  endDate: '',
  notes: '',
  isPublic: false,
  stops: [],
}

interface Props {
  initialValues?: TripFormValues
  submitLabel: string
  onSubmit: (values: TripFormValues) => Promise<void>
  serverError?: string | null
}

/** What the map search last said about one stop, keyed by the stop's form id. */
type Lookup = { busy: true } | { busy: false; ok: boolean; text: string }

export function TripForm({ initialValues = EMPTY, submitLabel, onSubmit, serverError }: Props) {
  const {
    register,
    control,
    handleSubmit,
    getValues,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<TripFormValues>({ resolver: zodResolver(tripSchema), defaultValues: initialValues })
  const { fields, append, remove, move } = useFieldArray({ control, name: 'stops' })
  const stops = useWatch({ control, name: 'stops' })

  const [lookups, setLookups] = useState<Record<string, Lookup>>({})
  // Read out by screen readers when stops are added, moved, removed or found on the map.
  const [announcement, setAnnouncement] = useState('')
  const list = useRef<HTMLFieldSetElement>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  // Where keyboard focus should go once the list has re-drawn after a move or a removal.
  const focusNext = useRef<(() => void) | null>(null)
  /** The stops' form ids in their current order. */
  const ids = useRef<string[]>([])

  useEffect(() => {
    ids.current = fields.map((f) => f.id)
    focusNext.current?.()
    focusNext.current = null
  }, [fields])

  function stopLabel(i: number) {
    return getValues(`stops.${i}.name`).trim() || `Stop ${i + 1}`
  }

  function onAdd() {
    append({ name: '', type: 'food', lat: null, lng: null })
    setAnnouncement(`Stop ${fields.length + 1} added.`)
  }

  function onMove(from: number, to: number) {
    const label = stopLabel(from)
    const id = fields[from].id
    const direction = to < from ? 'up' : 'down'
    move(from, to)
    setAnnouncement(`${label} moved ${direction}, now stop ${to + 1} of ${fields.length}.`)
    // Keep focus on the stop that moved, so it can be moved again straight away.
    focusNext.current = () => {
      const row = list.current?.querySelector(`[data-stop="${id}"]`)
      const same = row?.querySelector<HTMLButtonElement>(`[data-move="${direction}"]`)
      const other = row?.querySelector<HTMLButtonElement>(`[data-move="${direction === 'up' ? 'down' : 'up'}"]`)
      ;(same && !same.disabled ? same : other)?.focus()
    }
  }

  function onRemove(i: number) {
    const label = stopLabel(i)
    remove(i)
    setAnnouncement(`${label} removed.`)
    focusNext.current = () => addButton.current?.focus()
  }

  async function onFind(i: number) {
    const id = fields[i].id
    const name = getValues(`stops.${i}.name`).trim()
    if (!name) {
      setLookups((l) => ({ ...l, [id]: { busy: false, ok: false, text: 'Name the stop first, then find it on the map.' } }))
      return
    }
    setLookups((l) => ({ ...l, [id]: { busy: true } }))
    let result: Lookup
    try {
      const place = await findPlace(name, getValues('location'))
      // The list may have been re-ordered while we waited, so look the stop up again by its id.
      const index = ids.current.indexOf(id)
      if (index === -1) return
      if (place) {
        setValue(`stops.${index}.lat`, place.lat, { shouldDirty: true })
        setValue(`stops.${index}.lng`, place.lng, { shouldDirty: true })
        result = { busy: false, ok: true, text: `Found: ${place.label || name}` }
      } else {
        result = { busy: false, ok: false, text: `Could not find "${name}". Try a fuller name, such as the town and country.` }
      }
    } catch (e) {
      result = { busy: false, ok: false, text: e instanceof Error ? e.message : 'The map search failed. Try again.' }
    }
    setLookups((l) => ({ ...l, [id]: result }))
    setAnnouncement(result.text)
  }

  function onUnpin(i: number) {
    setValue(`stops.${i}.lat`, null, { shouldDirty: true })
    setValue(`stops.${i}.lng`, null, { shouldDirty: true })
    setLookups((l) => ({ ...l, [fields[i].id]: { busy: false, ok: true, text: 'Taken off the map.' } }))
    setAnnouncement(`${stopLabel(i)} taken off the map.`)
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <Field label="Trip name" autoComplete="off" error={errors.name} {...register('name')} />
      <Field label="Location" autoComplete="off" error={errors.location} {...register('location')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Start date" type="date" error={errors.startDate} {...register('startDate')} />
        <Field label="End date" type="date" error={errors.endDate} {...register('endDate')} />
      </div>

      <div>
        <label htmlFor="notes" className="block text-sm font-medium">
          Notes
        </label>
        <textarea
          id="notes"
          rows={4}
          aria-invalid={errors.notes ? true : undefined}
          aria-describedby={errors.notes ? 'notes-error' : undefined}
          className="input"
          {...register('notes')}
        />
        {errors.notes && (
          <p id="notes-error" className="mt-1 text-sm text-red-700">
            {errors.notes.message}
          </p>
        )}
      </div>

      <fieldset ref={list} className="space-y-2">
        <legend className="text-sm font-medium">Stop points</legend>
        {fields.length === 0 && <p className="text-sm text-stone-600">No stops yet.</p>}
        {fields.map((field, i) => {
          const lookup = lookups[field.id]
          const pinned = stops?.[i]?.lat != null && stops?.[i]?.lng != null
          return (
            <div key={field.id} data-stop={field.id} className="card p-3">
              <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
                <Field label={`Stop ${i + 1} name`} autoComplete="off" error={errors.stops?.[i]?.name} {...register(`stops.${i}.name`)} />
                <div>
                  <label htmlFor={`stops.${i}.type`} className="block text-sm font-medium">
                    Type
                  </label>
                  <select id={`stops.${i}.type`} className="input" {...register(`stops.${i}.type`)}>
                    {STOP_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {STOP_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" data-move="up" disabled={i === 0} onClick={() => onMove(i, i - 1)} aria-label={`Move stop ${i + 1} up`} className="btn btn-sm btn-secondary">
                  Up
                </button>
                <button type="button" data-move="down" disabled={i === fields.length - 1} onClick={() => onMove(i, i + 1)} aria-label={`Move stop ${i + 1} down`} className="btn btn-sm btn-secondary">
                  Down
                </button>
                <button type="button" disabled={lookup?.busy} onClick={() => onFind(i)} aria-label={`Find stop ${i + 1} on the map`} className="btn btn-sm btn-secondary">
                  {lookup?.busy ? 'Searching...' : pinned ? 'Find again' : 'Find on map'}
                </button>
                {pinned && (
                  <button type="button" onClick={() => onUnpin(i)} aria-label={`Unpin stop ${i + 1}`} className="btn btn-sm btn-secondary">
                    Unpin
                  </button>
                )}
                <button type="button" onClick={() => onRemove(i)} aria-label={`Remove stop ${i + 1}`} className="btn btn-sm btn-danger ml-auto">
                  Remove
                </button>
              </div>
              <p className={`mt-2 text-sm ${lookup && !lookup.busy && !lookup.ok ? 'text-red-700' : 'text-stone-600'}`}>
                {lookup && !lookup.busy ? lookup.text : pinned ? 'On the map.' : 'Not on the map yet.'}
              </p>
            </div>
          )
        })}
        {errors.stops?.root && <p className="text-sm text-red-700">{errors.stops.root.message}</p>}
        <button ref={addButton} type="button" disabled={fields.length >= MAX_STOPS} onClick={onAdd} className="btn btn-sm bg-green-700 text-white hover:bg-green-800">
          Add stop
        </button>
        <p className="text-sm text-stone-600">
          &ldquo;Find on map&rdquo; looks the stop up by name on OpenStreetMap, so the trip page can show a map.
        </p>
      </fieldset>

      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" className="size-4" {...register('isPublic')} />
        Make this trip public (visible to everyone on Explore)
      </label>

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
      {serverError && (
        <p role="alert" className="text-sm text-red-700">
          {serverError}
        </p>
      )}
      <button disabled={isSubmitting} className="btn btn-primary w-full sm:w-auto">
        {isSubmitting ? 'Saving...' : submitLabel}
      </button>
    </form>
  )
}
