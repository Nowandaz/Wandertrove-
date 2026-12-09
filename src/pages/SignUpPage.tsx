import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { Field } from '../components/Field'
import { supabase } from '../lib/supabase'
import { signUpSchema, type SignUpValues } from '../lib/schemas'

export function SignUpPage() {
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  const [checkEmail, setCheckEmail] = useState(false)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignUpValues>({ resolver: zodResolver(signUpSchema) })

  async function onSubmit(values: SignUpValues) {
    setFormError(null)

    // Friendly pre-check. The database's unique constraint is still the real guard against races.
    const { data: taken } = await supabase.from('profiles').select('id').eq('username', values.username).maybeSingle()
    if (taken) {
      setError('username', { message: 'That username is taken' })
      return
    }

    // username and display_name are read by the handle_new_user trigger to create the profile.
    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: { data: { username: values.username, display_name: values.displayName } },
    })
    if (error) {
      setFormError(error.message)
      return
    }
    // With email confirmation switched on in Supabase there is no session yet.
    if (data.session) navigate('/trips', { replace: true })
    else setCheckEmail(true)
  }

  if (checkEmail) {
    return (
      <div className="mx-auto mt-8 max-w-sm">
        <h1 className="mb-2 text-2xl font-bold">Check your email</h1>
        <p>We sent you a link to confirm your account. After confirming, you can log in.</p>
        <Link to="/login" className="mt-4 inline-block text-amber-800 underline">
          Go to log in
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto mt-8 max-w-sm">
      <h1 className="mb-4 text-2xl font-bold">Create your account</h1>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Field label="Name" autoComplete="name" error={errors.displayName} {...register('displayName')} />
        <Field label="Username" autoComplete="username" error={errors.username} {...register('username')} />
        <Field label="Email" type="email" autoComplete="email" error={errors.email} {...register('email')} />
        <Field label="Password" type="password" autoComplete="new-password" error={errors.password} {...register('password')} />
        {formError && (
          <p role="alert" className="text-sm text-red-700">
            {formError}
          </p>
        )}
        <button disabled={isSubmitting} className="w-full rounded bg-amber-800 py-2 font-medium text-white hover:bg-amber-900 disabled:opacity-60">
          {isSubmitting ? 'Creating account...' : 'Sign up'}
        </button>
      </form>
      <p className="mt-4 text-sm">
        Already registered?{' '}
        <Link to="/login" className="text-amber-800 underline">
          Log in
        </Link>
      </p>
    </div>
  )
}
