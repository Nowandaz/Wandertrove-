import type { Session, User } from '@supabase/supabase-js'
import { createContext } from 'react'

export interface AuthState {
  session: Session | null
  user: User | null
  /** True until the first session check finishes. */
  loading: boolean
}

export const AuthContext = createContext<AuthState | null>(null)
