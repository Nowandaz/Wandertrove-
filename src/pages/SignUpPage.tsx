import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { Field } from '../components/Field'
import { supabase } from '../lib/supabase'
import { signUpSchema, type SignUpValues } from '../lib/schemas'
import { escapeLike } from '../lib/search'
import { usePageTitle } from '../lib/usePageTitle'

export function SignUpPage() {
  usePageTitle('Sign up')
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

    // Friendly pre-check, ignoring case ("Amy" and "amy" count as the same name).
    // The database's unique rule is still the real guard against races.
    const { data: taken } = await supabase.from('profiles').select('id').ilike('username', escapeLike(values.username)).limit(1).maybeSingle()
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
      // This is what Supabase reports when the profile could not be created, which in practice means
      // someone took the username a moment ago.
      if (/database error/i.test(error.message)) setError('username', { message: 'That username is taken' })
      else setFormError(error.message)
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
        <Link to="/login" className="link mt-4 inline-block">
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
        <Field label="Username" autoComplete="username" autoCapitalize="none" spellCheck={false} hint="Shown on trips you make public." error={errors.username} {...register('username')} />
        <Field label="Email" type="email" autoComplete="email" error={errors.email} {...register('email')} />
        <Field label="Password" type="password" autoComplete="new-password" hint="At least 8 characters." error={errors.password} {...register('password')} />
        {formError && (
          <p role="alert" className="text-sm text-red-700">
            {formError}
          </p>
        )}
        <button disabled={isSubmitting} className="btn btn-primary w-full">
          {isSubmitting ? 'Creating account...' : 'Sign up'}
        </button>
      </form>
      <p className="mt-4 text-sm">
        Already registered?{' '}
        <Link to="/login" className="link">
          Log in
        </Link>
      </p>
    </div>
  )
}
