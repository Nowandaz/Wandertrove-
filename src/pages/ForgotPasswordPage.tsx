import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { Field } from '../components/Field'
import { forgotPasswordSchema, type ForgotPasswordValues } from '../lib/schemas'
import { supabase } from '../lib/supabase'
import { usePageTitle } from '../lib/usePageTitle'

export function ForgotPasswordPage() {
  usePageTitle('Reset your password')
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordValues>({ resolver: zodResolver(forgotPasswordSchema) })

  async function onSubmit({ email }: ForgotPasswordValues) {
    setFormError(null)
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` })
    // Too many requests is worth telling the person about. Anything else gets the same answer as
    // success, so this form cannot be used to find out which emails have accounts.
    if (error?.status === 429) {
      setFormError('Too many attempts. Wait a minute, then try again.')
      return
    }
    setSentTo(email)
  }

  if (sentTo) {
    return (
      <div className="mx-auto mt-8 max-w-sm">
        <h1 className="mb-2 text-2xl font-bold">Check your email</h1>
        <p>
          If there is an account for <strong className="break-words">{sentTo}</strong>, we have sent it a link to choose a new password. It can take a minute to arrive; check your spam folder too.
        </p>
        <Link to="/login" className="link mt-4 inline-block">
          Back to log in
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto mt-8 max-w-sm">
      <h1 className="mb-2 text-2xl font-bold">Reset your password</h1>
      <p className="mb-4 text-stone-600">Enter your email and we will send you a link to choose a new password.</p>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Field label="Email" type="email" autoComplete="email" error={errors.email} {...register('email')} />
        {formError && (
          <p role="alert" className="text-sm text-red-700">
            {formError}
          </p>
        )}
        <button disabled={isSubmitting} className="btn btn-primary w-full">
          {isSubmitting ? 'Sending...' : 'Send reset link'}
        </button>
      </form>
      <p className="mt-4 text-sm">
        Remembered it?{' '}
        <Link to="/login" className="link">
          Log in
        </Link>
      </p>
    </div>
  )
}
