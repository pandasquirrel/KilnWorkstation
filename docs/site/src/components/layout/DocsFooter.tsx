import Link from 'next/link'
import Image from 'next/image'

const SITE_ORIGIN = 'https://orca.dev'
const currentYear = new Date().getFullYear()

type FooterLink = {
  href: string
  label: string
  internal?: boolean
  external?: boolean
}

const columns: { title: string; links: FooterLink[] }[] = [
  {
    title: 'Product',
    links: [
      { href: `${SITE_ORIGIN}/download`, label: 'Download' },
      { href: `${SITE_ORIGIN}/changelog`, label: 'Changelog' },
      { href: `${SITE_ORIGIN}/plugins`, label: 'Plugins' },
      { href: `${SITE_ORIGIN}/enterprise`, label: 'Enterprise' },
      { href: '/docs', label: 'Docs', internal: true }
    ]
  },
  {
    title: 'Community',
    links: [
      { href: 'https://github.com/stablyai/orca', label: 'GitHub', external: true },
      { href: 'https://discord.gg/fzjDKHxv8Q', label: 'Discord', external: true },
      { href: 'https://x.com/orca_build', label: 'X', external: true }
    ]
  },
  {
    title: 'Company',
    links: [
      { href: 'https://stably.ai', label: 'Stably', external: true },
      { href: `${SITE_ORIGIN}/privacy`, label: 'Privacy' },
      { href: `${SITE_ORIGIN}/terms`, label: 'Terms' }
    ]
  }
]

export function DocsFooter() {
  return (
    <footer className="border-t border-white/[0.06] bg-background">
      <div className="site-container py-16 md:py-20">
        <div className="grid gap-12 md:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div>
            {/* FORK: upstream's redesigned footer lockup, wordmark rebranded to KILN; tagline kept from the fork. */}
            <a href={SITE_ORIGIN} className="inline-flex items-center gap-2.5 text-white">
              <Image src="/docs/logo.svg" alt="" width={32} height={20} />
              <span className="text-[15px] font-semibold tracking-[-0.02em]">KILN</span>
            </a>
            <p className="mt-5 max-w-xs text-sm leading-relaxed text-muted-foreground">
              The worktree IDE for AI coding agents. Free and open source.
            </p>
          </div>

          {columns.map((column) => (
            <div key={column.title}>
              <h4 className="text-[13px] font-medium text-white">{column.title}</h4>
              <ul className="mt-4 space-y-3">
                {column.links.map((link) => (
                  <li key={link.href}>
                    {link.internal ? (
                      <Link
                        href={link.href}
                        className="text-[13.5px] text-muted-foreground transition-colors hover:text-white"
                      >
                        {link.label}
                      </Link>
                    ) : (
                      <a
                        href={link.href}
                        {...(link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                        className="text-[13.5px] text-muted-foreground transition-colors hover:text-white"
                      >
                        {link.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-16 flex flex-col gap-3 border-t border-white/[0.06] pt-8 text-[12.5px] text-muted-foreground md:flex-row md:items-center md:justify-between">
          {/* FORK: replace upstream Stably AI / Y Combinator attribution; the fork has no such backing claim. */}
          <p>© {currentYear} Kiln. All rights reserved.</p>
        </div>
      </div>
    </footer>
  )
}
