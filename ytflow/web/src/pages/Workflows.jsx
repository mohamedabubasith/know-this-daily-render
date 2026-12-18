import React, { useEffect, useState } from 'react'
import { api, fmtTime } from '../api.js'
import { go } from '../App.jsx'

export default function Workflows() {
  const [list, setList] = useState(null)
  const [err, setErr] = useState('')
  const load = () => api('GET', '/workflows').then(setList).catch(e => setErr(e.message))
  useEffect(() => { load() }, [])

  const create = async () => {
    const wf = await api('POST', '/workflows', { name: 'New workflow', nodes: [], edges: [] }).catch(e => setErr(e.message))
    if (wf) go('workflows/' + wf.id)
  }
  const run = async id => {
    try { const r = await api('POST', `/workflows/${id}/run`); go('runs/' + r.runId) } catch (e) { setErr(e.message) }
  }
  const del = async (id, name) => {
    if (!confirm(`Delete "${name}"? Its past runs stay in Runs.`)) return
    await api('DELETE', '/workflows/' + id).catch(e => setErr(e.message)); load()
  }
  return (
    <div className="page">
      <div className="bar"><h1>Workflows</h1><button onClick={create}>New workflow</button></div>
      {err && <p className="err">{err}</p>}
      {!list ? <p className="muted">Loading…</p> : list.length === 0 ? <p className="muted">No workflows yet.</p> : (
        <table>
          <thead><tr><th>Name</th><th>Nodes</th><th>Schedule</th><th>Saved</th><th></th></tr></thead>
          <tbody>{list.map(w => (
            <tr key={w.id}>
              <td><a href={'#/workflows/' + w.id}>{w.name}</a></td>
              <td>{w.nodes}</td>
              <td>{w.schedule ? `Daily ${w.schedule.time} (${w.schedule.timezone})` : 'Manual'}</td>
              <td className="muted">{fmtTime(w.updatedAt)}</td>
              <td className="right"><button onClick={() => run(w.id)}>Run</button> <button className="ghost" onClick={() => del(w.id, w.name)}>Delete</button></td>
            </tr>))}</tbody>
        </table>)}
    </div>
  )
}
