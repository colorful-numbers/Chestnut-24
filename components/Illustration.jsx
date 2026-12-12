// Print palettes operate on rendered luminance. No source art or approved
// scene lighting is changed. Preserve the alpha of the separate drawing planes.
const plates = {
  cobalt: ['0e233e','183455','25547a','4987ac','80b4d3','b3d7e9','d7ecf2','f3f8f7','fffbef'],
  sky: ['162f4b','24526d','3885a7','64b6d0','95ccde','b5e0e7','d3e9eb','e2f4f9','ffffff'],
  portrait: ['111a30','172744','22395c','416189','6493ac','95bbce','c8d8e2','f4e8df','fffdf2'],
  sunset: ['15233e','30375b','474f6c','7b647d','af8183','dea07d','f5c28b','ffe3b9','fff9ee'],
  dusk: ['10172f','1e2850','2e416f','436294','657fac','8ba8ca','a8c7df','e5e4eb','fdf6f3'],
  gold: ['171c32','374156','6c6d6d','997746','b88c54','dea945','f9c452','ffde8b','fff9e7'],
}

export function PrintPlates() {
  return <svg width="0" height="0" className="print-plates" aria-hidden="true" focusable="false">
    <defs>{Object.entries(plates).map(([key, colors]) => {
      const channel = offset => colors.map(color =>
        (parseInt(color.slice(offset,offset+2),16)/255).toFixed(4)).join(' ')
      return <filter key={key} id={'plate-'+key} colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%">
        <feColorMatrix type="saturate" values="0" />
        <feComponentTransfer>
          <feFuncR type="table" tableValues={channel(0)} />
          <feFuncG type="table" tableValues={channel(2)} />
          <feFuncB type="table" tableValues={channel(4)} />
        </feComponentTransfer>
      </filter>
    })}</defs>
  </svg>
}

const paletteById = {
  'miracle-measure': 'sky', 'sylph-corridor': 'cobalt', 'ten-year-waking': 'sunset',
  'silent-city': 'dusk', 'white-blade': 'gold', qi: 'sunset', artifact101: 'cobalt',
}

export default function Illustration({ src, id, palette = paletteById[id] || 'cobalt', className = '', eager, ...rest }) {
  if (!src) return null
  return <img src={src} alt="" className={className} draggable="false" decoding="async"
    loading={eager ? 'eager' : 'lazy'} style={{ filter: 'url(#plate-'+palette+')' }} {...rest} />
}

export function Migration() {
  // The two halves of each wing pivot about the shoulder. Set their phases
  // from the same scroll position as the background, with no free-running loop.
  return <div className="migration" aria-hidden="true">
    {[[4,35,.54,-18],[11,16,.72,-15],[17,27,.41,18],[73,4,.52,13],[93,21,.8,-8],[99,9,.47,-23],[88,10,.38,-14]].map(([x,y,s,r],i) =>
      <svg key={i} viewBox="0 0 90 90" style={{ left:x+'%',top:y+'%',width:s+'em',transform:'rotate('+r+'deg)' }}>
        <path d="M79 41 Q71 40 69 38 Q65 34 51 36 L34 42 L5 33 L27 44 L3 54 L35 48 Q62 52 72 43 Z" />
        <path className="wing" d="M61 40 Q49 28 16 9 Q31 23 39 45 L36 49 Q36 61 17 78 Q47 65 57 46 Z" />
        <path fill="#fde5bf" d="M44 46 Q59 49 67 43 Q53 46 40 43 Z" />
      </svg>)}
  </div>
}
