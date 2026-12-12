import { Html, Head, Main, NextScript } from 'next/document'

export default function Document() {
  return <Html lang="zh-CN">
    <Head>
      <link rel="preload" href="/fonts/reading.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      <link rel="preload" href="/fonts/ui.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
    </Head>
    <body><Main /><NextScript /></body>
  </Html>
}
