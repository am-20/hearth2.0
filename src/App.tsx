import { useRoute } from './lib/router'
import { Shell } from './shell/Shell'
import { Goals } from './views/Goals'
import { Inbox } from './views/Inbox'
import { Pages } from './views/Pages'
import { Settings } from './views/Settings'
import { Today } from './views/Today'

const VIEWS = { today: Today, inbox: Inbox, goals: Goals, pages: Pages, settings: Settings }

export default function App() {
  const View = VIEWS[useRoute()]
  return (
    <Shell>
      <View />
    </Shell>
  )
}
