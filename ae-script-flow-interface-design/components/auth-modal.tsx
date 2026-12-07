'use client'

import { useState, type FormEvent } from 'react'
import { Loader2, Lock, Mail, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { createSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase/client'

export type AuthModalReason = 'signin' | 'guest_limit'

export function AuthModal({
  open,
  onOpenChange,
  reason,
  onAuthSuccess,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  reason: AuthModalReason
  onAuthSuccess: () => Promise<void>
}) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isOAuthLoading, setIsOAuthLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [infoMessage, setInfoMessage] = useState<string | null>(null)

  const supabaseConfigured = isSupabaseConfigured()

  function resetMessages() {
    setErrorMessage(null)
    setInfoMessage(null)
  }

  async function handleGoogleSignIn() {
    resetMessages()
    const supabase = createSupabaseBrowserClient()
    if (!supabase) {
      setErrorMessage(
        'Supabase Auth is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your environment.',
      )
      return
    }

    setIsOAuthLoading(true)
    const redirectTo = `${window.location.origin}/auth/callback`
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
      },
    })

    if (error) {
      setErrorMessage(error.message)
      setIsOAuthLoading(false)
    }
  }

  async function handleEmailSubmit(e: FormEvent) {
    e.preventDefault()
    resetMessages()

    const supabase = createSupabaseBrowserClient()
    if (!supabase) {
      setErrorMessage(
        'Supabase Auth is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your environment.',
      )
      return
    }

    const trimmedEmail = email.trim()
    if (!trimmedEmail || password.length < 6) {
      setErrorMessage('Please enter a valid email and a password of at least 6 characters.')
      return
    }

    setIsSubmitting(true)
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        })
        if (error) {
          setErrorMessage(error.message)
          return
        }
        await onAuthSuccess()
        setPassword('')
        onOpenChange(false)
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        })
        if (error) {
          setErrorMessage(error.message)
          return
        }
        if (data.session) {
          await onAuthSuccess()
          setPassword('')
          onOpenChange(false)
        } else {
          setInfoMessage(
            'Account created! Check your inbox for the confirmation link, then sign in to unlock your bonus free tries.',
          )
        }
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) resetMessages()
        onOpenChange(next)
      }}
    >
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto border border-border bg-card p-0 ring-0 shadow-2xl shadow-black/60 duration-200 sm:max-w-md">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-[radial-gradient(ellipse_75%_100%_at_50%_0%,oklch(0.63_0.22_293/0.25),transparent_70%)]"
        />

        <DialogHeader className="relative items-center px-6 pt-8 pb-5 text-center">
          <span className="mb-2 flex size-11 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-cyan text-primary-foreground shadow-[0_0_32px_-6px] shadow-primary/70">
            {reason === 'guest_limit' ? (
              <Sparkles className="size-5" aria-hidden="true" />
            ) : (
              <Lock className="size-5" aria-hidden="true" />
            )}
          </span>
          <DialogTitle className="text-xl font-semibold tracking-tight text-balance">
            {reason === 'guest_limit'
              ? 'Unlock 3 more free generations'
              : mode === 'signin'
                ? 'Sign in to AE ScriptFlow'
                : 'Create your free account'}
          </DialogTitle>
          <DialogDescription className="max-w-sm text-pretty text-muted-foreground">
            {reason === 'guest_limit'
              ? "You've used your 2 free guest generations. Sign in to unlock 3 more free generations."
              : 'Sign in to get up to 5 free generations total and sync your Pro access across devices.'}
          </DialogDescription>
        </DialogHeader>

        <div className="relative px-6 pb-6">
          {!supabaseConfigured && (
            <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-amber-200">
              Supabase environment variables are not configured yet. Set{' '}
              <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
              <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to enable sign-in.
            </div>
          )}

          <Button
            type="button"
            variant="outline"
            disabled={isOAuthLoading || isSubmitting || !supabaseConfigured}
            onClick={handleGoogleSignIn}
            className="h-11 w-full rounded-xl border-border bg-background/70 text-sm font-medium hover:bg-secondary/80"
          >
            {isOAuthLoading ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <svg className="size-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.24-.92 2.29-1.97 2.99v2.48h3.19c1.86-1.72 2.94-4.25 2.94-7.25 0-.4-.04-.8-.1-1.2z"
                />
                <path
                  fill="currentColor"
                  d="M12.17 22c2.65 0 4.88-.88 6.5-2.38l-3.19-2.48c-.88.59-2 .94-3.31.94-2.54 0-4.7-1.72-5.47-4.03H3.4v2.54A9.83 9.83 0 0 0 12.17 22z"
                />
                <path
                  fill="currentColor"
                  d="M6.7 14.05A5.9 5.9 0 0 1 6.39 12c0-.71.12-1.4.31-2.05V7.41H3.4A9.83 9.83 0 0 0 2.34 12c0 1.59.38 3.1 1.06 4.59z"
                />
                <path
                  fill="currentColor"
                  d="M12.17 5.92c1.44 0 2.74.5 3.76 1.47l2.82-2.82C17.04 2.98 14.82 2 12.17 2A9.83 9.83 0 0 0 3.4 7.41l3.3 2.54c.77-2.31 2.93-4.03 5.47-4.03z"
                />
              </svg>
            )}
            Continue with Google
          </Button>

          <div className="my-4 flex items-center gap-3">
            <span className="h-px flex-1 bg-border" />
            <span className="text-[11px] uppercase tracking-wider text-muted-foreground">
              or with email
            </span>
            <span className="h-px flex-1 bg-border" />
          </div>

          <form onSubmit={handleEmailSubmit} className="flex flex-col gap-3">
            <div>
              <label htmlFor="auth-email" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@studio.com"
                className="h-10 w-full rounded-xl border border-input bg-background/60 px-3.5 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus-visible:border-primary/60 focus-visible:ring-3 focus-visible:ring-primary/20"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="h-10 w-full rounded-xl border border-input bg-background/60 px-3.5 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus-visible:border-primary/60 focus-visible:ring-3 focus-visible:ring-primary/20"
              />
            </div>

            {errorMessage && (
              <p
                role="alert"
                className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {errorMessage}
              </p>
            )}

            {infoMessage && (
              <p
                role="status"
                className="rounded-xl border border-cyan/30 bg-cyan/10 px-3 py-2 text-xs text-cyan"
              >
                {infoMessage}
              </p>
            )}

            <Button
              type="submit"
              disabled={isSubmitting || isOAuthLoading || !supabaseConfigured}
              className="mt-1 h-11 w-full rounded-xl bg-gradient-to-r from-primary to-cyan text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              {isSubmitting ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Mail className="size-4" aria-hidden="true" />
              )}
              {mode === 'signin' ? 'Sign In' : 'Create Free Account'}
            </Button>
          </form>

          <p className="mt-4 text-center text-xs text-muted-foreground">
            {mode === 'signin' ? "Don't have an account? " : 'Already have an account? '}
            <button
              type="button"
              onClick={() => {
                resetMessages()
                setMode((prev) => (prev === 'signin' ? 'signup' : 'signin'))
              }}
              className="font-medium text-foreground underline decoration-muted-foreground/60 underline-offset-4 hover:text-cyan"
            >
              {mode === 'signin' ? 'Create one free' : 'Sign in'}
            </button>
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
