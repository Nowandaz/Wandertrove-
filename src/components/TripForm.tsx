import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { zodResolver } from '@hookform/resolvers/zod'
import { lazy, Suspense, useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from 'react'
import { useFieldArray, useForm, useWatch } from 'react-hook-form'
import { findPlace } from '../lib/geocode'
import { EMPTY_STOP, MAX_STOPS, STOP_TYPES, STOP_TYPE_LABELS, tripSchema, type TripFormValues } from '../lib/schemas'
import { Field } from './Field'
import { Spinner } from './Spinner'

// Leaflet is only downloaded when someone opens the map to place a pin.
const PinPicker = lazy(() => import('./PinPicker'))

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
  serverError?: ReactNode
}

/** What the map search last said about one stop, keyed by the stop's form id. */
type Lookup = { busy: true } | { busy: false; ok: boolean; text: string }

type HandleProps = HTMLAttributes<HTMLButtonElement> & { ref: (el: HTMLElement | null) => void }

/** One stop card that can be dragged by its handle (mouse, touch, or keyboard: Space, arrows, Space). */
function SortableStop({ id, children }: { id: string; children: (handle: HandleProps) => ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id })
  return (
    <div
      ref={setNodeRef}
      data-stop={id}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`card p-3 ${isDragging ? 'relative z-10 shadow-lg' : ''}`}
    >
      {children({ ref: setActivatorNodeRef, ...attributes, ...listeners })}
    </div>
  )
}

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
  const [startDate, endDate] = useWatch({ control, name: ['startDate', 'endDate'] })

  const [lookups, setLookups] = useState<Record<string, Lookup>>({})
  /** The stop whose "place by hand" map is open. Only one at a time. */
  const [pickerFor, setPickerFor] = useState<string | null>(null)
  /** Stops whose day / note / link fields have been opened by hand. */
  const [detailsOpen, setDetailsOpen] = useState<Record<string, boolean>>({})
  // Read out by screen readers when stops are added, moved, removed or found on the map.
  const [announcement, setAnnouncement] = useState('')
  const list = useRef<HTMLFieldSetElement>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  // Where keyboard focus should go once the list has re-drawn after a move or a removal.
  const focusNext = useRef<(() => void) | null>(null)
  /** The stops' form ids in their current order. */
  const ids = useRef<string[]>([])

  const sensors = useSensors(
    // A small distance before a drag starts, so tapping the handle does nothing surprising.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  useEffect(() => {
    ids.current = fields.map((f) => f.id)
    focusNext.current?.()
    focusNext.current = null
  }, [fields])

  function stopLabel(i: number) {
    return getValues(`stops.${i}.name`).trim() || `Stop ${i + 1}`
  }

  function onAdd() {
    append({ ...EMPTY_STOP })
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

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    const from = fields.findIndex((f) => f.id === active.id)
    const to = fields.findIndex((f) => f.id === over.id)
    if (from !== -1 && to !== -1) move(from, to)
  }

  function onRemove(i: number) {
    const label = stopLabel(i)
    if (pickerFor === fields[i].id) setPickerFor(null)
    remove(i)
    setAnnouncement(`${label} removed.`)
    focusNext.current = () => addButton.current?.focus()
  }

  function setPin(i: number, lat: number | null, lng: number | null) {
    setValue(`stops.${i}.lat`, lat, { shouldDirty: true })
    setValue(`stops.${i}.lng`, lng, { shouldDirty: true })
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
        setPin(index, place.lat, place.lng)
        result = { busy: false, ok: true, text: `Found: ${place.label || name}` }
      } else {
        result = { busy: false, ok: false, text: `Could not find "${name}". Try a fuller name, or place it on the map by hand.` }
      }
    } catch (e) {
      result = { busy: false, ok: false, text: e instanceof Error ? e.message : 'The map search failed. Try again.' }
    }
    setLookups((l) => ({ ...l, [id]: result }))
    setAnnouncement(result.text)
  }

  function onPlaced(id: string, lat: number, lng: number) {
    const index = ids.current.indexOf(id)
    if (index === -1) return
    setPin(index, lat, lng)
    setLookups((l) => ({ ...l, [id]: { busy: false, ok: true, text: 'Placed by hand.' } }))
    setAnnouncement(`${stopLabel(index)} placed on the map.`)
  }

  function onUnpin(i: number) {
    setPin(i, null, null)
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
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={fields.map((f) => f.id)} strategy={verticalListSortingStrategy}>
            {fields.map((field, i) => {
              const lookup = lookups[field.id]
              const stop = stops?.[i]
              const position = stop?.lat != null && stop?.lng != null ? { lat: stop.lat, lng: stop.lng } : null
              const stopErrors = errors.stops?.[i]
              const hasDetails = !!(stop?.stopDate || stop?.notes || stop?.url)
              const showDetails = detailsOpen[field.id] ?? (hasDetails || !!(stopErrors?.stopDate || stopErrors?.notes || stopErrors?.url))
              const picking = pickerFor === field.id
              // Open the hand-placement map near the last stop before this one that has a position.
              const near = (stops ?? []).slice(0, i).reverse().find((s) => s?.lat != null && s?.lng != null)
              return (
                <SortableStop key={field.id} id={field.id}>
                  {(handle) => (
                    <>
                      <div className="mb-2 flex items-center gap-2">
                        <button type="button" {...handle} aria-label={`Drag to reorder stop ${i + 1}`} className="btn btn-sm btn-secondary cursor-grab touch-none px-2 text-stone-500">
                          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                            <circle cx="5" cy="3" r="1.5" /><circle cx="11" cy="3" r="1.5" /><circle cx="5" cy="8" r="1.5" /><circle cx="11" cy="8" r="1.5" /><circle cx="5" cy="13" r="1.5" /><circle cx="11" cy="13" r="1.5" />
                          </svg>
                        </button>
                        <button type="button" data-move="up" disabled={i === 0} onClick={() => onMove(i, i - 1)} aria-label={`Move stop ${i + 1} up`} className="btn btn-sm btn-secondary">
                          Up
                        </button>
                        <button type="button" data-move="down" disabled={i === fields.length - 1} onClick={() => onMove(i, i + 1)} aria-label={`Move stop ${i + 1} down`} className="btn btn-sm btn-secondary">
                          Down
                        </button>
                        <button type="button" onClick={() => onRemove(i)} aria-label={`Remove stop ${i + 1}`} className="btn btn-sm btn-danger ml-auto">
                          Remove
                        </button>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
                        <Field label={`Stop ${i + 1} name`} autoComplete="off" error={stopErrors?.name} {...register(`stops.${i}.name`)} />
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
                        <button type="button" disabled={lookup?.busy} onClick={() => onFind(i)} aria-label={`Find stop ${i + 1} on the map`} className="btn btn-sm btn-secondary">
                          {lookup?.busy ? 'Searching...' : position ? 'Find again' : 'Find on map'}
                        </button>
                        <button
                          type="button"
                          aria-expanded={picking}
                          onClick={() => setPickerFor(picking ? null : field.id)}
                          aria-label={picking ? `Close the map for stop ${i + 1}` : `Place stop ${i + 1} by hand`}
                          className="btn btn-sm btn-secondary"
                        >
                          {picking ? 'Close map' : position ? 'Adjust pin' : 'Place by hand'}
                        </button>
                        {position && (
                          <button type="button" onClick={() => onUnpin(i)} aria-label={`Unpin stop ${i + 1}`} className="btn btn-sm btn-secondary">
                            Unpin
                          </button>
                        )}
                        <button
                          type="button"
                          aria-expanded={showDetails}
                          onClick={() => setDetailsOpen((d) => ({ ...d, [field.id]: !showDetails }))}
                          aria-label={`${showDetails ? 'Hide' : 'Show'} details for stop ${i + 1}`}
                          className="btn btn-sm btn-secondary"
                        >
                          {showDetails ? 'Hide details' : hasDetails ? 'Edit details' : 'Add details'}
                        </button>
                      </div>
                      <p className={`mt-2 text-sm ${lookup && !lookup.busy && !lookup.ok ? 'text-red-700' : 'text-stone-600'}`}>
                        {lookup && !lookup.busy ? lookup.text : position ? 'On the map.' : 'Not on the map yet.'}
                      </p>

                      {picking && (
                        <Suspense fallback={<Spinner />}>
                          <PinPicker
                            value={position}
                            near={near?.lat != null && near?.lng != null ? { lat: near.lat, lng: near.lng } : null}
                            label={stop?.name?.trim() || `stop ${i + 1}`}
                            onChange={(lat, lng) => onPlaced(field.id, lat, lng)}
                          />
                        </Suspense>
                      )}

                      {/* Kept in the page (just hidden) when closed, so what was typed is never lost. */}
                      <div hidden={!showDetails} className="mt-3 space-y-3 border-t border-stone-200 pt-3">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Field label={`Day of stop ${i + 1}`} type="date" min={startDate || undefined} max={endDate || undefined} error={stopErrors?.stopDate} {...register(`stops.${i}.stopDate`)} />
                          <Field label={`Link for stop ${i + 1}`} type="url" inputMode="url" placeholder="https://" autoComplete="off" error={stopErrors?.url} {...register(`stops.${i}.url`)} />
                        </div>
                        <div>
                          <label htmlFor={`stops.${i}.notes`} className="block text-sm font-medium">
                            Note for stop {i + 1}
                          </label>
                          <textarea
                            id={`stops.${i}.notes`}
                            rows={2}
                            aria-invalid={stopErrors?.notes ? true : undefined}
                            aria-describedby={stopErrors?.notes ? `stops.${i}.notes-error` : undefined}
                            className="input"
                            {...register(`stops.${i}.notes`)}
                          />
                          {stopErrors?.notes && (
                            <p id={`stops.${i}.notes-error`} className="mt-1 text-sm text-red-700">
                              {stopErrors.notes.message}
                            </p>
                          )}
                        </div>
                      </div>
                    </>
                  )}
                </SortableStop>
              )
            })}
          </SortableContext>
        </DndContext>
        {errors.stops?.root && <p className="text-sm text-red-700">{errors.stops.root.message}</p>}
        <button ref={addButton} type="button" disabled={fields.length >= MAX_STOPS} onClick={onAdd} className="btn btn-sm bg-green-700 text-white hover:bg-green-800">
          Add stop
        </button>
        <p className="text-sm text-stone-600">
          Put stops on the map to see the route and distances on the trip page. &ldquo;Find on map&rdquo; looks the name up on OpenStreetMap; &ldquo;Place by hand&rdquo; lets you
          drop the pin yourself.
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
        <div role="alert" className="text-sm text-red-700">
          {serverError}
        </div>
      )}
      <button disabled={isSubmitting} className="btn btn-primary w-full sm:w-auto">
        {isSubmitting ? 'Saving...' : submitLabel}
      </button>
    </form>
  )
}
