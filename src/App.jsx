import { useEffect, useMemo, useState } from 'react';
import { request } from './api.js';

const seed = [
  { id: 1, judul: 'Shrimp Chicken Pasta', kategori: 'pasta', waktu: 40, porsi: 2, deskripsi: 'Pasta creamy dengan perpaduan udang dan ayam yang gurih.', bahan: ['Pasta spaghetti', 'Udang', 'Ayam fillet', 'Susu full cream', 'Keju parut'], langkah: ['Rebus pasta sampai matang.', 'Masak udang dan ayam.', 'Buat saus susu, campurkan semua bahan.'], favorit: true },
  { id: 2, judul: 'Nasi Goreng Kampung', kategori: 'sarapan', waktu: 20, porsi: 2, deskripsi: 'Nasi goreng sederhana dengan bumbu bawang dan telur.', bahan: ['Nasi putih', 'Telur', 'Bawang putih', 'Kecap manis'], langkah: ['Tumis bawang putih.', 'Masukkan telur dan nasi.', 'Tambahkan kecap lalu aduk rata.'], favorit: false },
  { id: 3, judul: 'Pudding Cokelat', kategori: 'dessert', waktu: 45, porsi: 6, deskripsi: 'Pudding lembut rasa cokelat yang disajikan dingin.', bahan: ['Agar-agar', 'Susu', 'Cokelat bubuk', 'Gula'], langkah: ['Campur bahan dan masak sampai mendidih.', 'Tuang ke cetakan.', 'Dinginkan.'], favorit: false }
];

function ubahKeArray(value) {
  if (Array.isArray(value)) return value;

  if (typeof value === 'string') {
    return value
      .split(/\r?\n/)
      .map(item => item.trim())
      .filter(Boolean);
  }

  return [];
}

function normalisasiResep(resep) {
  return {
    ...resep,
    bahan: ubahKeArray(resep.bahan),
    langkah: ubahKeArray(resep.langkah)
  };
}

function muatResepLokal() {
  try {
    const tersimpan = JSON.parse(
      localStorage.getItem('resepku_data')
    );

    return Array.isArray(tersimpan)
      ? tersimpan.map(normalisasiResep)
      : seed;
  } catch {
    return seed;
  }
}

const categories = { sarapan: 'Sarapan', makan_siang: 'Makan siang', pasta: 'Pasta', dessert: 'Dessert', minuman: 'Minuman' };
const blank = { judul: '', kategori: 'makan_siang', waktu: 30, porsi: 2, deskripsi: '', bahan: [], langkah: [] };

