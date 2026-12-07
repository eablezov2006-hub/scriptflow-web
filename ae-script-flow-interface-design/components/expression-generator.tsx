'use client'

import { useState, useEffect } from 'react'
import { AlertCircle, Lock, Loader2, MousePointerClick, Sparkles, Target, Timer } from 'lucide-react'
import { useFreeGenerations } from '@/hooks/use-free-generations'
import { usePricing } from '@/components/pricing-provider'
import { Button } from '@/components/ui/button'
import { CodeBlock } from '@/components/code-block'
import { PRESETS, SAMPLE_EXPRESSION, type Expression } from '@/lib/presets'
import { buildAfterEffectsJsx } from '@/lib/jsx-builder'
import type { UsageStatus } from '@/lib/usage-types'
import { cn } from '@/lib/utils'

const MAX_LENGTH = 1000

type GenerateApiResponse = {
  expression?: Expression
  usage?: UsageStatus
  error?: string
  code?: string
}

export function ExpressionGenerator() {
  const [prompt, setPrompt] = useState('')
  const [result, setResult] = useState<Expression>(SAMPLE_EXPRESSION)
  const [isSample, setIsSample] = useState(true)
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [activePreset, setActivePreset] = useState<string | null>(null)
  const [isMac, setIsMac] = useState(false)

  const {
    tier,
    remaining,
    displayLimit,
    isPro,
    limitState,
    applyUsage,
    openAuthModal,
  } = useFreeGenerations()
  const { openPricing } = usePricing()

  const guestLimitReached = !isPro && limitState === 'guest_limit_reached'
  const freeLimitReached = !isPro && limitState === 'free_limit_reached'
  const anyLimitReached = guestLimitReached || freeLimitReached

  useEffect(() => {
    setIsMac(navigator.platform.toUpperCase().includes('MAC'))
  }, [])

  async function generate() {
    setErrorMessage(null)

    if (guestLimitReached) {
      openAuthModal('guest_limit')
      return
    }

    if (freeLimitReached) {
      openPricing('limit')
      return
    }

    if (prompt.trim().length < 3 || isLoading) return

    setIsLoading(true)
    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      })

      const data = (await response.json()) as GenerateApiResponse

      if (data.usage) {
        applyUsage(data.usage)
      }

      if (!response.ok) {
        if (data.code === 'GUEST_LIMIT_REACHED') {
          openAuthModal('guest_limit')
          return
        }
        if (data.code === 'FREE_LIMIT_REACHED') {
          openPricing('limit')
          return
        }
        setErrorMessage(data.error || 'Unable to generate expression right now. Please try again.')
        return
      }

      if (data.expression) {
        setResult(data.expression)
        setIsSample(false)
      }
    } catch {
      setErrorMessage('Network error while generating your expression. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  function handleDownloadJsx() {
    const jsxContent = buildAfterEffectsJsx(result)
    const blob = new Blob([jsxContent], { type: 'application/javascript;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const slug = result.property.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    const link = document.createElement('a')
    link.href = url
    link.download = `scriptflow-${slug}.jsx`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const counterText = isPro
    ? 'Unlimited'
    : tier === 'guest'
      ? `${remaining}/${displayLimit} free guest tries left`
      : `${remaining}/${displayLimit} free tries left`

  return (
    <section
      aria-label="Expression generator"
      className="mx-auto grid max-w-6xl gap-5 px-4 pb-20 sm:px-6 lg:grid-cols-2 lg:gap-6"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void generate()
        }}
        className="flex flex-col rounded-2xl border border-border bg-card p-5 shadow-2xl shadow-black/40 sm:p-6"
      >
        <div className="mb-4 flex items-center justify-between">
          <label htmlFor="prompt" className="text-sm font-medium">
            Describe your animation
          </label>
          <span className="font-mono text-xs text-muted-foreground">
            {prompt.length}/{MAX_LENGTH}
          </span>
        </div>

        <textarea
          id="prompt"
          value={prompt}
          maxLength={MAX_LENGTH}
          onChange={(e) => {
            setPrompt(e.target.value)
            setActivePreset(null)
            if (errorMessage) setErrorMessage(null)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              if (e.nativeEvent.isComposing || e.keyCode === 229) return
              e.preventDefault()
              void generate()
            }
          }}
          placeholder="e.g., Make the layer bounce when it appears with decay..."
          rows={7}
          className="min-h-44 w-full flex-1 resize-none rounded-xl border border-input bg-background/60 p-4 text-[15px] leading-relaxed text-foreground outline-none transition-colors placeholder:text-muted-foreground/70 focus-visible:border-primary/60 focus-visible:ring-3 focus-visible:ring-primary/20"
        />

        <div className="mt-4">
          <p className="mb-2.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">Quick presets</p>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((preset) => {
              const active = activePreset === preset.label
              return (
                <button
                  key={preset.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setPrompt(preset.prompt)
                    setActivePreset(preset.label)
                    if (errorMessage) setErrorMessage(null)
                  }}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40',
                    active
                      ? 'border-primary/50 bg-primary/15 text-foreground'
                      : 'border-border bg-secondary/60 text-muted-foreground hover:border-primary/30 hover:text-foreground',
                  )}
                >
                  {preset.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-3 rounded-xl border border-border bg-background/50 px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={cn(
                'rounded-full px-2.5 py-0.5 font-mono font-semibold',
                anyLimitReached ? 'bg-destructive/15 text-destructive' : 'bg-cyan/10 text-cyan',
              )}
              aria-live="polite"
            >
              {counterText}
            </span>
            {guestLimitReached && (
              <button
                type="button"
                onClick={() => openAuthModal('guest_limit')}
                className="font-medium text-primary underline decoration-primary/50 underline-offset-4 hover:text-cyan"
              >
                Sign in for +3 free
              </button>
            )}
          </div>
          {!isPro && (
            <div className="flex shrink-0 gap-1" aria-hidden="true">
              {Array.from({ length: displayLimit }).map((_, i) => (
                <span
                  key={i}
                  className={cn(
                    'h-1.5 w-4 rounded-full transition-colors duration-500',
                    i < remaining ? 'bg-gradient-to-r from-primary to-cyan' : 'bg-secondary',
                  )}
                />
              ))}
            </div>
          )}
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        {freeLimitReached && !isLoading ? (
          <div className="mt-3 flex flex-col gap-2">
            <Button
              type="button"
              onClick={() => openPricing('limit')}
              className="h-12 w-full rounded-xl bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 text-[15px] font-semibold text-white shadow-lg shadow-purple-500/25 hover:opacity-95 hover:shadow-purple-500/40 transition-all"
            >
              <Lock className="size-5" aria-hidden="true" />
              {'Limit Reached \u2014 Upgrade to Pro'}
            </Button>
            <button
              type="button"
              onClick={() => openPricing('limit')}
              className="inline-flex items-center justify-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-white transition-colors"
            >
              🔑 Already purchased? <span className="underline decoration-muted-foreground/60 underline-offset-4">Redeem Access Code</span>
            </button>
          </div>
        ) : (
          <Button
            type="submit"
            disabled={!guestLimitReached && (prompt.trim().length < 3 || isLoading)}
            className="mt-3 h-12 w-full rounded-xl bg-gradient-to-r from-primary via-[oklch(0.6_0.2_260)] to-cyan text-[15px] font-semibold text-primary-foreground shadow-[0_8px_32px_-8px] shadow-primary/70 transition-opacity hover:opacity-90"
          >
            {isLoading ? (
              <Loader2 className="size-5 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="size-5" aria-hidden="true" />
            )}
            {isLoading ? 'Generating...' : 'Generate Expression'}
          </Button>
        )}
        <p className="mt-2.5 text-center text-xs text-muted-foreground">
          Press <kbd className="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px]">{isMac ? 'Cmd' : 'Ctrl'}</kbd>{' '}
          + <kbd className="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px]">Enter</kbd> to
          generate
        </p>
      </form>

      <div className="flex flex-col rounded-2xl border border-border bg-card p-5 shadow-2xl shadow-black/40 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-medium">Output</h2>
          <div className="flex items-center gap-2">
            {isSample && (
              <span className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground">
                Sample
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan/30 bg-cyan/10 px-2.5 py-1 text-xs font-medium text-cyan">
              <Target className="size-3.5" aria-hidden="true" />
              Property: {result.property}
            </span>
          </div>
        </div>

        <div aria-live="polite" aria-busy={isLoading} className="relative flex-1">
          <CodeBlock
            code={result.code}
            disabled={isLoading}
            onDownloadJsx={handleDownloadJsx}
            className={cn('transition-opacity', isLoading && !result.code && 'opacity-40')}
          />
          {isLoading && !result.code && (
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="inline-flex items-center gap-2 rounded-full border border-border bg-popover px-3 py-1.5 text-xs text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin text-primary" aria-hidden="true" />
                Writing your expression
              </span>
            </div>
          )}
        </div>

        <p className="mt-3 text-sm text-muted-foreground">{result.summary}</p>

        <div className="mt-4 flex gap-3 rounded-xl border border-primary/20 bg-primary/[0.07] p-4">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <MousePointerClick className="size-4" aria-hidden="true" />
          </span>
          <div className="text-sm leading-relaxed">
            <p className="font-medium">How to apply in After Effects</p>
            <p className="mt-0.5 text-muted-foreground">
              Select the <span className="text-foreground">{result.property}</span> property, then{' '}
              <kbd className="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                Alt
              </kbd>{' '}
              +{' '}
              <span className="inline-flex items-center gap-1 text-foreground">
                Click the stopwatch <Timer className="size-3.5" aria-hidden="true" />
              </span>{' '}
              (Option + Click on Mac) and paste the code.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
