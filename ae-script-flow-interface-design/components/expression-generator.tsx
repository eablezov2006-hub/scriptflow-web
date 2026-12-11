'use client'

import { useState, useEffect, useMemo } from 'react'
import {
  AlertCircle,
  Code2,
  FileCode2,
  Lock,
  Loader2,
  MousePointerClick,
  RotateCcw,
  Sparkles,
  Target,
  Timer,
} from 'lucide-react'
import { useFreeGenerations } from '@/hooks/use-free-generations'
import { usePricing } from '@/components/pricing-provider'
import { Button } from '@/components/ui/button'
import { CodeBlock } from '@/components/code-block'
import { PRESETS, SAMPLE_EXPRESSION, type Expression } from '@/lib/presets'
import { buildAfterEffectsJsx } from '@/lib/jsx-builder'
import { SHOW_USAGE_COUNTER, type UsageStatus } from '@/lib/usage-types'
import { cn } from '@/lib/utils'

const MAX_LENGTH = 1000

type OutputMode = 'expression' | 'jsx'

type GenerateApiResponse = {
  expression?: Expression
  usage?: UsageStatus
  error?: string
  code?: string
}

const SKELETON_WIDTHS = ['w-2/3', 'w-1/2', 'w-5/6', 'w-3/5', 'w-11/12', 'w-2/5', 'w-3/4', 'w-1/3']

