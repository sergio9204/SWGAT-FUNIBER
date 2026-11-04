import React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth } from './firebase.js';
import logoFuniber from './assets/logo-funiber.png';


const API = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const EMPTY = { identificador: '', categoria: '', marca: '', modelo: '', serial: '', ubicacion: '', responsable: '', estado: 'Disponible', observaciones: '' };
const STATUSES = ['Disponible', 'Asignado', 'En mantenimiento', 'De baja'];

async function apiRequest(path, token, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(options.headers || {}) },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'Ocurrió un error al comunicarse con el servidor.');
  return result;
}

export default function App() {
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [token, setToken] = useState('');
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [assets, setAssets] = useState([]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => onAuthStateChanged(auth, async (user) => {
    setFirebaseUser(user);
    if (user) {
      try { setToken(await user.getIdToken()); }
      catch { setToken(''); }
    } else setToken('');
    setAuthLoading(false);
  }), []);

  async function loadAssets(currentToken = token) {
    if (!currentToken) return;
    setLoading(true); setError('');
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (statusFilter) params.set('estado', statusFilter);
      const result = await apiRequest(`/api/assets?${params.toString()}`, currentToken);
      setAssets(result.data || []);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }

  useEffect(() => { if (token) loadAssets(token); }, [token, query, statusFilter]);

  async function handleLogin(e) {
    e.preventDefault(); setError(''); setMessage('');
    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      const idToken = await credential.user.getIdToken(true);
      await apiRequest('/api/assets', idToken);
      setToken(idToken);
      setMessage('Inicio de sesión correcto.');
    } catch (e) {
      setError(e.message.includes('403') ? e.message : friendlyAuthError(e.message));
      // Si Firebase autentica pero la API rechaza el acceso, cerrar sesión evita mantener una sesión no autorizada.
      if (auth.currentUser) await signOut(auth).catch(() => {});
    }
  }

  function friendlyAuthError(message) {
    if (message.includes('auth/invalid-credential') || message.includes('auth/wrong-password') || message.includes('auth/user-not-found')) return 'Correo o contraseña incorrectos.';
    if (message.includes('Failed to fetch')) return 'No se pudo conectar con la API. Verifica que el backend esté activo y configurado.';
    return message;
  }

  async function handleSave(e) {
    e.preventDefault(); setError(''); setMessage('');
    try {
      const payload = { ...form };
      const result = editingId
        ? await apiRequest(`/api/assets/${editingId}`, token, { method: 'PUT', body: JSON.stringify(payload) })
        : await apiRequest('/api/assets', token, { method: 'POST', body: JSON.stringify(payload) });
      setMessage(editingId ? 'Activo actualizado correctamente.' : 'Activo registrado correctamente.');
      setForm(EMPTY); setEditingId(''); setShowForm(false);
      await loadAssets(token);
    } catch (e) { setError(e.message); }
  }

  function editAsset(asset) {
    const { id, ...fields } = asset;
    setForm({ ...EMPTY, ...fields }); setEditingId(id); setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function changeStatus(asset, estado) {
    try {
      await apiRequest(`/api/assets/${asset.id}/status`, token, { method: 'PATCH', body: JSON.stringify({ estado }) });
      setMessage(`Estado actualizado: ${estado}.`); await loadAssets(token);
    } catch (e) { setError(e.message); }
  }

  async function deleteAsset(asset) {
  const confirmed = window.confirm(
    `¿Estás seguro de que deseas eliminar el activo "${asset.identificador}" (${asset.categoria})? Esta acción no se puede deshacer.`
  );

  if (!confirmed) return;

  setError('');
  setMessage('');

  try {
    await apiRequest(`/api/assets/${asset.id}`, token, {
      method: 'DELETE',
    });

    if (editingId === asset.id) {
      setEditingId('');
      setShowForm(false);
      setForm(EMPTY);
    }

    setMessage(
      `El activo ${asset.identificador} fue eliminado correctamente.`
    );

    await loadAssets(token);
  } catch (e) {
    setError(e.message);
  }
}

  async function logout() {
    await signOut(auth); setAssets([]); setMessage(''); setError('');
  }

  const counts = useMemo(() => ({
    total: assets.length,
    available: assets.filter((a) => a.estado === 'Disponible').length,
    assigned: assets.filter((a) => a.estado === 'Asignado').length,
    maintenance: assets.filter((a) => a.estado === 'En mantenimiento').length,
  }), [assets]);

  if (authLoading) return <main className="center"><div className="loader" /><p>Verificando sesión…</p></main>;

  if (!firebaseUser || !token) return (
    <main className="login-layout">
      <section className="login-card">
        <p className="eyebrow">FUNIBER-CENTRO TECNOLOGICO</p>
        <h1>Gestión De Activos Tecnológicos</h1>
        <p className="muted">Ingresa con una cuenta previamente creada y autorizada por el administrador.</p>
        <form onSubmit={handleLogin} className="stack">
          <label>Correo electrónico<input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <label>Contraseña<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
          <button className="primary" disabled={loading}>Iniciar sesión</button>
        </form>
        {error && <p className="alert error">{error}</p>}
        {message && <p className="alert success">{message}</p>}
      </section>
    </main>
  );

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand"><img src={logoFuniber} alt="Logo FUNIBER" style={{ height: '75px', marginRight: '75px' }} /><div className="brand-mark small-mark">AT</div><div><strong>Activos tecnológicos</strong><span>Inventario centralizado</span></div></div>
        <div className="user-menu"><span>{firebaseUser.email}</span><button className="secondary" onClick={logout}>Cerrar sesión</button></div>
      </header>
      <section className="page-heading">
        <div><p className="eyebrow">PANEL DE CONTROL</p><h1>Inventario de activos</h1><p className="muted">Registra, consulta y actualiza los activos de tecnología.</p></div>
        <button className="primary" onClick={() => { setForm(EMPTY); setEditingId(''); setShowForm(!showForm); setError(''); }}>＋ Nuevo activo</button>
      </section>

      {error && <div className="alert error">{error}</div>}
      {message && <div className="alert success">{message}</div>}

      <section className="stats">
        <article className="stat-card"><span>Total encontrados</span><strong>{counts.total}</strong><small>Según los filtros actuales</small></article>
        <article className="stat-card"><span>Disponibles</span><strong>{counts.available}</strong><small>Listos para asignación</small></article>
        <article className="stat-card"><span>Asignados</span><strong>{counts.assigned}</strong><small>En uso</small></article>
        <article className="stat-card"><span>En mantenimiento</span><strong>{counts.maintenance}</strong><small>Requieren revisión</small></article>
      </section>

      {showForm && <section className="panel">
        <div className="panel-heading"><div><h2>{editingId ? 'Editar activo' : 'Registrar activo'}</h2><p className="muted">Los campos con * son obligatorios.</p></div><button className="icon-button" onClick={() => { setShowForm(false); setEditingId(''); }}>✕</button></div>
        <form onSubmit={handleSave} className="asset-form">
          <label>Identificador *<input value={form.identificador} onChange={(e) => setForm({ ...form, identificador: e.target.value })} required placeholder="Ej. PC-001" /></label>
          <label>Categoría *<input value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })} required placeholder="Ej. Portátil, monitor, mouse" /></label>
          <label>Marca<input value={form.marca} onChange={(e) => setForm({ ...form, marca: e.target.value })} /></label>
          <label>Modelo<input value={form.modelo} onChange={(e) => setForm({ ...form, modelo: e.target.value })} /></label>
          <label>Número de serie<input value={form.serial} onChange={(e) => setForm({ ...form, serial: e.target.value })} /></label>
          <label>Ubicación / área<input value={form.ubicacion} onChange={(e) => setForm({ ...form, ubicacion: e.target.value })} /></label>
          <label>Responsable<input value={form.responsable} onChange={(e) => setForm({ ...form, responsable: e.target.value })} /></label>
          <label>Estado<select value={form.estado} onChange={(e) => setForm({ ...form, estado: e.target.value })}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label className="full">Observaciones<textarea rows="3" value={form.observaciones} onChange={(e) => setForm({ ...form, observaciones: e.target.value })} placeholder="Detalles relevantes del activo…" /></label>
          <div className="form-actions full"><button type="button" className="secondary" onClick={() => { setShowForm(false); setEditingId(''); setForm(EMPTY); }}>Cancelar</button><button className="primary" type="submit">{editingId ? 'Guardar cambios' : 'Registrar activo'}</button></div>
        </form>
      </section>}

      <section className="panel">
        <div className="panel-heading"><div><h2>Activos registrados</h2><p className="muted">Consulta por identificador, marca, modelo, serie, responsable o ubicación.</p></div><button className="secondary" onClick={() => loadAssets()}>{loading ? 'Actualizando…' : '↻ Actualizar'}</button></div>
        <div className="filters">
          <label className="search">Buscar<input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Escribe para filtrar…" /></label>
          <label>Estado<select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="">Todos los estados</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
        </div>
        <div className="table-wrap">
          <table><thead><tr><th>Identificador</th><th>Activo</th><th>Marca / modelo</th><th>Serie</th><th>Responsable / ubicación</th><th>Estado</th><th>Acciones</th></tr></thead>
            <tbody>{assets.map((a) => <tr key={a.id}>
              <td><strong>{a.identificador || '—'}</strong></td><td><span className="category">{a.categoria || 'Sin categoría'}</span></td><td>{[a.marca, a.modelo].filter(Boolean).join(' / ') || '—'}</td><td>{a.serial || '—'}</td><td>{a.responsable || '—'}<small className="cell-sub">{a.ubicacion || ''}</small></td>
              <td><span className={`status ${a.estado === 'Disponible' ? 'available' : a.estado === 'Asignado' ? 'assigned' : a.estado === 'De baja' ? 'retired' : 'maintenance'}`}>{a.estado || 'Sin estado'}</span></td>
              <td><div className="actions"><button className="text-button" onClick={() => editAsset(a)}>Editar</button><button type="button" className="text-button" onClick={() => deleteAsset(a)} style={{ color: '#dc2626' }}>Eliminar</button><select aria-label={`Cambiar estado de ${a.identificador}`} value={a.estado || 'Disponible'} onChange={(e) => changeStatus(a, e.target.value)}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></div></td>
            </tr>)}
            {!assets.length && <tr><td colSpan="7" className="empty">{loading ? 'Cargando inventario…' : 'No hay activos para mostrar. Registra el primero o ajusta los filtros.'}</td></tr>}
            </tbody></table>
        </div>
      </section>
    </main>
  );
}
