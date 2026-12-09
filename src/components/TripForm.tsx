import { zodResolver } from '@hookform/resolvers/zod'
import { useFieldArray, useForm } from 'react-hook-form'
import { STOP_TYPES, tripSchema, type TripFormValues } from '../lib/schemas'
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

export function TripForm({ initialValues = EMPTY, submitLabel, onSubmit, serverError }: Props) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<TripFormValues>({ resolver: zodResolver(tripSchema), defaultValues: initialValues })
  const { fields, append, remove, move } = useFieldArray({ control, name: 'stops' })

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <Field label="Trip name" error={errors.name} {...register('name')} />
      <Field label="Location" error={errors.location} {...register('location')} />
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
          className="mt-1 w-full rounded border border-stone-300 bg-white px-3 py-2 focus:border-amber-700 focus:outline-none"
          {...register('notes')}
        />
        {errors.notes && <p className="mt-1 text-sm text-red-700">{errors.notes.message}</p>}
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Stop points</legend>
        {fields.length === 0 && <p className="text-sm text-stone-600">No stops yet.</p>}
        {fields.map((field, i) => (
          <div key={field.id} className="rounded border border-stone-300 bg-white p-3">
            <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
              <Field label={`Stop ${i + 1} name`} error={errors.stops?.[i]?.name} {...register(`stops.${i}.name`)} />
              <div>
                <label htmlFor={`stops.${i}.type`} className="block text-sm font-medium">
                  Type
                </label>
                <select
                  id={`stops.${i}.type`}
                  className="mt-1 w-full rounded border border-stone-300 bg-white px-3 py-2"
                  {...register(`stops.${i}.type`)}
                >
                  {STOP_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="mt-2 flex gap-2 text-sm">
              <button type="button" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={`Move stop ${i + 1} up`} className="rounded border border-stone-300 px-2 py-1 disabled:opacity-40">
                Up
              </button>
              <button type="button" disabled={i === fields.length - 1} onClick={() => move(i, i + 1)} aria-label={`Move stop ${i + 1} down`} className="rounded border border-stone-300 px-2 py-1 disabled:opacity-40">
                Down
              </button>
              <button type="button" onClick={() => remove(i)} aria-label={`Remove stop ${i + 1}`} className="rounded border border-red-300 px-2 py-1 text-red-700">
                Remove
              </button>
            </div>
          </div>
        ))}
        <button type="button" onClick={() => append({ name: '', type: 'food' })} className="rounded bg-green-700 px-3 py-2 text-sm text-white hover:bg-green-800">
          Add stop
        </button>
      </fieldset>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" {...register('isPublic')} />
        Make this trip public (visible to everyone on Explore)
      </label>

      {serverError && (
        <p role="alert" className="text-sm text-red-700">
          {serverError}
        </p>
      )}
      <button disabled={isSubmitting} className="rounded bg-amber-800 px-4 py-2 font-medium text-white hover:bg-amber-900 disabled:opacity-60">
        {isSubmitting ? 'Saving...' : submitLabel}
      </button>
    </form>
  )
}
