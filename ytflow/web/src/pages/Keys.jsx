import React, { useEffect, useState } from 'react'
import { api, fmtTime } from '../api.js'

export default function Keys() {
  const [list, setList] = useState(null)
  const [name, setName] = useState('')
  const [value, setValue] = useState('')
  const [msg, setMsg] = useState('')
  const load = () => api('GET', '/keys').then(setList).catch(e => setMsg(e.message))
  useEffect(() => { load() }, [])
  const save = async e => {
    e.preventDefault()
    try { await api('PUT', '/keys/' + name.trim(), { value }); setMsg(`Saved ${name.trim()}.`); setName(''); setValue(''); load() } catch (err) { setMsg(err.message) }
  }
  const del = async n => { if (confirm(`Delete ${n}?`)) { await api('DELETE', '/keys/' + n).catch(e => setMsg(e.message)); load() } }
  return (
    <div className="page">
      <div className="bar"><h1>Keys</h1></div>
      <p className="muted small">Keys are stored encrypted in your AWS account. Nodes read them by name; this page never shows a saved value.</p>
      <form className="keyform" onSubmit={save}>
        <input placeholder="Name, like TELEGRAM_BOT_TOKEN" value={name} onChange={e => setName(e.target.value.toUpperCase())} required />
        <input placeholder="Value" type="password" value={value} onChange={e => setValue(e.target.value)} required autoComplete="off" />
        <button>Save key</button>
      </form>
      {msg && <p className="small">{msg}</p>}
      {list && (list.length === 0 ? <p className="muted">No keys saved yet.</p> : (
        <table><tbody>{list.map(k => (
          <tr key={k.name}><td><code>{k.name}</code></td><td className="muted">{fmtTime(k.updatedAt)}</td>
            <td className="right"><button className="ghost" onClick={() => del(k.name)}>Delete</button></td></tr>))}</tbody></table>))}
    </div>
  )
}
