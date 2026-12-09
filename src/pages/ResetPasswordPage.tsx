import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { Field } from '../components/Field'
import { Spinner } from '../components/Spinner'
import { passwordSchema, type PasswordValues } from '../lib/schemas'
import { supabase } from '../lib/supabase'
import { usePageTitle } from '../lib/usePageTitle'

/** Where the emailed reset link lands. Supabase signs the person in from the link, then they pick a new password. */
export function ResetPasswordPage() {
  usePageTitle('Choose a new password')
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<PasswordValues>({ resolver: zodResolver(passwordSchema) })

  async function onSubmit(values: PasswordValues) {
    setFormError(null)
    const { error } = await supabase.auth.updateUser({ password: values.password })
    if (error) {
      setFormError(error.message)
      return
    }
    navigate('/trips', { replace: true })
  }

  if (loading) return <Spinner />

  // No session means the link was wrong, already used, or has expired.
  if (!user) {
    return (
      <div className="mx-auto mt-8 max-w-sm">
        <h1 className="mb-2 text-2xl font-bold">This link no longer works</h1>
        <p>Reset links can be used once and expire after a while. Ask for a new one and use it straight away.</p>
        <Link to="/forgot-password" className="btn btn-primary mt-4">
          Send a new link
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto mt-8 max-w-sm">
      <h1 className="mb-4 text-2xl font-bold">Choose a new password</h1>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Field label="New password" type="password" autoComplete="new-password" hint="At least 8 characters." error={errors.password} {...register('password')} />
        <Field label="Confirm new password" type="password" autoComplete="new-password" error={errors.confirm} {...register('confirm')} />
        {formError && (
          <p role="alert" className="text-sm text-red-700">
            {formError}
          </p>
        )}
        <button disabled={isSubmitting} className="btn btn-primary w-full">
          {isSubmitting ? 'Saving...' : 'Save new password'}
        </button>
      </form>
    </div>
  )
}
