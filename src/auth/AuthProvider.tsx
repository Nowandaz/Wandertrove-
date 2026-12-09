import type { Session } from '@supabase/supabase-js'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { forgetSavedData } from '../lib/queryClient'
import { supabase } from '../lib/supabase'
import { AuthContext, type AuthState } from './AuthContext'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  // undefined until the first session check, then the signed-in user's id (or null).
  const lastUserId = useRef<string | null | undefined>(undefined)

  useEffect(() => {
    // onAuthStateChange fires once with the stored session, then on every login/logout/refresh.
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      const userId = next?.user.id ?? null
      const previous = lastUserId.current
      lastUserId.current = userId
      setSession(next)
      setLoading(false)
      // A different person (or nobody) is now signed in: forget everything fetched for the last one,
      // so private trips never linger on screen, in memory or in the offline copy. Also covers logging out in another tab.
      // Deferred because Supabase asks that its client is not called from inside this callback.
      if (previous !== undefined && previous !== userId) setTimeout(() => void forgetSavedData(), 0)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const value = useMemo<AuthState>(() => ({ session, user: session?.user ?? null, loading }), [session, loading])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
