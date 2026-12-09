import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Field } from '../components/Field'
import { supabase } from '../lib/supabase'
import { loginSchema, type LoginValues } from '../lib/schemas'
import { usePageTitle } from '../lib/usePageTitle'

export function LoginPage() {
  usePageTitle('Log in')
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/trips'
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) })

  async function onSubmit(values: LoginValues) {
    setFormError(null)
    const { error } = await supabase.auth.signInWithPassword(values)
    if (error) {
      // Same message for wrong email or wrong password, so the form does not reveal which accounts exist.
      setFormError(error.message === 'Email not confirmed' ? 'Please confirm your email first.' : 'Wrong email or password.')
      return
    }
    navigate(from, { replace: true })
  }

  return (
    <div className="mx-auto mt-8 max-w-sm">
      <h1 className="mb-4 text-2xl font-bold">Log in</h1>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Field label="Email" type="email" autoComplete="email" error={errors.email} {...register('email')} />
        <Field label="Password" type="password" autoComplete="current-password" error={errors.password} {...register('password')} />
        {formError && (
          <p role="alert" className="text-sm text-red-700">
            {formError}
          </p>
        )}
        <button disabled={isSubmitting} className="btn btn-primary w-full">
          {isSubmitting ? 'Logging in...' : 'Log in'}
        </button>
      </form>
      <p className="mt-4 text-sm">
        <Link to="/forgot-password" className="link">
          Forgot your password?
        </Link>
      </p>
      <p className="mt-2 text-sm">
        New here?{' '}
        <Link to="/signup" className="link">
          Create an account
        </Link>
      </p>
    </div>
  )
}
