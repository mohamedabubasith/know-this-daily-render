import React, { useEffect, useState } from 'react'
import { api, fmtTime, dur } from '../api.js'

export const Status = ({ s }) => <span className={'status ' + s}>{(s || '').replace('_', ' ')}</span>

export default function Runs() {
  const [list, setList] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    const load = () => api('GET', '/runs').then(setList).catch(e => setErr(e.message))
    load(); const t = setInterval(load, 8000); return () => clearInterval(t)
  }, [])
  return (
    <div className="page">
      <div className="bar"><h1>Runs</h1></div>
      {err && <p className="err">{err}</p>}
      {!list ? <p className="muted">Loading…</p> : list.length === 0 ? <p className="muted">No runs yet.</p> : (
        <table>
          <thead><tr><th>Workflow</th><th>Status</th><th>Started by</th><th>Started</th><th>Took</th></tr></thead>
          <tbody>{list.map(r => (
            <tr key={r.id}>
              <td><a href={'#/runs/' + r.id}>{r.workflowName || r.workflowId}</a></td>
              <td><Status s={r.status} /></td>
              <td>{r.trigger === 'schedule' ? 'Schedule' : 'You'}</td>
              <td className="muted">{fmtTime(r.startedAt || r.createdAt)}</td>
              <td className="muted">{dur(r.startedAt, r.finishedAt)}</td>
            </tr>))}</tbody>
        </table>)}
    </div>
  )
}
