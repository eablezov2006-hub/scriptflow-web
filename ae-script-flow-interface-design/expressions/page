import type { Metadata } from 'next'
import Link from 'next/link'
import { EXPRESSIONS } from '@/data/expressions'

export const metadata: Metadata = {
  title: 'After Effects Expressions Library (Copy & Paste) — AE ScriptFlow',
  description:
    'Browse free, ready-to-use After Effects expressions for bounce, wiggle, loopOut, number counters, and automation. Copy code or customize with AI.',
  alternates: {
    canonical: '/expressions',
  },
}

export default function ExpressionsIndexPage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-16 text-zinc-100">
      <div className="mb-10">
        <Link href="/" className="text-sm text-purple-400 hover:underline">
          ← Back to AI Script Generator
        </Link>
        <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
          After Effects Expressions Library
        </h1>
        <p className="mt-3 text-zinc-400">
          Copy clean, tested expressions for your motion design projects — or open any snippet in
          AE ScriptFlow to add Slider Controls and export a 1-click <code>.jsx</code> script.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {EXPRESSIONS.map((item) => (
          <Link
            key={item.slug}
            href={`/expressions/${item.slug}`}
            className="group rounded-xl border border-white/10 bg-white/[0.03] p-5 transition hover:border-purple-500/50 hover:bg-white/[0.06]"
          >
            <span className="text-xs font-medium text-purple-400">{item.category}</span>
            <h2 className="mt-1.5 text-lg font-semibold text-white group-hover:text-purple-300">
              {item.title}
            </h2>
            <p className="mt-2 line-clamp-2 text-sm text-zinc-400">{item.description}</p>
          </Link>
        ))}
      </div>
    </main>
  )
}
