import { SiteHeader } from '@/components/site-header'
import { Hero } from '@/components/hero'
import { ExpressionGenerator } from '@/components/expression-generator'
import { FaqSection } from '@/components/faq-section'
import { SiteFooter } from '@/components/site-footer'
import { PricingProvider } from '@/components/pricing-provider'
import { UsageAuthProvider } from '@/components/usage-auth-provider'
import Link from 'next/link'

export default function Page() {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[560px] bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,oklch(0.66_0.22_295/0.16),transparent)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[560px] bg-[linear-gradient(to_right,oklch(1_0_0/0.03)_1px,transparent_1px),linear-gradient(to_bottom,oklch(1_0_0/0.03)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_80%_70%_at_50%_0%,black,transparent)]"
      />
      <UsageAuthProvider>
        <PricingProvider>
          <SiteHeader />
          <main className="flex-1">
            <Hero />
            <ExpressionGenerator />
            <div className="mx-auto max-w-4xl px-6 py-6 text-center">
              <Link
                href="/expressions"
                className="inline-flex items-center gap-2 rounded-full border border-purple-500/30 bg-purple-500/10 px-4 py-2 text-sm font-medium text-purple-300 transition hover:bg-purple-500/20"
              >
                Browse Free After Effects Expressions Library →
              </Link>
            </div>
            <FaqSection />
          </main>
          <SiteFooter />
        </PricingProvider>
      </UsageAuthProvider>
    </div>
  )
}
