import StoryBoard from '../components/story/StoryBoard'
import { publicAtlas } from '../lib/atlas-loader'
import { readerPackages } from '../lib/studio/release.mjs'

export async function getStaticProps() {
  const nodes = publicAtlas()
  return { props: { nodes, ...readerPackages(nodes) } }
}

export default function StoryboardPage(props) {
  return <StoryBoard {...props} />
}
