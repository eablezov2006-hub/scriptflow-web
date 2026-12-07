'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { AuthModal, type AuthModalReason } from '@/components/auth-modal'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'
import { DEFAULT_GUEST_USAGE, type UsageStatus } from '@/lib/usage-types'

type RedeemResult = {
  ok: boolean
  message: string
}

type UsageAuthContextValue = {
  usage: UsageStatus
  isLoadingUsage: boolean
  refreshUsage: () => Promise<UsageStatus | null>
  applyUsage: (next: UsageStatus) => void
  openAuthModal: (reason?: AuthModalReason) => void
  signOut: () => Promise<void>
  redeemCode: (code: string) => Promise<RedeemResult>
}

const UsageAuthContext = createContext<UsageAuthContextValue | null>(null)

export function UsageAuthProvider({ children }: { children: ReactNode }) {
  const [usage, setUsage] = useState<UsageStatus>(DEFAULT_GUEST_USAGE)
  const [isLoadingUsage, setIsLoadingUsage] = useState(true)
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [authModalReason, setAuthModalReason] = useState<AuthModalReason>('signin')

  const refreshUsage = useCallback(async (): Promise<UsageStatus | null> => {
    try {
      const response = await fetch('/api/usage', {
        method: 'GET',
        cache: 'no-store',
      })
      if (!response.ok) return null
      const data = (await response.json()) as { usage?: UsageStatus }
      if (data.usage) {
        setUsage(data.usage)
        return data.usage
      }
      return null
    } catch {
      return null
    } finally {
      setIsLoadingUsage(false)
    }
  }, [])

  useEffect(() => {
    void refreshUsage()

    const supabase = createSupabaseBrowserClient()
    if (!supabase) return

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void refreshUsage()
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [refreshUsage])

  const applyUsage = useCallback((next: UsageStatus) => {
    setUsage(next)
    setIsLoadingUsage(false)
  }, [])

  const openAuthModal = useCallback((reason: AuthModalReason = 'signin') => {
    setAuthModalReason(reason)
    setAuthModalOpen(true)
  }, [])

  const signOut = useCallback(async () => {
    const supabase = createSupabaseBrowserClient()
    if (supabase) {
      await supabase.auth.signOut()
    }
    await refreshUsage()
  }, [refreshUsage])

  const redeemCode = useCallback(async (code: string): Promise<RedeemResult> => {
    try {
      const response = await fetch('/api/pro/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      })
      const data = (await response.json()) as {
        ok?: boolean
        message?: string
        error?: string
        usage?: UsageStatus
      }
      if (!response.ok || !data.ok) {
        return {
          ok: false,
          message: data.error || 'Invalid code. Please check your purchase receipt.',
        }
      }
      if (data.usage) {
        setUsage(data.usage)
      } else {
        await refreshUsage()
      }
      return {
        ok: true,
        message: data.message || 'Lifetime Pass activated! Unlimited generations unlocked.',
      }
    } catch {
      return {
        ok: false,
        message: 'Network error while verifying your access code. Please try again.',
      }
    }
  }, [refreshUsage])

  const value = useMemo<UsageAuthContextValue>(
    () => ({
      usage,
      isLoadingUsage,
      refreshUsage,
      applyUsage,
      openAuthModal,
      signOut,
      redeemCode,
    }),
    [usage, isLoadingUsage, refreshUsage, applyUsage, openAuthModal, signOut, redeemCode],
  )

  return (
    <UsageAuthContext.Provider value={value}>
      {children}
      <AuthModal
        open={authModalOpen}
        onOpenChange={setAuthModalOpen}
        reason={authModalReason}
        onAuthSuccess={async () => {
          await refreshUsage()
        }}
      />
    </UsageAuthContext.Provider>
  )
}

export function useUsageAuth() {
  const context = useContext(UsageAuthContext)
  if (!context) {
    throw new Error('useUsageAuth must be used within UsageAuthProvider')
  }
  return context
}
