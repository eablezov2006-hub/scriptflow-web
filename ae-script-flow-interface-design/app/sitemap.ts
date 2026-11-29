import type { MetadataRoute } from 'next'
import { EXPRESSIONS } from '@/data/expressions'

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://scriptflow-web.vercel.app'

  const expressionUrls: MetadataRoute.Sitemap = EXPRESSIONS.map((item) => ({
    url: `${baseUrl}/expressions/${item.slug}`,
    lastModified: new Date(),
    changeFrequency: 'monthly',
    priority: 0.8,
  }))

  return [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: `${baseUrl}/expressions`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    ...expressionUrls,
  ]
}
