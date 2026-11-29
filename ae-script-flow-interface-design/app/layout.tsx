import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'

const geistSans = Geist({ subsets: ['latin'], variable: '--font-geist-sans' })
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' })

const SITE_URL = 'https://scriptflow-web.vercel.app'
const SITE_TITLE = 'AE ScriptFlow (AE Script Flow) — After Effects AI Expressions Generator'
const SITE_DESCRIPTION =
  'AE ScriptFlow (also searched as AE Script Flow or After Effects Script Flow) is a free AI After Effects expressions and .jsx script generator. Describe any animation in plain English to get clean expression code and automatic Slider Controls.'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  keywords: [
    'AE ScriptFlow',
    'AE Script Flow',
    'After Effects ScriptFlow',
    'After Effects Script Flow',
    'ScriptFlow After Effects',
    'Script Flow After Effects',
    'After Effects expressions generator',
    'AI After Effects script',
    'jsx script generator',
    'After Effects slider controls',
  ],
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    siteName: 'AE ScriptFlow',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  icons: {
    icon: [
      { url: '/icon-light-32x32.png', media: '(prefers-color-scheme: light)' },
      { url: '/icon-dark-32x32.png', media: '(prefers-color-scheme: dark)' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    apple: '/apple-icon.png',
  },
  verification: {
    google: 'br4yslZZIcIdKpHpS3KzVWJ-PkZSPTOTKJOC28oSXs0',
  },
}

export const viewport: Viewport = {
  colorScheme: 'dark',
  themeColor: '#0d0b14',
}

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'AE ScriptFlow',
  alternateName: [
    'AE Script Flow',
    'After Effects ScriptFlow',
    'After Effects Script Flow',
    'ScriptFlow',
    'Script Flow',
  ],
  url: SITE_URL,
  applicationCategory: 'MultimediaApplication',
  operatingSystem: 'Web, Windows, macOS',
  description: SITE_DESCRIPTION,
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'USD',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`dark ${geistSans.variable} ${geistMono.variable}`}>
      <body className="antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
