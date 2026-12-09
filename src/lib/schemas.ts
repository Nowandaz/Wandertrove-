import { z } from 'zod'

export const loginSchema = z.object({
  email: z.email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
})

export const signUpSchema = z.object({
  email: z.email('Enter a valid email address'),
  username: z
    .string()
    .regex(/^[A-Za-z0-9_]{3,30}$/, '3-30 characters: letters, numbers and underscores only'),
  displayName: z.string().trim().min(1, 'Enter your name').max(100),
  password: z.string().min(8, 'Use at least 8 characters'),
})

export type LoginValues = z.infer<typeof loginSchema>
export type SignUpValues = z.infer<typeof signUpSchema>

export const STOP_TYPES = ['fuel', 'food', 'sleep', 'sight', 'other'] as const
export const STOP_TYPE_LABELS: Record<(typeof STOP_TYPES)[number], string> = {
  fuel: 'Fuel',
  food: 'Food',
  sleep: 'Sleep',
  sight: 'Sight',
  other: 'Other',
}
export const MAX_STOPS = 50

const stopSchema = z
  .object({
    name: z.string().trim().min(1, 'Name this stop').max(255),
    type: z.enum(STOP_TYPES),
    // Where the stop is on the map. Both empty means it has no pin.
    lat: z.number().min(-90).max(90).nullable(),
    lng: z.number().min(-180).max(180).nullable(),
    // Optional details. Empty text means "not set".
    stopDate: z.string(),
    notes: z.string().max(1000, 'Stop notes are limited to 1000 characters'),
    url: z
      .string()
      .trim()
      .max(2000, 'That link is too long')
      .refine((v) => v === '' || /^https?:\/\/\S+$/.test(v), 'Enter a full link starting with https://'),
  })
  .refine((s) => (s.lat === null) === (s.lng === null), { path: ['name'], message: 'This stop has half a map position. Find it on the map again.' })

/** A new, empty stop for the trip form. */
export const EMPTY_STOP = { name: '', type: 'food', lat: null, lng: null, stopDate: '', notes: '', url: '' } as const

export const tripSchema = z
  .object({
    name: z.string().trim().min(1, 'Give your trip a name').max(255, 'Keep the name under 255 characters'),
    location: z.string().trim().min(1, 'Enter a location').max(255, 'Keep the location under 255 characters'),
    startDate: z.string().min(1, 'Pick a start date'),
    endDate: z.string().min(1, 'Pick an end date'),
    notes: z.string().max(5000, 'Notes are limited to 5000 characters'),
    isPublic: z.boolean(),
    stops: z.array(stopSchema).max(MAX_STOPS, `A trip can have at most ${MAX_STOPS} stops`),
  })
  .refine((t) => !t.startDate || !t.endDate || t.endDate >= t.startDate, {
    path: ['endDate'],
    message: 'End date cannot be before the start date',
  })
  .superRefine((t, ctx) => {
    if (!t.startDate || !t.endDate || t.endDate < t.startDate) return
    t.stops.forEach((s, i) => {
      if (s.stopDate && (s.stopDate < t.startDate || s.stopDate > t.endDate)) {
        ctx.addIssue({ code: 'custom', path: ['stops', i, 'stopDate'], message: 'Pick a day during the trip' })
      }
    })
  })

export type TripFormValues = z.infer<typeof tripSchema>
export type StopFormValues = TripFormValues['stops'][number]

export const forgotPasswordSchema = z.object({ email: z.email('Enter a valid email address') })
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>

export const profileSchema = z.object({
  username: z.string().regex(/^[A-Za-z0-9_]{3,30}$/, '3-30 characters: letters, numbers and underscores only'),
  displayName: z.string().trim().min(1, 'Enter your name').max(100),
})

export const passwordSchema = z
  .object({
    password: z.string().min(8, 'Use at least 8 characters'),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' })

export type ProfileValues = z.infer<typeof profileSchema>
export type PasswordValues = z.infer<typeof passwordSchema>
