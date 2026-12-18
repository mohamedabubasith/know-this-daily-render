import React, { useEffect, useState } from 'react'
import { api } from '../api.js'

export default function Nodes() {
  const [list, setList] = useState(null)
  const [msg, setMsg] = useState('')
  const load = () => api('GET', '/nodes').then(setList).catch(e => setMsg(e.message))
  useEffect(() => { load() }, [])

  const upload = async e => {
    const f = e.target.files[0]; if (!f) return
    setMsg('Uploading…')
    const b64 = await new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result.split(',')[1]); r.readAsDataURL(f) })
    try { const r = await api('POST', '/nodes', { zip: b64 }); setMsg(`Installed ${r.name} ${r.version}.`); load() } catch (err) { setMsg(err.message) }
    e.target.value = ''
  }
  return (
    <div className="page">
      <div className="bar"><h1>Nodes</h1>
        <label className="button">Upload a node (.zip)<input type="file" accept=".zip" hidden onChange={upload} /></label></div>
      {msg && <p className="small">{msg}</p>}
      <p className="muted small">A node is a folder with node.json (its ports, settings and retry rules) and handler.py (a class that extends BaseNode).
        Zip it with tools/pack_node.py and upload it here. Each version is kept, and every workflow stays on the version it was built with until you change it.</p>
      {!list ? <p className="muted">Loading…</p> : (
        <div className="cards">{list.map(n => { const m = n.versions[n.latest]; return (
          <div key={n.name} className="card">
            <div className="bar"><b>{m.displayName}</b><span className={'badge ' + m.runtime}>{m.runtime === 'worker' ? 'container' : 'lambda'}</span></div>
            <p className="small">{m.description}</p>
            <p className="small muted">{n.name} · versions {Object.keys(n.versions).join(', ')}</p>
            <p className="small">In: {(m.inputs || []).map(p => `${p.name} (${p.type})`).join(', ') || 'none'}<br />
              Out: {(m.outputs || []).map(p => `${p.name} (${p.type})`).join(', ') || 'none'}</p>
          </div>) })}</div>)}
    </div>
  )
}
