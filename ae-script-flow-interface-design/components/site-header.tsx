'use client'

import { Crown, LogOut, User } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Logo } from '@/components/logo'
import { useFreeGenerations } from '@/hooks/use-free-generations'

export function SiteHeader() {
  const { isAuthenticated, isPro, user, openAuthModal, signOut } = useFreeGenerations()

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <a href="/" className="flex items-center gap-2.5" aria-label="AE ScriptFlow home">
          <Logo />
          <span className="text-[15px] font-semibold tracking-tight">AE ScriptFlow</span>
          <span className="hidden rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-primary sm:inline-block">
            v1.0 Beta
          </span>
        </a>
        <nav className="flex items-center gap-2" aria-label="Account">
          {isAuthenticated ? (
            <div className="flex items-center gap-2">
              {user?.email && (
                <span
                  title={user.email}
                  className="hidden max-w-[180px] items-center gap-1.5 truncate rounded-lg border border-border bg-secondary/50 px-2.5 py-1.5 text-xs text-muted-foreground md:inline-flex"
                >
                  <User className="size-3.5 shrink-0 text-cyan" aria-hidden="true" />
                  <span className="truncate">{user.email}</span>
                </span>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => void signOut()}
                className="px-2.5 text-muted-foreground hover:text-foreground"
              >
                <LogOut className="size-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Sign Out</span>
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="lg"
              onClick={() => openAuthModal('signin')}
              className="px-3 text-muted-foreground hover:text-foreground"
            >
              Sign In
            </Button>
          )}

          {isPro ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-cyan/40 bg-cyan/10 px-3 py-1.5 text-xs font-semibold text-cyan">
              <Crown aria-hidden="true" className="size-3.5" />
              Pro Active
            </span>
          ) : (
            <a
              href="https://ernesstudio.gumroad.com/l/xbydw"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-primary to-cyan px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:opacity-90 transition-opacity"
            >
              <Crown aria-hidden="true" className="w-4 h-4" />
              <span className="sm:hidden">Pro</span>
              <span className="hidden sm:inline">Upgrade to Pro</span>
            </a>
          )}
        </nav>
      </div>
    </header>
  )
}
