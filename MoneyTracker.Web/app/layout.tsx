import type { Metadata } from 'next'
import { Plus_Jakarta_Sans } from 'next/font/google'
import './globals.css'

const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font-jakarta', display: 'swap' })

export const metadata: Metadata = {
  title: 'MoneyTracker',
  icons: { icon: [{ url: '/branding/favicon-32x32.png', sizes: '32x32' }, { url: '/branding/icon-192x192.png', sizes: '192x192' }], apple: '/branding/apple-touch-icon-180x180.png' },
}

// Sets data-theme before first paint (same localStorage key as the demo) to avoid a light/dark flash.
const themeScript = `try{var t=localStorage.getItem('mt:theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={jakarta.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  )
}