function App() {
  const [token, setToken] = useState(() => localStorage.getItem('resepku_token') || '');
  const [email, setEmail] = useState('demo@resepku.local');
  const [password, setPassword] = useState('resepku123');
  const [recipes, setRecipes] = useState(muatResepLokal);
  const [ingredients, setIngredients] = useState('');
  const [preference, setPreference] = useState('');
  const [draft, setDraft] = useState(null);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [manual, setManual] = useState(false);

  useEffect(() => { localStorage.setItem('resepku_data', JSON.stringify(recipes)); }, [recipes]);
  const visible = useMemo(() => recipes.filter(r => r.judul.toLowerCase().includes(search.toLowerCase())), [recipes]);

  async function login(e) {
    e.preventDefault(); setError('');
    try {
      const data = await request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
      localStorage.setItem('resepku_token', data.token); setToken(data.token);
    } catch (err) { setError(err.message); }
  }
  function logout() { localStorage.removeItem('resepku_token'); setToken(''); setDraft(null); }
  async function generate(e) {
    e.preventDefault(); setBusy(true); setError(''); setNotice(''); setDraft(null);
    try {
      const data = await request('/ai/generate-recipe', { method: 'POST', token, body: JSON.stringify({ ingredients, preference }) });
      if (!data.requiresConfirmation || !data.draft) throw new Error('Respons AI tidak memenuhi format yang diharapkan.');
      setDraft({ ...data.draft, bahan: data.draft.bahan.join('\n'), langkah: data.draft.langkah.join('\n') });
      setNotice('Draf berhasil dibuat. Periksa dan edit sebelum menyimpan.');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  function updateDraft(field, value) { setDraft(d => ({ ...d, [field]: value })); }
  function saveDraft() {
    if (!draft || draft.judul.trim().length < 3 || !draft.bahan.trim() || !draft.langkah.trim()) {
      setError('Lengkapi judul, bahan, dan langkah sebelum menyimpan.'); return;
    }
    setRecipes(prev => [{ ...draft, id: Date.now(), waktu: Number(draft.waktu), porsi: Number(draft.porsi), bahan: draft.bahan.split('\n').map(x => x.trim()).filter(Boolean), langkah: draft.langkah.split('\n').map(x => x.trim()).filter(Boolean), favorit: false }, ...prev]);
    setDraft(null); setIngredients(''); setPreference(''); setNotice('Resep berhasil disimpan setelah konfirmasi.'); setError('');
  }
  function addManual(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const recipe = { id: Date.now(), judul: form.get('judul'), kategori: form.get('kategori'), waktu: Number(form.get('waktu')), porsi: Number(form.get('porsi')), deskripsi: form.get('deskripsi'), bahan: String(form.get('bahan')).split('\n').filter(Boolean), langkah: String(form.get('langkah')).split('\n').filter(Boolean), favorit: false };
    if (recipe.judul.trim().length < 3 || !recipe.bahan.length || !recipe.langkah.length || recipe.waktu < 1 || recipe.porsi < 1) { setError('Periksa kembali seluruh isian resep.'); return; }
    setRecipes(prev => [recipe, ...prev]); e.currentTarget.reset(); setManual(false); setNotice('Resep berhasil ditambahkan.');
  }

  if (!token) return <div className="login-wrap"><form className="login-card" onSubmit={login}><p className="eyebrow">SELAMAT DATANG DI</p><h1>Resep<span>Ku.</span></h1><p className="muted">Temukan inspirasi, racik rasa, dan simpan resep favoritmu.</p><label>Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} required /></label><label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} required /></label>{error && <p className="error">{error}</p>}<button className="primary full">Masuk ke ResepKu</button><p className="hint">Akun demo: demo@resepku.local / resepku123</p></form></div>;

  return <div className="app-shell">
    <header className="topbar"><a className="logo" href="#">Resep<span>Ku.</span></a><div className="top-actions"><span className="user-chip">👤 {email}</span><button className="ghost" onClick={logout}>Keluar</button></div></header>
    <main className="container">
      <section className="hero"><div><p className="eyebrow light">DAPUR KREATIFMU DIMULAI DI SINI</p><h1>Masak enak, <em>lebih mudah.</em></h1><p>Temukan inspirasi dan ubah bahan sederhana menjadi hidangan istimewa.</p><a className="hero-link" href="#ai">✨ Coba AI Generator ↓</a></div><div className="hero-art">🥑<span>🥕</span><b>🍅</b></div></section>
      <section id="ai" className="panel ai-panel"><div className="section-head"><div><p className="eyebrow">FITUR CERDAS</p><h2>✨ AI Generator Resep</h2><p className="muted">Ceritakan bahan yang tersedia, biarkan AI menyusun ide resep untukmu.</p></div><span className="ai-tag">POWERED BY AI</span></div>
        <form onSubmit={generate} className="generator-form"><label>Bahan yang tersedia<textarea value={ingredients} onChange={e => setIngredients(e.target.value)} placeholder="Contoh: ayam, bawang putih, wortel, kentang..." required minLength={3} maxLength={1200} /></label><label>Preferensi (opsional)<input value={preference} onChange={e => setPreference(e.target.value)} placeholder="Contoh: pedas, tanpa santan, praktis..." maxLength={300} /></label><button className="primary" disabled={busy || ingredients.trim().length < 3}>{busy ? '✦ Sedang meracik...' : '✦ Buat Draf dengan AI'}</button></form>
        {error && <div className="alert-error" role="alert">{error}</div>}{notice && <div className="alert-success" role="status">{notice}</div>}
        {draft && <div className="draft-box"><div className="draft-title"><div><span className="draft-label">DRAF AI — BELUM TERSIMPAN</span><h3>Periksa hasil resep</h3></div><span className="draft-icon">📝</span></div><div className="draft-grid">
          <label>Judul resep<input value={draft.judul} onChange={e => updateDraft('judul', e.target.value)} /></label><label>Kategori<select value={draft.kategori} onChange={e => updateDraft('kategori', e.target.value)}>{Object.entries(categories).map(([k,v]) => <option key={k} value={k}>{v}</option>)}</select></label><label>Waktu (menit)<input type="number" min="1" value={draft.waktu} onChange={e => updateDraft('waktu', Number(e.target.value))} /></label><label>Porsi<input type="number" min="1" value={draft.porsi} onChange={e => updateDraft('porsi', Number(e.target.value))} /></label><label className="wide">Deskripsi<textarea value={draft.deskripsi} onChange={e => updateDraft('deskripsi', e.target.value)} /></label><label>Bahan (satu baris per bahan)<textarea rows="7" value={draft.bahan} onChange={e => updateDraft('bahan', e.target.value)} /></label><label>Langkah (satu baris per langkah)<textarea rows="7" value={draft.langkah} onChange={e => updateDraft('langkah', e.target.value)} /></label></div><div className="human-note">🛡️ <strong>Kontrol tetap di tanganmu.</strong> AI hanya membuat draf. Data baru disimpan setelah kamu memeriksa dan menekan tombol konfirmasi.</div><div className="draft-actions"><button className="ghost" onClick={() => setDraft(null)}>Buang draf</button><button className="primary" onClick={saveDraft}>✓ Konfirmasi & Simpan Resep</button></div></div>}
      </section>
      <section className="recipe-section"><div className="section-head"><div><p className="eyebrow">KOLEKSI DAPUR</p><h2>Resep andalanmu</h2><p className="muted">Simpan dan kelola inspirasi masakan sehari-hari.</p></div><button className="outline" onClick={() => setManual(!manual)}>{manual ? 'Tutup form' : '+ Tambah manual'}</button></div>
      {manual && <form className="panel manual-form" onSubmit={addManual}><div className="draft-grid"><label>Judul<input name="judul" required minLength="3" /></label><label>Kategori<select name="kategori">{Object.entries(categories).map(([k,v]) => <option value={k} key={k}>{v}</option>)}</select></label><label>Waktu (menit)<input name="waktu" type="number" min="1" defaultValue="30" /></label><label>Porsi<input name="porsi" type="number" min="1" defaultValue="2" /></label><label className="wide">Deskripsi<textarea name="deskripsi" required /></label><label>Bahan<textarea name="bahan" required /></label><label>Langkah<textarea name="langkah" required /></label></div><button className="primary">Simpan Resep</button></form>}
      <div className="search-row"><input value={search} onChange={e => setSearch(e.target.value)} placeholder="🔎 Cari resep..." /><span>{visible.length} resep</span></div>
      <div className="recipe-grid">{visible.map((r, i) => <article className="recipe-card" key={r.id}><div className={`food-photo photo-${i%4}`}>{['🍝','🍳','🍮','🥗'][i%4]}<span>{categories[r.kategori] || 'Resep'}</span></div><div className="recipe-body"><h3>{r.judul}</h3><p className="muted">⏱ {r.waktu} menit　·　🍽 {r.porsi} porsi</p><p>{r.deskripsi}</p><details><summary>Lihat bahan & langkah</summary><strong>Bahan</strong><ul>{r.bahan.map((b,j)=><li key={j}>{b}</li>)}</ul><strong>Langkah</strong><ol>{r.langkah.map((l,j)=><li key={j}>{l}</li>)}</ol></details><div className="card-actions"><button onClick={() => setRecipes(prev => prev.map(x => x.id === r.id ? {...x, favorit: !x.favorit} : x))}>{r.favorit ? '♥ Favorit' : '♡ Favorit'}</button><button onClick={() => { if (confirm(`Hapus resep "${r.judul}"?`)) setRecipes(prev => prev.filter(x => x.id !== r.id)); }}>Hapus</button></div></div></article>)}</div>
      {visible.length === 0 && <p className="empty">Belum ada resep yang cocok dengan pencarianmu.</p>}
      </section>
      <footer>© 2026 ResepKu · Masak dengan ide, sajikan dengan cinta.</footer>
    </main>
  </div>;
}
export default App;
