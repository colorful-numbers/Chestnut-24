import Link from 'next/link'
import { ArrowUp } from 'lucide-react'
import { BookMark } from '../components/BookMark'
import { useI18n } from '../lib/i18n'

export default function Footer() {
  const { t } = useI18n()
  const version = process.env.NEXT_PUBLIC_APP_VERSION
  return <footer className="site-footer">
    <div className="site-footer__inner">
      <Link className="site-nav__brand" href="/" aria-label={t.brand}><BookMark /></Link>
      <nav className="site-footer__menu" aria-label="页尾导航">
        <Link href="/cast">{t.footerMenu.cast}</Link>
        <Link href="/defn">{t.footerMenu.world}</Link>
        <Link href="/fragments">{t.footerMenu.stories}</Link>
        <Link href="/docs">{t.footerMenu.docs}</Link>
        <Link href="/privacy">{t.footerMenu.privacy}</Link>
      </nav>
      <a href="#__next" className="folio-circle" aria-label="回到顶部"><ArrowUp size={18} /></a>
      <p>{t.footer}</p>
      <small>© {new Date().getFullYear()} {t.brand}{version ? ' · ' + version : ''} · {t.footerRights}</small>
    </div>
  </footer>
}
