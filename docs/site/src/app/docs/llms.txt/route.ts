import { source } from '@/lib/source'
import { getDocRawMarkdownPath } from '@/lib/docs-metadata'

const SITE_URL = 'https://orca.dev'

export const dynamic = 'force-static'

export function GET(): Response {
  const pages = source.getPages()
  const lines: string[] = [
    // FORK: minimal rebrand of upstream llms.txt identity; SITE_URL stays orca.dev per current docs hosting.
    '# Kiln Documentation',
    '',
    '> Kiln is the worktree IDE for AI coding agents — free and open source.',
    '',
    `Canonical site: ${SITE_URL}/docs`,
    `Source repository: https://github.com/pandasquirrel/KilnWorkstation/tree/main/docs/site`,
    '',
    '## All documentation pages',
    ''
  ]

  for (const page of pages) {
    const rawPath = getDocRawMarkdownPath(page.slugs)
    const desc = page.data.description ? `: ${page.data.description}` : ''
    lines.push(
      `- [${page.data.title}](${SITE_URL}${page.url})${desc} ([raw markdown](${SITE_URL}${rawPath}))`
    )
  }

  return new Response(`${lines.join('\n')}\n`, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400'
    }
  })
}
