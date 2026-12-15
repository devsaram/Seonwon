import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '선원 — 역사 학습용 왕조 가계도 생성 툴',
  description:
    '다처제, 양자, 방계 승계 등 복잡한 왕조 계보를 시각화하고 타임라인 및 블라인드 퀴즈로 학습하는 로컬 우선 인터랙티브 캔버스',
  manifest: '/site.webmanifest',
  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Noto+Serif+KR:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable.min.css"
        />
      </head>
      <body className="antialiased selection:bg-[#1E3A5F]/15 selection:text-[#1E3A5F] dark:selection:bg-[#5887C6]/25 dark:selection:text-[#F1EFEA]">
        {children}
      </body>
    </html>
  );
}
