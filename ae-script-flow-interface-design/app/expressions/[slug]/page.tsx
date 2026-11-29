import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CopyCodeButton } from '@/components/CopyCodeButton'
import { EXPRESSIONS } from '@/data/expressions'

export function generateStaticParams() {
  return EXPRESSIONS.map((item) => ({ slug: item.slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const item = EXPRESSIONS.find((e) => e.slug === slug)
  if (!item) return {}

  return {
    title: item.seoTitle,
    description: item.description,
    alternates: {
      canonical: `/expressions/${item.slug}`,
    },
  }
}

export default async function ExpressionDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const item = EXPRESSIONS.find((e) => e.slug === slug)
  if (!item) notFound()

  return (
    <main className="mx-auto max-w-3xl px-6 py-16 text-zinc-100">
      <div className="mb-8 flex items-center gap-3 text-sm text-zinc-400">
        <Link href="/" className="hover:text-white">
          Home
        </Link>
        <span>/</span>
        <Link href="/expressions" className="hover:text-white">
          Expressions
        </Link>
        <span>/</span>
        <span className="text-zinc-200">{item.title}</span>
      </div>

      <span className="rounded-full border border-purple-500/30 bg-purple-500/10 px-3 py-1 text-xs font-medium text-purple-300">
        {item.category}
      </span>
      <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">{item.title}</h1>
      <p className="mt-3 text-base text-zinc-400">{item.description}</p>

      <div className="mt-8 overflow-hidden rounded-xl border border-white/10 bg-[#14111f]">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <span className="text-xs text-zinc-400">{item.propertyHint}</span>
          <CopyCodeButton code={item.code} />
        </div>
        <pre className="overflow-x-auto p-4 font-mono text-sm leading-relaxed text-emerald-300">
          <code>{item.code}</code>
        </pre>
      </div>

      <section className="mt-8">
        <h2 className="text-lg font-semibold text-white">How It Works</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-zinc-300">
          {item.explanation.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      </section>

      <div className="mt-10 rounded-2xl border border-purple-500/30 bg-gradient-to-r from-purple-900/30 to-indigo-900/30 p-6">
        <h3 className="text-lg font-semibold text-white">
          Want Slider Controls or a 1-Click .jsx Script?
        </h3>
        <p className="mt-1.5 text-sm text-zinc-300">
          Customize this expression in AE ScriptFlow AI — try prompting:{' '}
          <span className="italic text-purple-200">“{item.aiPrompt}”</span>
        </p>
        <Link
          href="/"
          className="mt-4 inline-block rounded-lg bg-purple-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-purple-500"
        >
          Open in AI Generator →
        </Link>
      </div>
    </main>
  )
}
