import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight, Clapperboard, Menu, Pause, Play, X } from 'lucide-react'
import { useRouter } from 'next/router'
import { BookMark } from '../components/BookMark'
import { useMotion } from '../components/SiteEffects'
import { useI18n } from '../lib/i18n'

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false)
  const nav = useRef(null)
  const toggle = useRef(null)
  const router = useRouter()
  const { enabled, toggle: toggleMotion } = useMotion()
  const { t, locale, setLocale, locales, maintenanceLocales } = useI18n()
  const languages = locales.filter(item => !maintenanceLocales.includes(item))
  const nextLocale = languages.find(item => item !== locale)
  const links = [
    { href: '/cast', label: t.nav.system },
    { href: '/defn', label: t.nav.defn },
    { href: '/fragments', label: t.nav.notice },
  ]
  const isHere = href => router.pathname === href || router.pathname.startsWith(href + '/')
  const close = () => setIsOpen(false)
  useEffect(() => {
    if (!isOpen) return
    const desktop = matchMedia('(min-width: 841px)')
    const dismiss = () => { close(); toggle.current?.focus({ preventScroll: true }) }
    const keys = event => {
      if (event.key === 'Escape') dismiss()
      if (event.key !== 'Tab') return
      const items = [...nav.current.querySelectorAll('a,button')].filter(el => el.offsetWidth > 0)
      if (event.shiftKey && document.activeElement === items[0]) {
        event.preventDefault()
        items.at(-1).focus()
      } else if (!event.shiftKey && document.activeElement === items.at(-1)) {
        event.preventDefault()
        items[0].focus()
      }
    }
    document.body.classList.add('nav-is-open')
    document.addEventListener('keydown', keys)
    desktop.addEventListener('change', close)
    router.events.on('routeChangeStart', close)
    return () => {
      document.body.classList.remove('nav-is-open')
      document.removeEventListener('keydown', keys)
      desktop.removeEventListener('change', close)
      router.events.off('routeChangeStart', close)
    }
  }, [isOpen, router.events])

  return <nav ref={nav} className={'site-nav' + (isOpen ? ' is-open' : '')} aria-label="主导航">
    <div className="site-nav__inner">
      <Link className="site-nav__brand" href="/" aria-label={t.brand} onClick={close}><BookMark /></Link>
      <div className="site-nav__links">
        {links.map(({ href, label }) => <Link key={href} href={href}
          aria-current={isHere(href) ? 'page' : undefined}>{label}</Link>)}
      </div>
      <div className="site-nav__actions">
        {nextLocale && <button type="button" onClick={() => setLocale(nextLocale)}
          aria-label={t.nav.language}>{nextLocale.toUpperCase()}</button>}
        <button type="button" className="site-nav__motion" aria-pressed={enabled}
          aria-label="页面动效" title={enabled ? '暂停页面动效' : '开启页面动效'} onClick={toggleMotion}>
          {enabled ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
          <span>动效</span>
        </button>
        <Link className="site-nav__board" href="/storyboard" onClick={close}
          aria-current={isHere('/storyboard') || isHere('/studio') ? 'page' : undefined}>
          <Clapperboard size={16} />故事板
        </Link>
        <button type="button" ref={toggle} className="site-nav__menu" aria-label={isOpen ? '关闭菜单' : t.nav.menu}
          aria-controls="site-mobile-navigation" aria-expanded={isOpen} onClick={() => setIsOpen(open => !open)}>
          {isOpen ? <X /> : <Menu />}
        </button>
      </div>
    </div>
    {isOpen && <div className="site-nav__mobile" id="site-mobile-navigation">
      {[{ href: '/', label: t.brand }, ...links].map(({ href, label }, i) =>
        <Link key={href} href={href} aria-current={isHere(href) ? 'page' : undefined} onClick={close}>
          <small>0{i + 1}</small>{label}<ArrowUpRight />
        </Link>)}
    </div>}
  </nav>
}
