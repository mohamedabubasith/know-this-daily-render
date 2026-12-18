import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { ReactFlow, ReactFlowProvider, Background, Controls, MiniMap, Handle, Position, addEdge,
  useNodesState, useEdgesState, useReactFlow } from '@xyflow/react'
import { api, PORT_COLORS } from '../api.js'
import { go } from '../App.jsx'

const RegistryCtx = React.createContext({})
const manifestOf = (reg, type, version) => reg[type]?.versions?.[version]

function YtNode({ data, selected }) {
  const reg = React.useContext(RegistryCtx)
  const m = manifestOf(reg, data.type, data.version)
  if (!m) return <div className="node missing">{data.type} {data.version}<br />not installed</div>
  const rows = Math.max(m.inputs?.length || 0, m.outputs?.length || 0)
  return (
    <div className={'node' + (selected ? ' sel' : '')}>
      <div className="node-head">
        <span className="node-title">{data.label || m.displayName}</span>
        <span className={'badge ' + m.runtime}>{m.runtime === 'worker' ? 'container' : 'lambda'}</span>
      </div>
      <div className="node-sub">{m.displayName} · v{data.version}</div>
      <div className="ports" style={{ minHeight: rows * 24 }}>
        {(m.inputs || []).map((p, i) => (
          <div key={'i' + p.name} className="port in" style={{ top: 6 + i * 24 }}>
            <Handle type="target" position={Position.Left} id={p.name} style={{ background: PORT_COLORS[p.type] }} />
            <span>{p.name}{p.required ? '*' : ''}</span>
          </div>))}
        {(m.outputs || []).map((p, i) => (
          <div key={'o' + p.name} className="port out" style={{ top: 6 + i * 24 }}>
            <span>{p.name}</span>
            <Handle type="source" position={Position.Right} id={p.name} style={{ background: PORT_COLORS[p.type] }} />
          </div>))}
      </div>
    </div>
  )
}
const nodeTypes = { yt: YtNode }

function ConfigField({ f, value, onChange }) {
  const v = value ?? f.default ?? ''
  if (f.type === 'select') return <select value={v} onChange={e => onChange(e.target.value)}>{f.options.map(o => <option key={o}>{o}</option>)}</select>
  if (f.type === 'boolean') return <input type="checkbox" checked={!!v} onChange={e => onChange(e.target.checked)} />
  if (f.type === 'text') return <textarea rows={5} value={v} onChange={e => onChange(e.target.value)} />
  if (f.type === 'number') return <input type="number" step="any" value={v} onChange={e => onChange(e.target.value === '' ? '' : Number(e.target.value))} />
  return <input value={v} placeholder={f.type === 'key' ? 'Name of a saved key' : ''} onChange={e => onChange(e.target.value)} />
}

function Inspector({ node, reg, onData, onDelete }) {
  if (!node) return <div className="inspector muted">Pick a node to set it up. Drag from a right-side dot to a left-side dot to pass data along.</div>
  const { data } = node
  const entry = reg[data.type]
  const m = manifestOf(reg, data.type, data.version)
  const versions = entry ? Object.keys(entry.versions) : []
  return (
    <div className="inspector">
      <h3>{m?.displayName || data.type}</h3>
      {m && <p className="muted small">{m.description}</p>}
      <label>Label<input value={data.label || ''} placeholder={m?.displayName} onChange={e => onData({ label: e.target.value })} /></label>
      <label>Version<select value={data.version} onChange={e => onData({ version: e.target.value })}>
        {versions.map(v => <option key={v} value={v}>{v}{v === entry.latest ? ' (latest)' : ''}</option>)}</select></label>
      {(m?.config || []).map(f => (
        <label key={f.key} className={f.type === 'boolean' ? 'inline' : ''}>
          {f.label || f.key}{f.required ? ' *' : ''}
          <ConfigField f={f} value={data.config?.[f.key]} onChange={val => onData({ config: { ...(data.config || {}), [f.key]: val } })} />
          {f.help && <span className="muted small">{f.help}</span>}
        </label>))}
      {m && <p className="muted small">Retries: up to {m.retry.maxAttempts} tries, first wait {m.retry.intervalSeconds} s, ×{m.retry.backoffRate} each time.</p>}
      <button className="ghost danger" onClick={onDelete}>Remove node</button>
    </div>
  )
}

