import { useId } from 'react'
import { LIGHTS } from '../../lib/story-shots.mjs'
import Illustration from '../Illustration'

// Only the unconfigured archival still gets a print palette. Keep shot
// settings, including an explicit choice of original light, authoritative.
export function Backdrop({ visual, scene }) {
  const src = visual.backgroundUrl || scene.media
  if (!src) return null
  if (visual.light || visual.background || visual.backgroundUrl || visual.portraitUrl) {
    return <img className="cx-backdrop" src={src} alt="" draggable="false" />
  }
  return <Illustration className="cx-backdrop" id={scene.id} src={src} eager />
}

// Map the luminance of each rendered pixel through five color stops. This
// preserves the linework and silhouette of both still and rigged artwork.
export default function ShotLight({ light = 'original', children }) {
  const filter = 'cx-light-' + useId().replace(/:/g, '')
  const colors = LIGHTS[light]?.colors
  const channel = offset => colors.map(color => (parseInt(color.slice(offset, offset + 2), 16) / 255).toFixed(4)).join(' ')
  return <>
    {colors && <svg width="0" height="0" className="cx-filter-def" aria-hidden="true" focusable="false">
      <defs><filter id={filter} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feColorMatrix type="saturate" values="0.1" />
        <feComponentTransfer>
          <feFuncR type="table" tableValues={channel(0)} />
          <feFuncG type="table" tableValues={channel(2)} />
          <feFuncB type="table" tableValues={channel(4)} />
        </feComponentTransfer>
      </filter></defs>
    </svg>}
    <div className="cx-light" data-light={light} style={colors ? { filter: 'url(#' + filter + ')' } : undefined}>{children}</div>
  </>
}
