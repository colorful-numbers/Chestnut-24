import Link from 'next/link'
import { ArrowDown, ArrowRight } from 'lucide-react'
import { usePlateMotion } from './SiteEffects'
import Illustration, { Migration } from './Illustration'

function Frontispiece({ copy }) {
  const picture = usePlateMotion()
  return <div className="cover-picture" ref={picture} aria-hidden="true">
    <div className="cover-picture__frame">
      <div className="cover-picture__city">
        <Illustration palette="sky" src={copy.layers?.background || copy.image} className="cover-picture__sky" eager fetchpriority="high" />
        <Illustration palette="cobalt" src={copy.layers?.balloons} className="cover-picture__balloons" eager />
        <Illustration palette="cobalt" src={copy.layers?.foreground} className="cover-picture__foreground" eager />
      </div>
      <div className="cover-picture__light" />
      <svg className="cover-orbit" viewBox="0 0 720 500" fill="none">
        <g transform="rotate(-22 380 235)" stroke="white">
          <ellipse cx="380" cy="235" rx="396" ry="76" strokeWidth=".9" />
          <ellipse cx="380" cy="235" rx="385" ry="69" strokeWidth=".55" strokeDasharray="2 5" />
          <circle cx="82" cy="285" r="5" fill="#efae4c" />
        </g>
        <path stroke="#fff" d="M210 0v90m-6 -6h12M590 326v112m-6 -6h12" />
        <circle cx="210" cy="94" r="2" fill="#fff" />
      </svg>
    </div>
    <div className="cover-picture__portrait">
      <Illustration palette="portrait" src="/animation/cast/artifact101/turn-03.png" eager fetchpriority="high" />
    </div>
    <Migration />
    <div className="cover-seeds">
      {Array.from({ length: 18 }, (_,i) =>
        <i key={i} style={{ '--seed': i, left: (i*37%90+5)+'%',top:(i*53%82+8)+'%' }} />)}
    </div>
    <span className="cover-picture__register" />
  </div>
}

export default function LayeredWorldHero({ copy, firstStory }) {
  return <section id="overview" className="world-hero">
    <div className="cover-copy">
      <div className="cover-kicker">{copy.kicker}</div>
      <h1 aria-label={copy.title}>
        {Array.from(copy.title).map((letter,index) =>
          <span key={index} aria-hidden="true" style={{ '--letter':index }}>{letter}</span>)}
      </h1>
      <div className="cover-staff" aria-hidden="true">
        <i /><i /><i /><i /><i /><span>Chestnut</span><sup>24</sup>
      </div>
      <p>{copy.subtitle}</p>
      <div className="cover-actions">
        <Link href={firstStory ? '/fragments/'+firstStory.id : copy.primaryHref} className="read-button">
          {copy.primary}<ArrowRight size={18} />
        </Link>
        <a href={copy.secondaryHref} className="folio-link">{copy.secondary}<ArrowDown size={16} /></a>
      </div>
    </div>
    <Frontispiece copy={copy} />
  </section>
}
