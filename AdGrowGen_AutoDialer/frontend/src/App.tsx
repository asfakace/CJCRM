import { useEffect, useMemo, useState } from 'react'
import * as XLSX from 'xlsx'
import { Phone, Upload, Search, Download, ChevronLeft, ChevronRight, LogOut, Users, CheckCircle2, Clock3, Save, Trash2, FileSpreadsheet } from 'lucide-react'
import api from './api'
import type { AuthResponse, CallResult, Contact, User } from './types'

const results: CallResult[] = ['', 'Interested', 'Not Interested', 'Not Answered', 'Busy', 'Call Back', 'Wrong Number']
const card = 'rounded-2xl border border-slate-800 bg-slate-900/80 shadow-xl shadow-black/10'
const field = 'w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-cyan-500'
function App() {
  const [user, setUser] = useState<User | null>(null)
  const [mode, setMode] = useState<'login'|'register'>('login')
  const [name, setName] = useState(''), [email, setEmail] = useState(''), [password, setPassword] = useState('')
  const [contacts, setContacts] = useState<Contact[]>([])
  const [current, setCurrent] = useState(0), [query, setQuery] = useState('')
  const [message, setMessage] = useState(''), [busy, setBusy] = useState(false)
  const active = contacts[current]
  const done = contacts.filter(c => c.result).length
  const filtered = useMemo(() => contacts.map((c,i)=>({c,i})).filter(({c}) => `${c.name} ${c.phone}`.toLowerCase().includes(query.toLowerCase())), [contacts, query])

  async function loadContacts() {
    const { data } = await api.get<Contact[]>('/api/contacts')
    setContacts(data); setCurrent(0)
  }
  useEffect(() => {
    const token = localStorage.getItem('adg_token')
    const saved = localStorage.getItem('adg_user')
    if (token && saved) { const parsed = JSON.parse(saved) as User; setUser(parsed); loadContacts().catch(()=>logout()) }
  }, [])
  function logout() {
    localStorage.removeItem('adg_token'); localStorage.removeItem('adg_user')
    setUser(null); setContacts([])
  }
  async function authenticate(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMessage('')
    try {
      const path = mode === 'login' ? '/api/auth/login' : '/api/auth/register'
      const payload = mode === 'login' ? { email, password } : { name, email, password }
      const { data } = await api.post<AuthResponse>(path, payload)
      localStorage.setItem('adg_token', data.access_token); localStorage.setItem('adg_user', JSON.stringify(data.user))
      setUser(data.user); await loadContacts()
    } catch (err: any) { setMessage(err.response?.data?.detail || 'Could not connect. Check the API and MongoDB settings.') }
    finally { setBusy(false) }
  }
  async function importFile(file?: File) {
    if (!file) return
    try {
      const buffer = await file.arrayBuffer()
      const workbook = XLSX.read(buffer, { type: 'array' })
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[workbook.SheetNames[0]], { defval: '' })
      if (!rows.length) { setMessage('The selected sheet has no contact rows.'); return }
      const headers = Object.keys(rows[0])
      const find = (terms: string[]) => headers.find(h => terms.some(t => h.toLowerCase().includes(t)))
      const nameKey = find(['name']) || headers[0]
      const phoneKey = find(['phone','mobile','number','contact'])
      if (!phoneKey) { setMessage('Phone column not detected. Please use a Phone, Mobile, Number or Contact column.'); return }
      const payload = rows.map(row => ({ name: String(row[nameKey] || 'Unknown'), phone: String(row[phoneKey] || '').trim() })).filter(c => c.phone)
      const { data } = await api.post('/api/contacts/import', payload)
      await loadContacts(); setMessage(`${data.imported} contacts imported successfully.`)
    } catch (err: any) { setMessage(err.response?.data?.detail || 'Unable to import this file.') }
  }
  async function saveContact() {
    if (!active) return
    const result = (document.getElementById('call-result') as HTMLSelectElement).value as CallResult
    const notes = (document.getElementById('call-notes') as HTMLTextAreaElement).value
    try {
      const { data } = await api.patch<Contact>(`/api/contacts/${active.id}`, { result, notes })
      setContacts(prev => prev.map(c => c.id === data.id ? data : c))
      if (current < contacts.length - 1) setCurrent(current + 1)
      setMessage('Call outcome saved.')
    } catch { setMessage('Could not save the call outcome.') }
  }
  async function removeContact(id: string) {
    if (!confirm('Delete this contact?')) return
    await api.delete(`/api/contacts/${id}`); await loadContacts()
  }
  async function exportCsv() {
    const { data } = await api.get('/api/contacts/export', { responseType: 'blob' })
    const url = URL.createObjectURL(data); const a = document.createElement('a')
    a.href = url; a.download = 'AdGrowGen_Call_Results.csv'; a.click(); URL.revokeObjectURL(url)
  }

  if (!user) return <main className="grid min-h-screen place-items-center px-4 py-10">
    <form onSubmit={authenticate} className={`${card} w-full max-w-md p-8`}>
      <div className="mb-7 flex items-center gap-3"><div className="rounded-xl bg-cyan-400 p-3 text-slate-950"><Phone size={24}/></div><div><h1 className="text-2xl font-bold tracking-tight">AdGrowGen <span className="text-cyan-400">Dialer</span></h1><p className="text-xs text-slate-400">Excel contact calling desk</p></div></div>
      <h2 className="mb-5 text-xl font-semibold">{mode === 'login' ? 'Welcome back' : 'Create your account'}</h2>
      {mode === 'register' && <label className="mb-3 block text-sm text-slate-300">Name<input className={`${field} mt-1`} value={name} onChange={e=>setName(e.target.value)} required/></label>}
      <label className="mb-3 block text-sm text-slate-300">Email<input className={`${field} mt-1`} type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label>
      <label className="mb-5 block text-sm text-slate-300">Password<input className={`${field} mt-1`} type="password" minLength={8} value={password} onChange={e=>setPassword(e.target.value)} required/></label>
      {message && <p className="mb-4 rounded-lg bg-rose-950/60 p-3 text-sm text-rose-300">{message}</p>}
      <button disabled={busy} className="w-full rounded-xl bg-cyan-400 px-4 py-3 font-semibold text-slate-950 hover:bg-cyan-300 disabled:opacity-50">{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
      <p className="mt-5 text-center text-sm text-slate-400">{mode === 'login' ? "Don't have an account?" : 'Already registered?'} <button type="button" className="font-semibold text-cyan-400" onClick={()=>{setMode(mode==='login'?'register':'login');setMessage('')}}>{mode==='login'?'Register':'Sign in'}</button></p>
    </form>
  </main>

  return <main className="mx-auto max-w-7xl px-4 py-6 md:px-8">
    <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3"><div className="rounded-xl bg-cyan-400 p-3 text-slate-950"><Phone size={22}/></div><div><h1 className="text-2xl font-bold">AdGrowGen <span className="text-cyan-400">Dialer</span></h1><p className="text-sm text-slate-400">Contact management & calling workspace</p></div></div>
      <div className="flex items-center gap-3"><span className="text-sm text-slate-300">{user.name}</span><button onClick={logout} className="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm hover:bg-slate-800"><LogOut size={16}/> Sign out</button></div>
    </header>
    {message && <div className="mb-5 flex items-center justify-between rounded-xl border border-cyan-900 bg-cyan-950/50 px-4 py-3 text-sm text-cyan-200">{message}<button onClick={()=>setMessage('')} className="ml-3">×</button></div>}
    <section className={`${card} mb-6 flex flex-wrap items-center justify-between gap-4 p-5`}>
      <div><h2 className="font-semibold">Import contacts</h2><p className="mt-1 text-sm text-slate-400">Upload Excel or CSV with Name and Phone / Mobile / Number columns</p></div>
      <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-cyan-400 px-4 py-3 text-sm font-bold text-slate-950 hover:bg-cyan-300"><Upload size={18}/> Choose file<input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={e=>importFile(e.target.files?.[0])}/></label>
    </section>
    <section className="mb-6 grid gap-4 sm:grid-cols-3">
      {[{label:'Total contacts',value:contacts.length,icon:Users},{label:'Completed calls',value:done,icon:CheckCircle2},{label:'Remaining',value:contacts.length-done,icon:Clock3}].map(item=><div key={item.label} className={`${card} p-5`}><div className="flex items-center justify-between text-sm text-slate-400">{item.label}<item.icon size={18} className="text-cyan-400"/></div><p className="mt-2 text-3xl font-bold">{item.value}</p></div>)}
    </section>
    <section className="grid gap-6 lg:grid-cols-[1.05fr_.95fr]">
      <div className={`${card} p-6`}>
        <div className="mb-5 flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-widest text-cyan-400">Calling desk</p><h2 className="mt-1 text-xl font-semibold">Current contact</h2></div><span className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs text-slate-300">{contacts.length ? `${current+1} / ${contacts.length}` : 'No contacts'}</span></div>
        {active ? <>
          <div className="rounded-2xl border border-slate-800 bg-slate-950 p-6"><p className="text-sm text-slate-400">Now calling</p><h3 className="mt-2 break-words text-2xl font-bold">{active.name}</h3><p className="mt-1 text-lg font-semibold text-cyan-300">{active.phone}</p><a href={`tel:${active.phone.replace(/[^\d+]/g,'')}`} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 py-3 font-bold text-emerald-950 hover:bg-emerald-300"><Phone size={19}/> Call using device</a><p className="mt-3 text-center text-xs text-slate-500">Opens the device dialer. Confirm the call on your phone.</p></div>
          <div className="mt-5 space-y-3"><label className="block text-sm text-slate-300">Call result<select id="call-result" defaultValue={active.result} key={`${active.id}-result`} className={`${field} mt-1`}>{results.map(r=><option key={r} value={r}>{r || 'Choose result'}</option>)}</select></label><label className="block text-sm text-slate-300">Notes<textarea id="call-notes" key={`${active.id}-notes`} defaultValue={active.notes} rows={3} className={`${field} mt-1`} placeholder="Add follow-up notes…"/></label><button onClick={saveContact} className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-400 px-4 py-3 font-bold text-slate-950 hover:bg-cyan-300"><Save size={18}/> Save result & next</button></div>
          <div className="mt-4 flex gap-3"><button disabled={current===0} onClick={()=>setCurrent(v=>Math.max(0,v-1))} className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 px-4 py-2.5 text-sm disabled:opacity-30"><ChevronLeft size={17}/> Previous</button><button disabled={current>=contacts.length-1} onClick={()=>setCurrent(v=>Math.min(contacts.length-1,v+1))} className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 px-4 py-2.5 text-sm disabled:opacity-30">Next <ChevronRight size={17}/></button></div>
        </> : <div className="grid min-h-64 place-items-center text-center text-slate-500"><div><FileSpreadsheet size={38} className="mx-auto mb-3"/><p>Upload a contact sheet to start calling.</p></div></div>}
      </div>
      <div className={`${card} p-6`}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-semibold">Contact list</h2><p className="text-sm text-slate-400">Select a row to open that contact</p></div><button onClick={exportCsv} className="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm hover:bg-slate-800"><Download size={16}/> Export CSV</button></div>
        <div className="relative mb-4"><Search size={17} className="absolute left-3 top-3 text-slate-500"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search name or phone…" className={`${field} pl-10`}/></div>
        <div className="max-h-[620px] overflow-auto"><table className="w-full text-left text-sm"><thead className="sticky top-0 bg-slate-900 text-xs uppercase text-slate-500"><tr><th className="px-2 py-3">Contact</th><th className="px-2 py-3">Status</th><th className="px-2 py-3"></th></tr></thead><tbody>{filtered.map(({c,i})=><tr key={c.id} className={`border-t border-slate-800 ${i===current?'bg-cyan-950/40':''}`}><td><button onClick={()=>setCurrent(i)} className="w-full px-2 py-3 text-left"><span className="block font-medium text-slate-100">{c.name}</span><span className="mt-1 block text-xs text-slate-400">{c.phone}</span></button></td><td className="px-2 py-3"><span className={`rounded-full px-2 py-1 text-[11px] ${c.result?'bg-emerald-950 text-emerald-300':'bg-slate-800 text-slate-400'}`}>{c.result || 'Pending'}</span></td><td className="px-2 py-3"><button onClick={()=>removeContact(c.id)} title="Delete contact" className="text-slate-600 hover:text-rose-400"><Trash2 size={15}/></button></td></tr>)}</tbody></table>{filtered.length===0 && <p className="py-10 text-center text-sm text-slate-500">No matching contacts.</p>}</div>
      </div>
    </section>
    <footer className="py-8 text-center text-xs text-slate-600">AdGrowGen Auto Dialer · React + FastAPI + MongoDB Atlas</footer>
  </main>
}
export default App
