import Link from 'next/link'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import Carousel from './Carousel'
import Illustration from './Illustration'
import { FolioNumber } from './BookMark'

export default function StoryCarousel({ label, title, locale, stories, hooks, maxItems = 5, moreLabel, moreHref = '/fragments' }) {
  const items = stories.slice(0,Math.min(5,maxItems))
  if (!items.length) return null
  return <section id="notice" className="folio-section stories-entry">
    <div className="folio-heading">
      <div>
        <span className="folio-label"><FolioNumber value={3} />{label}</span>
        <h2>{title}</h2>
      </div>
      <Link className="folio-link" href={moreHref}>{moreLabel}<ArrowRight size={18} /></Link>
    </div>
    <Carousel ariaLabel={title} items={items} renderItem={(item, index, hidden) => {
      const copy = item[locale] || item.zh
      return <Link className="story-carousel__card" draggable={false} tabIndex={hidden ? -1 : 0}
        href={'/fragments/'+item.id}>
        <Illustration id={item.id} src={item.media} />
        <div className="story-carousel__copy">
          <time>{copy.time || item.time}</time>
          <h3>{copy.title}</h3>
          {hooks?.[item.id] && <p>{hooks[item.id]}</p>}
        </div>
        <ArrowUpRight size={26} />
      </Link>
    }} />
  </section>
}
