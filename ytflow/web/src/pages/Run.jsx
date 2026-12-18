import React, { useEffect, useState } from 'react'
import { api, fmtTime } from '../api.js'
import { Status } from './Runs.jsx'

function Output({ name, v }) {
  if (v == null) return null
  if (Array.isArray(v) && v.length && v[0]?.url) return (
    <div><b>{name}</b><div className="thumbs">{v.map((x, i) => x.mime?.startsWith('video')
      ? <video key={i} src={x.url} controls /> : <a key={i} href={x.url} target="_blank" rel="noreferrer"><img src={x.url} title={x.credit || ''} /></a>)}</div></div>)
  if (v?.url && v.mime?.startsWith('video')) return <div><b>{name}</b><video className="big" src={v.url} controls /><a href={v.url} download>Download</a></div>
  if (v?.url && v.mime?.startsWith('audio')) return <div><b>{name}</b><audio src={v.url} controls /></div>
  if (v?.url) return <div><b>{name}</b> <a href={v.url} target="_blank" rel="noreferrer">Open file</a></div>
  return <div><b>{name}</b><pre>{typeof v === 'string' ? v : JSON.stringify(v, null, 1)}</pre></div>
}

export default function Run({ id }) {
  const [run, setRun] = useState(null)
  const [err, setErr] = useState('')
  const [open, setOpen] = useState({})
  const load = () => api('GET', '/runs/' + id).then(setRun).catch(e => setErr(e.message))
  useEffect(() => {
    load()
    const t = setInterval(() => { if (!run || ['queued', 'running'].includes(run?.status)) load() }, 4000)
    return () => clearInterval(t)
  }, [id, run?.status])

  const act = async what => { setErr(''); try { await api('POST', `/runs/${id}/${what}`); load() } catch (e) { setErr(e.message) } }
  if (!run) return <div className="page"><p className="muted">{err || 'Loading…'}</p></div>
  const order = (run.workflow?.nodes || []).map(n => n.id)
  return (
    <div className="page">
      <div className="bar">
        <h1>{run.workflowName} <Status s={run.status} /></h1>
        <span>
          {['queued', 'running'].includes(run.status) && <button className="ghost" onClick={() => act('stop')}>Stop</button>}
          {['failed', 'stopped'].includes(run.status) && <button onClick={() => act('retry')}>Retry from the failed step</button>}
          {' '}<a href={'#/workflows/' + run.workflowId}>Open workflow</a>
        </span>
      </div>
      <p className="muted small">Started {fmtTime(run.startedAt || run.createdAt)}{run.finishedAt ? ` · finished ${fmtTime(run.finishedAt)}` : ''}</p>
      {err && <p className="err">{err}</p>}
      {run.error && <p className="err">{run.error}</p>}
      <div className="steps">
        {order.map(nid => {
          const n = run.nodes[nid]
          const wfNode = run.workflow.nodes.find(x => x.id === nid)
          if (!n) return <div key={nid} className="step"><div className="step-head"><b>{wfNode.label || wfNode.type}</b><span className="muted">done earlier</span></div></div>
          return (
            <div key={nid} className={'step ' + n.status}>
              <div className="step-head" onClick={() => setOpen(o => ({ ...o, [nid]: !o[nid] }))}>
                <b>{n.label}</b><span className="muted small">{n.type} v{n.version}</span>
                <Status s={n.status} />
                {n.attempt > 1 && <span className="muted small">try {n.attempt}</span>}
                {n.seconds != null && <span className="muted small">{n.seconds} s</span>}
              </div>
              {n.status === 'retrying' && <p className="small">Retrying at {fmtTime(n.nextAttemptAt)} after: {n.error}</p>}
              {n.status === 'failed' && <p className="err small">{n.error}</p>}
              {(n.history || []).length > 0 && <details><summary className="small">Earlier tries ({n.history.length})</summary>
                {n.history.map(h => <p key={h.attempt} className="small muted">Try {h.attempt}: {h.error}</p>)}</details>}
              {n.outputs && <div className="outputs">{Object.entries(n.outputs).map(([k, v]) => <Output key={k} name={k} v={v} />)}</div>}
              {open[nid] && <pre className="logs">{(n.logs || []).join('\n') || 'No log lines.'}</pre>}
            </div>)
        })}
      </div>
      <p className="muted small">Click a step to see its log.</p>
    </div>
  )
}
