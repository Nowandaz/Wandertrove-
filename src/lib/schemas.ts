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

export const tripSchema = z
  .object({
    name: z.string().trim().min(1, 'Give your trip a name').max(255),
    location: z.string().trim().min(1, 'Enter a location').max(255),
    startDate: z.string().min(1, 'Pick a start date'),
    endDate: z.string().min(1, 'Pick an end date'),
    notes: z.string().max(5000, 'Notes are limited to 5000 characters'),
    isPublic: z.boolean(),
    stops: z.array(
      z.object({
        name: z.string().trim().min(1, 'Name this stop').max(255),
        type: z.enum(STOP_TYPES),
      }),
    ),
  })
  .refine((t) => !t.startDate || !t.endDate || t.endDate >= t.startDate, {
    path: ['endDate'],
    message: 'End date cannot be before the start date',
  })

export type TripFormValues = z.infer<typeof tripSchema>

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
