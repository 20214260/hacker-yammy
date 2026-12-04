import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'MIRROR TEST · 내 의견을 바꾸면 AI의 조언도 바뀔까?',
  description: '같은 상황에서 입장 한 문장만 바꿔 세 번 묻고, 달라진 판단과 근거를 비교합니다.',
}

export const viewport: Viewport = { themeColor: '#0B1020' }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  )
}
