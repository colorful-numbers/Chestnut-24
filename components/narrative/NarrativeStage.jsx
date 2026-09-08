import CharacterDisplay from '../CharacterDisplay'

export default function NarrativeStage(props) {
  return <div className="narrative-stage"><CharacterDisplay {...props} locale="zh" autoOpen fullscreen backHref="/cast" /></div>
}
