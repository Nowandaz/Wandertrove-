import type { InputHTMLAttributes } from 'react'
import type { FieldError } from 'react-hook-form'

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: FieldError
}

export function Field({ label, error, id, ...input }: Props) {
  const inputId = id ?? input.name
  return (
    <div>
      <label htmlFor={inputId} className="block text-sm font-medium">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${inputId}-error` : undefined}
        className="mt-1 w-full rounded border border-stone-300 bg-white px-3 py-2 focus:border-amber-700 focus:outline-none aria-[invalid=true]:border-red-600"
        {...input}
      />
      {error && (
        <p id={`${inputId}-error`} className="mt-1 text-sm text-red-700">
          {error.message}
        </p>
      )}
    </div>
  )
}
