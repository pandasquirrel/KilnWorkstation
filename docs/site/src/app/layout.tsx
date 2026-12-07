import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { RootProvider } from 'fumadocs-ui/provider/next'
import './globals.css'

const siteUrl = 'https://orca.dev'

export const metadata: Metadata = {
  // FORK: keep Kiln docs identity; adopt upstream SEO fields but omit Stably AI
  // authorship/publisher and the @orca_build handles (no fork equivalents yet).
  title: 'Kiln Docs',
  description: 'Product documentation for Kiln — the worktree IDE for AI coding agents.',
  metadataBase: new URL(siteUrl),
  applicationName: 'Kiln Docs',
  category: 'Developer Tools',
  icons: {
    icon: '/docs/favicon.ico',
    shortcut: '/docs/favicon.ico'
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: `${siteUrl}/docs`,
    siteName: 'Kiln',
    title: 'Kiln Docs',
    description: 'Product documentation for Kiln — the worktree IDE for AI coding agents.',
    images: [
      {
        url: '/docs/og',
        width: 1200,
        height: 630,
        alt: 'Kiln Docs'
      }
    ]
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Kiln Docs',
    description: 'Product documentation for Kiln — the worktree IDE for AI coding agents.',
    images: ['/docs/og']
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1
    }
  },
  alternates: {
    canonical: `${siteUrl}/docs`
  }
}

export default function RootLayout({
  children
}: Readonly<{
  children: ReactNode
}>) {
  return (
    <html lang="en" className="dark bg-background text-foreground" suppressHydrationWarning>
      <body className="font-sans antialiased" suppressHydrationWarning>
        <RootProvider theme={{ enabled: false, forcedTheme: 'dark' }} search={{ enabled: false }}>
          {children}
        </RootProvider>
      </body>
    </html>
  )
}
