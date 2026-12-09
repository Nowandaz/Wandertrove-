export function Spinner() {
  return (
    <div role="status" aria-label="Loading" className="flex justify-center p-10">
      <div className="size-8 animate-spin rounded-full border-4 border-stone-300 border-t-amber-700 motion-reduce:hidden" />
      <span aria-hidden="true" className="hidden text-stone-600 motion-reduce:inline">
        Loading...
      </span>
    </div>
  )
}
