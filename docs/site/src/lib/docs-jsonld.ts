import type { FaqItem } from './docs-metadata'

const SITE_URL = 'https://orca.dev'

// FORK: upstream carries Stably AI's legal entity and social profiles; the fork has no
// equivalent yet, so keep only a minimal Kiln organization with the docs site URL.
const ORGANIZATION = {
  '@type': 'Organization',
  name: 'Kiln',
  url: SITE_URL,
  logo: {
    '@type': 'ImageObject',
    url: `${SITE_URL}/docs/logo.svg`
  }
} as const

export type BreadcrumbItem = {
  name: string
  url?: string
}

export function buildDocJsonLd({
  title,
  description,
  url,
  ogImagePath,
  dateModified,
  keywords,
  breadcrumbs,
  isIndexPage,
  faqItems
}: {
  title: string
  description: string
  url: string
  ogImagePath: string
  dateModified: Date
  keywords?: string[]
  breadcrumbs: BreadcrumbItem[]
  isIndexPage: boolean
  faqItems?: FaqItem[]
}) {
  const canonicalUrl = `${SITE_URL}${url}`
  const imageUrl = `${SITE_URL}${ogImagePath}`

  const graph: Record<string, unknown>[] = [
    {
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbs.map((crumb, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: crumb.name,
        ...(crumb.url ? { item: crumb.url } : {})
      }))
    },
    {
      '@type': 'TechArticle',
      headline: title,
      description,
      url: canonicalUrl,
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': canonicalUrl
      },
      image: imageUrl,
      inLanguage: 'en-US',
      dateModified: dateModified.toISOString(),
      ...(keywords && keywords.length > 0 ? { keywords: keywords.join(', ') } : {}),
      author: ORGANIZATION,
      publisher: ORGANIZATION,
      isPartOf: {
        '@type': 'WebSite',
        name: 'Kiln Docs',
        url: `${SITE_URL}/docs`
      }
    }
  ]

  if (isIndexPage) {
    graph.push({
      '@type': 'SoftwareApplication',
      name: 'Kiln',
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'macOS, Windows, Linux',
      url: SITE_URL,
      downloadUrl: `${SITE_URL}/download`,
      license: 'https://github.com/pandasquirrel/KilnWorkstation/blob/main/LICENSE',
      description: 'Kiln is the worktree IDE for AI coding agents — free and open source.',
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD'
      },
      author: ORGANIZATION
    })
  }

  if (faqItems && faqItems.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: faqItems.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer
        }
      }))
    })
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph
  }
}

export function serializeJsonLd(payload: unknown): string {
  return JSON.stringify(payload).replace(/</g, '\\u003c')
}