export function ExpressionGenerator() {
  const [prompt, setPrompt] = useState('')
  const [outputMode, setOutputMode] = useState<OutputMode>('expression')
  const [result, setResult] = useState<Expression>(SAMPLE_EXPRESSION)
  const [isSample, setIsSample] = useState(true)
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [activePreset, setActivePreset] = useState<string | null>(null)
  const [isMac, setIsMac] = useState(false)

  const { remaining, limit, isPro, limitState, applyUsage } = useFreeGenerations()
  const { openPricing } = usePricing()

  const limitReached = !isPro && (limitState === 'free_limit_reached' || remaining <= 0)
  const isJsxMode = outputMode === 'jsx'

  const displayedCode = useMemo(
    () => (isJsxMode ? buildAfterEffectsJsx(result) : result.code),
    [isJsxMode, result],
  )

  const filename = isJsxMode ? 'scriptflow.jsx' : 'expression.js'

  useEffect(() => {
    setIsMac(navigator.platform.toUpperCase().includes('MAC'))
  }, [])

  async function generate() {
    setErrorMessage(null)

    if (limitReached) {
      openPricing('limit')
      return
    }

    if (prompt.trim().length < 3 || isLoading) return

    setIsLoading(true)
    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ prompt }),
      })

      const rawText = await response.text()
      let data: GenerateApiResponse | null = null
      try {
        data = rawText ? (JSON.parse(rawText) as GenerateApiResponse) : null
      } catch {
        data = null
      }

      if (data?.usage) {
        applyUsage(data.usage)
      }

      if (!response.ok) {
        if (data?.code === 'FREE_LIMIT_REACHED' || data?.code === 'GUEST_LIMIT_REACHED') {
          openPricing('limit')
          return
        }
        setErrorMessage(
          data?.error ||
            `Server returned an error (${response.status}). Unable to generate expression right now. Please try again.`,
        )
        return
      }

      const generated = data?.expression
      if (
        !generated ||
        typeof generated.code !== 'string' ||
        generated.code.trim().length === 0
      ) {
        setErrorMessage(
          'Received an empty or invalid response from the generator API. Please try again.',
        )
        return
      }

      setResult({
        property: generated.property || 'Expression',
        code: generated.code,
        summary: generated.summary || '',
      })
      setIsSample(false)
      setErrorMessage(null)
    } catch {
      setErrorMessage('Network error while generating your expression. Please check your connection and try again.')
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

  const counterText = isPro ? 'Unlimited' : `${remaining}/${limit} free tries left`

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
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="prompt" className="text-sm font-medium">
            Describe your animation
          </label>
          <div className="flex items-center gap-3">
            <div
              role="group"
              aria-label="Output format"
              className="inline-flex rounded-lg border border-border bg-background/70 p-0.5 text-xs"
            >
              <button
                type="button"
                aria-pressed={!isJsxMode}
                onClick={() => setOutputMode('expression')}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors',
                  !isJsxMode
                    ? 'bg-primary/20 text-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Code2 className="size-3.5" aria-hidden="true" />
                Expression
              </button>
              <button
                type="button"
                aria-pressed={isJsxMode}
                onClick={() => setOutputMode('jsx')}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors',
                  isJsxMode
                    ? 'bg-cyan/15 text-cyan'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <FileCode2 className="size-3.5" aria-hidden="true" />
                .jsx Script
              </button>
            </div>
            <span className="font-mono text-xs text-muted-foreground">
              {prompt.length}/{MAX_LENGTH}
            </span>
          </div>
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

        {SHOW_USAGE_COUNTER && (
          <div className="mt-6 flex items-center justify-between gap-3 rounded-xl border border-border bg-background/50 px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className={cn(
                  'rounded-full px-2.5 py-0.5 font-mono font-semibold',
                  limitReached ? 'bg-destructive/15 text-destructive' : 'bg-cyan/10 text-cyan',
                )}
                aria-live="polite"
              >
                {counterText}
              </span>
            </div>
            {!isPro &&
              (limit <= 10 ? (
                <div className="flex shrink-0 gap-1" aria-hidden="true">
                  {Array.from({ length: limit }).map((_, i) => (
                    <span
                      key={i}
                      className={cn(
                        'h-1.5 w-4 rounded-full transition-colors duration-500',
                        i < remaining ? 'bg-gradient-to-r from-primary to-cyan' : 'bg-secondary',
                      )}
                    />
                  ))}
                </div>
              ) : (
                <div
                  className="h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-secondary"
                  aria-hidden="true"
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-primary to-cyan transition-all duration-500"
                    style={{
                      width: `${Math.min(100, Math.max(0, (remaining / Math.max(1, limit)) * 100))}%`,
                    }}
                  />
                </div>
              ))}
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        {limitReached && !isLoading ? (
          <div className="mt-5 flex flex-col gap-2">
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
            disabled={prompt.trim().length < 3 || isLoading}
            className={cn(
              'h-12 w-full rounded-xl bg-gradient-to-r from-primary via-[oklch(0.6_0.2_260)] to-cyan text-[15px] font-semibold text-primary-foreground shadow-[0_8px_32px_-8px] shadow-primary/70 transition-opacity hover:opacity-90',
              SHOW_USAGE_COUNTER ? 'mt-3' : 'mt-6',
            )}
          >
            {isLoading ? (
              <Loader2 className="size-5 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="size-5" aria-hidden="true" />
            )}
            {isLoading ? 'Generating...' : isJsxMode ? 'Generate .jsx Script' : 'Generate Expression'}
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
            {isSample && !isLoading && !errorMessage && (
              <span className="rounded-full border border-border/80 bg-secondary/60 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                Example preview
              </span>
            )}
            {!isLoading && !errorMessage && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan/30 bg-cyan/10 px-2.5 py-1 text-xs font-medium text-cyan">
                <Target className="size-3.5" aria-hidden="true" />
                Property: {result.property}
              </span>
            )}
          </div>
        </div>

        <div aria-live="polite" aria-busy={isLoading} className="relative flex-1">
          {isLoading ? (
            <div className="relative overflow-hidden rounded-xl border border-border bg-code">
              <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="size-2.5 rounded-full bg-foreground/15" />
                  <span className="size-2.5 rounded-full bg-foreground/15" />
                  <span className="size-2.5 rounded-full bg-foreground/15" />
                  <span className="ml-2 font-mono text-xs text-muted-foreground">{filename}</span>
                </div>
                <span className="h-6 w-20 animate-pulse rounded-md bg-secondary/70" aria-hidden="true" />
              </div>

              <div className="relative min-h-64 space-y-3 p-5" aria-hidden="true">
                {SKELETON_WIDTHS.map((width, idx) => (
                  <div key={idx} className="flex items-center gap-4">
                    <span className="w-5 text-right font-mono text-xs text-muted-foreground/30">
                      {idx + 1}
                    </span>
                    <span className={cn('h-3 animate-pulse rounded-full bg-foreground/10', width)} />
                  </div>
                ))}
              </div>

              <div className="absolute inset-0 flex items-center justify-center bg-code/50 backdrop-blur-[1px]">
                <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-popover/95 px-4 py-2 text-xs font-medium text-foreground shadow-lg">
                  <Loader2 className="size-3.5 animate-spin text-primary" aria-hidden="true" />
                  Generating AE code...
                </span>
              </div>
            </div>
          ) : errorMessage && isSample ? (
            <div
              role="alert"
              className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-xl border border-destructive/30 bg-destructive/[0.06] p-6 text-center"
            >
              <span className="flex size-10 items-center justify-center rounded-xl bg-destructive/15 text-destructive">
                <AlertCircle className="size-5" aria-hidden="true" />
              </span>
              <div className="max-w-sm space-y-1">
                <p className="text-sm font-medium text-foreground">Generation failed</p>
                <p className="text-xs leading-relaxed text-muted-foreground">{errorMessage}</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void generate()}
                disabled={prompt.trim().length < 3 || isLoading}
                className="mt-1 gap-1.5"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                Try again
              </Button>
            </div>
          ) : (
            <>
              {errorMessage && (
                <div
                  role="alert"
                  className="mb-3 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive"
                >
                  <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
              )}
              <CodeBlock
                code={displayedCode}
                filename={filename}
                dimmed={isSample}
                disabled={isLoading}
                onDownloadJsx={isJsxMode ? handleDownloadJsx : undefined}
              />
            </>
          )}
        </div>

        {!isLoading && !(errorMessage && isSample) && (
          <>
            <p className={cn('mt-3 text-sm text-muted-foreground', isSample && 'opacity-70')}>
              {result.summary}
            </p>

            <div className="mt-4 flex gap-3 rounded-xl border border-primary/20 bg-primary/[0.07] p-4">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <MousePointerClick className="size-4" aria-hidden="true" />
              </span>
              <div className="text-sm leading-relaxed">
                <p className="font-medium">
                  {isJsxMode ? 'How to run in After Effects' : 'How to apply in After Effects'}
                </p>
                {isJsxMode ? (
                  <p className="mt-0.5 text-muted-foreground">
                    Select your layer(s), then go to{' '}
                    <span className="text-foreground">File → Scripts → Run Script File…</span> and choose the
                    downloaded <code className="font-mono text-xs text-cyan">.jsx</code> file to apply the expression
                    and Slider Controls automatically.
                  </p>
                ) : (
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
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
