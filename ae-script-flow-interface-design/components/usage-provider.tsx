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
import { DEFAULT_USAGE, type UsageStatus } from '@/lib/usage-types'

type RedeemResult = {
  ok: boolean
  message: string
}

type UsageContextValue = {
  usage: UsageStatus
  isLoadingUsage: boolean
  refreshUsage: () => Promise<UsageStatus | null>
  applyUsage: (next: UsageStatus) => void
  redeemCode: (code: string) => Promise<RedeemResult>
}

const UsageContext = createContext<UsageContextValue | null>(null)

export function UsageProvider({ children }: { children: ReactNode }) {
  const [usage, setUsage] = useState<UsageStatus>(DEFAULT_USAGE)
  const [isLoadingUsage, setIsLoadingUsage] = useState(true)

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
  }, [refreshUsage])

  const applyUsage = useCallback((next: UsageStatus) => {
    setUsage(next)
    setIsLoadingUsage(false)
  }, [])

  const redeemCode = useCallback(
    async (code: string): Promise<RedeemResult> => {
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
    },
    [refreshUsage],
  )

  const value = useMemo<UsageContextValue>(
    () => ({
      usage,
      isLoadingUsage,
      refreshUsage,
      applyUsage,
      redeemCode,
    }),
    [usage, isLoadingUsage, refreshUsage, applyUsage, redeemCode],
  )

  return <UsageContext.Provider value={value}>{children}</UsageContext.Provider>
}

export function useUsage() {
  const context = useContext(UsageContext)
  if (!context) {
    throw new Error('useUsage must be used within UsageProvider')
  }
  return context
}
