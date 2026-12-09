import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <div className="mt-8 text-center">
      <h1 className="text-2xl font-bold">Page not found</h1>
      <Link to="/" className="mt-4 inline-block text-amber-800 underline">
        Back to home
      </Link>
    </div>
  )
}