function Canvas({ id }) {
  const [reg, setReg] = useState(null)
  const [name, setName] = useState('')
  const [nodes, setNodes, onNodesChange] = useNodesState([])
  const [edges, setEdges, onEdgesChange] = useEdgesState([])
  const [selId, setSelId] = useState(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const { screenToFlowPosition } = useReactFlow()

  useEffect(() => {
    Promise.all([api('GET', '/nodes'), api('GET', '/workflows/' + id)]).then(([list, wf]) => {
      const r = {}; list.forEach(n => { r[n.name] = n }); setReg(r)
      setName(wf.name)
      setNodes((wf.nodes || []).map(n => ({ id: n.id, type: 'yt', position: n.position || { x: 0, y: 0 },
        data: { type: n.type, version: n.version, label: n.label || '', config: n.config || {} } })))
      setEdges((wf.edges || []).map(e => ({ ...e, id: e.id || `${e.source}.${e.sourceHandle}-${e.target}.${e.targetHandle}` })))
    }).catch(e => setMsg(e.message))
  }, [id])

  const portType = useCallback((nodeId, handle, side) => {
    const n = nodes.find(x => x.id === nodeId)
    const m = n && manifestOf(reg || {}, n.data.type, n.data.version)
    return m?.[side]?.find(p => p.name === handle)?.type
  }, [nodes, reg])

  const isValidConnection = useCallback(c => {
    if (c.source === c.target) return false
    const a = portType(c.source, c.sourceHandle, 'outputs'), b = portType(c.target, c.targetHandle, 'inputs')
    return !!a && !!b && (a === b || a === 'any' || b === 'any')
  }, [portType])

  const onConnect = useCallback(c => {
    const many = portType(c.target, c.targetHandle, 'inputs') === 'images'
    setEdges(es => addEdge({ ...c, id: `${c.source}.${c.sourceHandle}-${c.target}.${c.targetHandle}` },
      many ? es : es.filter(e => !(e.target === c.target && e.targetHandle === c.targetHandle))))
  }, [portType])

  const addNode = (name, pos) => {
    const entry = reg[name]
    const nid = name + '_' + Math.random().toString(36).slice(2, 7)
    setNodes(ns => [...ns, { id: nid, type: 'yt', position: pos || { x: 80 + ns.length * 40, y: 80 + ns.length * 40 },
      data: { type: name, version: entry.latest, label: '', config: {} } }])
    setSelId(nid)
  }
  const onDrop = e => {
    e.preventDefault()
    const name = e.dataTransfer.getData('application/ytflow')
    if (name) addNode(name, screenToFlowPosition({ x: e.clientX, y: e.clientY }))
  }

  const sel = nodes.find(n => n.id === selId)
  const updateSel = patch => {
    setNodes(ns => ns.map(n => n.id === selId ? { ...n, data: { ...n.data, ...patch } } : n))
    if (patch.version) {  // drop wires to ports the new version doesn't have
      const m = manifestOf(reg, sel.data.type, patch.version)
      const ins = new Set((m.inputs || []).map(p => p.name)), outs = new Set((m.outputs || []).map(p => p.name))
      setEdges(es => es.filter(e => !((e.target === selId && !ins.has(e.targetHandle)) || (e.source === selId && !outs.has(e.sourceHandle)))))
    }
  }
  const removeSel = () => {
    setNodes(ns => ns.filter(n => n.id !== selId)); setEdges(es => es.filter(e => e.source !== selId && e.target !== selId)); setSelId(null)
  }

  const body = () => ({
    name,
    nodes: nodes.map(n => ({ id: n.id, type: n.data.type, version: n.data.version, label: n.data.label, config: n.data.config, position: n.position })),
    edges: edges.map(({ id, source, sourceHandle, target, targetHandle }) => ({ id, source, sourceHandle, target, targetHandle })),
  })
  const save = async () => {
    setBusy(true); setMsg('')
    try { const w = await api('PUT', '/workflows/' + id, body()); setMsg(w.schedule ? `Saved. Runs daily at ${w.schedule.time} (${w.schedule.timezone}).` : 'Saved.'); return true }
    catch (e) { setMsg(e.message); return false } finally { setBusy(false) }
  }
  const run = async () => {
    if (!(await save())) return
    try { const r = await api('POST', `/workflows/${id}/run`); go('runs/' + r.runId) } catch (e) { setMsg(e.message) }
  }

  const groups = useMemo(() => {
    const g = {}
    Object.values(reg || {}).forEach(n => { const m = n.versions[n.latest]; (g[m.category || 'Other'] ||= []).push(n) })
    return g
  }, [reg])

  if (!reg) return <div className="page"><p className="muted">{msg || 'Loading…'}</p></div>
  return (
    <RegistryCtx.Provider value={reg}>
      <div className="editor">
        <div className="toolbar">
          <a href="#/workflows">← Workflows</a>
          <input className="name" value={name} onChange={e => setName(e.target.value)} />
          <span className="muted small">{msg}</span>
          <button className="ghost" disabled={busy} onClick={save}>Save</button>
          <button disabled={busy} onClick={run}>Save and run</button>
        </div>
        <div className="workspace">
          <aside className="palette">
            {Object.entries(groups).map(([cat, list]) => (
              <div key={cat}><h4>{cat}</h4>
                {list.map(n => { const m = n.versions[n.latest]; return (
                  <div key={n.name} className="pal-item" draggable onDragStart={e => e.dataTransfer.setData('application/ytflow', n.name)}
                    onClick={() => addNode(n.name)} title={m.description}>
                    {m.displayName}<span className="muted small"> v{n.latest}</span>
                  </div>) })}
              </div>))}
            <p className="muted small">Drag a node onto the canvas, or click to add it.</p>
          </aside>
          <div className="flow" onDragOver={e => e.preventDefault()} onDrop={onDrop}>
            <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange}
              onConnect={onConnect} isValidConnection={isValidConnection} onNodeClick={(_, n) => setSelId(n.id)}
              onPaneClick={() => setSelId(null)} fitView deleteKeyCode={['Delete', 'Backspace']}>
              <Background /><Controls /><MiniMap pannable zoomable />
            </ReactFlow>
          </div>
          <Inspector node={sel} reg={reg} onData={updateSel} onDelete={removeSel} />
        </div>
      </div>
    </RegistryCtx.Provider>
  )
}

export default function Editor({ id }) {
  return <ReactFlowProvider><Canvas id={id} /></ReactFlowProvider>
}
