import { Tajawal } from 'next/font/google'
import './globals.css'

const tajawal = Tajawal({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '700'],
  variable: '--font-tajawal',
  display: 'swap',
})

export const dynamic = 'force-dynamic'
export const revalidate = 0

export const metadata = {
  title: 'Vetrina | Attia Web Solution',
  description: 'نظام إدارة متجر الملابس - Vetrina',
  manifest: '/manifest.json',
  icons: {
    icon: [{ url: '/vetrina-app-icon.png', type: 'image/png' }],
    shortcut: ['/vetrina-app-icon.png'],
    // iOS fills transparency with black and crops to a rounded square, so the
    // home screen gets the copy that sits on the charcoal plate.
    apple: [{ url: '/icon-192.png', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Vetrina',
  },
}

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  // The logo's gold, as in manifest.json: the phone's status bar and the
  // installed app's title bar. A storefront keeps its own (app/s/layout.js).
  themeColor: '#d4af37',
}

export default function RootLayout({ children }) {
  return (
    <html lang="ar" dir="rtl" className={tajawal.variable}>
      <head>
        <link rel="icon" href="/vetrina-app-icon.png" type="image/png" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
      </head>
      <body className="font-tajawal bg-surface min-h-screen antialiased">
        {children}
      </body>
    </html>
  )
}
