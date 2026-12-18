import React, { useEffect, useState } from 'react'
import { Authenticator } from '@aws-amplify/ui-react'
import Workflows from './pages/Workflows.jsx'
import Editor from './pages/Editor.jsx'
import Runs from './pages/Runs.jsx'
import Run from './pages/Run.jsx'
import Nodes from './pages/Nodes.jsx'
import Keys from './pages/Keys.jsx'

// Tiny hash router: #/workflows, #/workflows/<id>, #/runs, #/runs/<id>, #/nodes, #/keys
function useHash() {
  const [h, setH] = useState(window.location.hash || '#/workflows')
  useEffect(() => {
    const f = () => setH(window.location.hash || '#/workflows')
    window.addEventListener('hashchange', f)
    return () => window.removeEventListener('hashchange', f)
  }, [])
  return h.replace(/^#\//, '').split('/')
}
export const go = p => { window.location.hash = '#/' + p }

function Page() {
  const [section, id] = useHash()
  if (section === 'workflows' && id) return <Editor id={id} />
  if (section === 'runs' && id) return <Run id={id} />
  if (section === 'runs') return <Runs />
  if (section === 'nodes') return <Nodes />
  if (section === 'keys') return <Keys />
  return <Workflows />
}

export default function App() {
  const [section] = useHash()
  return (
    <Authenticator loginMechanisms={['email']}>
      {({ signOut }) => (
        <div className="app">
          <header>
            <b className="logo">ytflow</b>
            <nav>
              {[['workflows', 'Workflows'], ['runs', 'Runs'], ['nodes', 'Nodes'], ['keys', 'Keys']].map(([k, l]) => (
                <a key={k} href={'#/' + k} className={section === k ? 'on' : ''}>{l}</a>
              ))}
            </nav>
            <button className="ghost" onClick={signOut}>Sign out</button>
          </header>
          <main><Page /></main>
        </div>
      )}
    </Authenticator>
  )
}
