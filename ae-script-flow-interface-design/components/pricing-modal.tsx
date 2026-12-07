'use client'

import { useState, type FormEvent } from 'react'
import { Check, Crown, Infinity as InfinityIcon, KeyRound, Loader2, Zap } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useFreeGenerations } from '@/hooks/use-free-generations'
import { cn } from '@/lib/utils'

type Tier = {
  id: string
  name: string
  price: string
  cadence: string
  description: string
  features: string[]
  icon: typeof Zap
  highlight?: boolean
  href: string
}

const TIERS: Tier[] = [
  {
    id: 'lifetime',
    name: 'Lifetime Pass (Early Bird)',
    price: '$14',
    cadence: 'one-time',
    description: 'Pay once, keep ScriptFlow forever.',
    icon: InfinityIcon,
    highlight: true,
    features: [
      'Lifetime unlimited access',
      '1-click .jsx scripts with Slider Controls',
      'Free future updates',
      'Early access to the native AE plugin (.zxp)',
    ],
    href: 'https://ernesstudio.gumroad.com/l/xbydw',
  },
]

export function PricingModal({
  open,
  onOpenChange,
  reason,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  reason: 'limit' | 'upgrade'
}) {
  const { redeemCode } = useFreeGenerations()
  const [code, setCode] = useState('')
  const [isRedeeming, setIsRedeeming] = useState(false)
  const [redeemFeedback, setRedeemFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null)

  async function handleRedeemSubmit(e: FormEvent) {
    e.preventDefault()
    if (!code.trim() || isRedeeming) return

    setIsRedeeming(true)
    setRedeemFeedback(null)
    try {
      const result = await redeemCode(code)
      if (result.ok) {
        setRedeemFeedback({ type: 'success', text: result.message })
        setCode('')
        setTimeout(() => {
          onOpenChange(false)
          setRedeemFeedback(null)
        }, 900)
      } else {
        setRedeemFeedback({ type: 'error', text: result.message })
      }
    } finally {
      setIsRedeeming(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setRedeemFeedback(null)
        onOpenChange(next)
      }}
    >
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto border border-border bg-card p-0 ring-0 shadow-2xl shadow-black/60 duration-200 sm:max-w-2xl">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-[radial-gradient(ellipse_70%_100%_at_50%_0%,oklch(0.63_0.22_293/0.25),transparent_70%)]"
        />
        <DialogHeader className="relative items-center px-6 pt-8 pb-6 text-center sm:px-8">
          <span className="mb-2 flex size-11 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-cyan text-primary-foreground shadow-[0_0_32px_-6px] shadow-primary/70">
            <Crown className="size-5" aria-hidden="true" />
          </span>
          <DialogTitle className="text-2xl font-semibold tracking-tight text-balance">
            {reason === 'limit' ? "You've used all 5 free generations" : 'Upgrade to ScriptFlow Pro'}
          </DialogTitle>
          <DialogDescription className="max-w-md text-pretty text-muted-foreground">
            {reason === 'limit'
              ? 'Unlock unlimited expressions and keep your animation workflow moving.'
              : 'Unlimited AI expressions for every property in your comp.'}
          </DialogDescription>
        </DialogHeader>

        <div className="relative grid gap-4 px-6 pb-6 sm:grid-cols-2 sm:px-8 sm:pb-8">
          {TIERS.map((tier) => {
            const Icon = tier.icon
            return (
              <div
                key={tier.id}
                className={cn(
                  'relative flex flex-col rounded-2xl border p-5 transition-colors',
                  tier.highlight
                    ? 'border-primary/50 bg-primary/[0.08] shadow-[0_0_40px_-12px] shadow-primary/60'
                    : 'border-border bg-background/50 hover:border-primary/25',
                )}
              >
                {tier.highlight && (
                  <span className="absolute -top-2.5 right-4 rounded-full bg-gradient-to-r from-primary to-cyan px-2.5 py-0.5 text-[11px] font-semibold text-primary-foreground">
                    Best Value
                  </span>
                )}
                <div className="flex items-center gap-2">
                  <Icon className={cn('size-4', tier.highlight ? 'text-cyan' : 'text-primary')} aria-hidden="true" />
                  <h3 className="font-medium">{tier.name}</h3>
                </div>
                <p className="mt-3 flex items-baseline gap-1.5">
                  <span className="text-4xl font-semibold tracking-tight">{tier.price}</span>
                  <span className="text-sm text-muted-foreground">{tier.cadence}</span>
                </p>
                <p className="mt-1.5 text-sm text-muted-foreground">{tier.description}</p>

                <ul className="mt-5 flex flex-1 flex-col gap-2.5">
                  {tier.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2 text-sm">
                      <Check className="mt-0.5 size-4 shrink-0 text-cyan" aria-hidden="true" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                <a
                  href={tier.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(
                    'inline-flex items-center justify-center gap-2 mt-6 h-11 w-full rounded-xl font-semibold',
                    tier.highlight
                      ? 'bg-gradient-to-r from-primary to-cyan text-primary-foreground hover:opacity-90'
                      : 'bg-secondary text-foreground hover:bg-secondary/70',
                  )}
                >
                  {tier.highlight && <Crown aria-hidden="true" className="size-4" />}
                  {tier.id === 'monthly' ? 'Get Monthly Access' : 'Get Lifetime Access'}
                </a>
              </div>
            )
          })}

          {/* Правая карточка: активация ключа (server-verified) */}
          <div className="relative flex flex-col justify-between rounded-2xl border border-cyan-500/40 bg-gradient-to-b from-cyan-950/20 via-background/60 to-background/80 p-5 shadow-[0_0_25px_rgba(6,182,212,0.15)]">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                <span>⚡️</span> INSTANT ACTIVATION
              </div>
              <h4 className="mt-3 text-base font-bold text-foreground">
                Already purchased?
              </h4>
              <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                Enter the activation code from your purchase receipt to unlock unlimited access right now.
              </p>
            </div>

            <form onSubmit={handleRedeemSubmit} className="mt-5 flex flex-col gap-2.5">
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Enter access code"
                aria-label="Lifetime access code"
                autoComplete="off"
                className="h-10 w-full rounded-xl border border-cyan-400/30 bg-background/70 px-3.5 font-mono text-sm uppercase tracking-wider text-foreground outline-none transition-colors placeholder:normal-case placeholder:tracking-normal placeholder:text-muted-foreground/60 focus-visible:border-cyan-400/70 focus-visible:ring-3 focus-visible:ring-cyan-500/20"
              />

              {redeemFeedback && (
                <p
                  role={redeemFeedback.type === 'error' ? 'alert' : 'status'}
                  className={cn(
                    'rounded-lg px-2.5 py-1.5 text-xs',
                    redeemFeedback.type === 'error'
                      ? 'border border-destructive/30 bg-destructive/10 text-destructive'
                      : 'border border-cyan/30 bg-cyan/10 text-cyan',
                  )}
                >
                  {redeemFeedback.text}
                </p>
              )}

              <button
                type="submit"
                disabled={!code.trim() || isRedeeming}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-cyan-400/50 bg-cyan-500/10 hover:bg-cyan-500/20 disabled:opacity-50 disabled:cursor-not-allowed text-cyan-300 font-semibold text-sm transition-all hover:shadow-[0_0_20px_rgba(6,182,212,0.35)] cursor-pointer"
              >
                {isRedeeming ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <KeyRound className="size-4" aria-hidden="true" />
                )}
                {isRedeeming ? 'Verifying...' : 'Redeem Access Code'}
              </button>
            </form>
          </div>
        </div>

        {/* Футер */}
        <div className="border-t border-border px-6 py-3 text-center text-xs text-muted-foreground">
          <p>Secure checkout · One-time payment · Lifetime access</p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
