import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import Illustration from './Illustration'
import { usePlateMotion } from './SiteEffects'

const subjects = {
  artifact101: [
    ['bus-stop-far', 'cobalt'],
    ['turn-02', 'portrait'],
    ['gulls-near', 'cobalt'],
  ],
  qi: [
    ['monument-far', 'sunset'],
    ['monument-02', 'portrait'],
    ['flowers-near', 'gold'],
  ],
}

export default function CharacterAnimationScene({ id, title, hook, editor }) {
  const picture = usePlateMotion()
  return <Link className={'cast-print cast-print--'+id} href={'/cast/'+id}>
    <div className="cast-print__picture" ref={picture} aria-hidden="true">
      {subjects[id].map(([file,palette]) =>
        <Illustration key={file} src={'/animation/cast/'+id+'/'+file+'.png'} palette={palette} />)}
      <span className="print-finder" />
    </div>
    <div className="cast-print__caption">
      <h3>{title}</h3>
      <p>{hook}</p>
      <span>{editor ? '一起写作' : '以此视角阅读'}<ArrowUpRight size={17} /></span>
    </div>
  </Link>
}
