import { useEffect } from 'react'

const APP = 'WanderTrove'

/** Sets the browser tab title, which is also what screen readers announce when a page opens. */
export function usePageTitle(title?: string | null) {
  useEffect(() => {
    document.title = title ? `${title} · ${APP}` : APP
  }, [title])
}
