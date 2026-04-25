'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { UrlEntry, UrlPayload, CATS, CAT_LABELS } from '@/lib/types';

const DEFAULT_FORM: UrlPayload = {
  name: '', url: '', category: 'general', tag: '', description: '', pinned: false,
};

interface Toast { id: number; msg: string; type: string; }

export default function UrlManager() {
  const [urls,    setUrls]    = useState<UrlEntry[]>([]);
  const [search,  setSearch]  = useState('');
  const [filter,  setFilter]  = useState('all');
  const [sort,    setSort]    = useState('newest');
  const [modal,   setModal]   = useState<'add' | 'edit' | null>(null);
  const [editId,  setEditId]  = useState<string | null>(null);
  const [form,    setForm]    = useState<UrlPayload>(DEFAULT_FORM);
  const [loading, setLoading] = useState(true);
  const [saving,  setSaving]  = useState(false);
  const [toasts,  setToasts]  = useState<Toast[]>([]);
  const nameRef = useRef<HTMLInputElement>(null);

  // ── Data ──────────────────────────────────────────────────────────────────
  const showToast = useCallback((msg: string, type = 'success') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, msg, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3200);
  }, []);

  const fetchUrls = useCallback(async () => {
    try {
      const res = await fetch('/api/urls');
      setUrls(await res.json());
    } catch {
      showToast('Failed to load URLs', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => { fetchUrls(); }, [fetchUrls]);

  // ── Keyboard shortcuts ────────────────────────────────────────────────────
  const openAdd = useCallback(() => {
    setForm(DEFAULT_FORM);
    setEditId(null);
    setModal('add');
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const inField = ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName);
      if (e.key === 'Escape') setModal(null);
      if (!inField && e.key === 'n') { e.preventDefault(); openAdd(); }
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        document.getElementById('search')?.focus();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [openAdd]);

  useEffect(() => {
    if (modal) setTimeout(() => nameRef.current?.focus(), 80);
  }, [modal]);

  // ── Derived state ─────────────────────────────────────────────────────────
  const filtered = urls
    .filter(u => {
      if (filter === 'pinned') return !!u.pinned;
      if (filter !== 'all')   return u.category === filter;
      return true;
    })
    .filter(u => {
      if (!search) return true;
      const q = search.toLowerCase();
      return [u.name, u.url, u.description, u.tag, u.category].some(v => v?.toLowerCase().includes(q));
    })
    .sort((a, b) => {
      if (sort === 'newest') return b.created_at - a.created_at;
      if (sort === 'oldest') return a.created_at - b.created_at;
      if (sort === 'name')   return a.name.localeCompare(b.name);
      if (sort === 'pinned') return (b.pinned || 0) - (a.pinned || 0);
      return 0;
    });

  const counts: Record<string, number> = {
    all: urls.length,
    pinned: urls.filter(u => u.pinned).length,
  };
  CATS.forEach(c => { counts[c] = urls.filter(u => u.category === c).length; });

  // ── CRUD ──────────────────────────────────────────────────────────────────
  function openEdit(u: UrlEntry) {
    setForm({ name: u.name, url: u.url, category: u.category, tag: u.tag || '', description: u.description || '', pinned: !!u.pinned });
    setEditId(u.id);
    setModal('edit');
  }

  async function saveEntry() {
    if (!form.name.trim()) { showToast('Name is required', 'error'); return; }
    if (!form.url.trim())  { showToast('URL is required', 'error'); return; }
    try { new URL(form.url); } catch { showToast('Invalid URL — include https://', 'error'); return; }

    setSaving(true);
    try {
      const method   = modal === 'edit' ? 'PUT' : 'POST';
      const endpoint = modal === 'edit' ? `/api/urls/${editId}` : '/api/urls';
      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (res.status === 409) { showToast('URL already exists', 'error'); return; }
      if (!res.ok) throw new Error();
      showToast(modal === 'edit' ? 'Updated' : 'Added');
      setModal(null);
      fetchUrls();
    } catch {
      showToast('Something went wrong', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function deleteUrl(id: string) {
    if (!confirm('Delete this URL?')) return;
    await fetch(`/api/urls/${id}`, { method: 'DELETE' });
    showToast('Deleted');
    fetchUrls();
  }

  async function togglePin(u: UrlEntry) {
    await fetch(`/api/urls/${u.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: u.name, url: u.url, category: u.category, tag: u.tag, description: u.description, pinned: !u.pinned }),
    });
    fetchUrls();
  }

  function copyUrl(url: string) {
    navigator.clipboard.writeText(url)
      .then(() => showToast('Copied!'))
      .catch(() => showToast('Copy failed', 'error'));
  }

  const up   = (f: Partial<UrlPayload>) => setForm(prev => ({ ...prev, ...f }));
  const fmt  = (ts: number) => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const fav  = (url: string) => { try { return `https://www.google.com/s2/favicons?domain=${new URL(url).origin}&sz=32`; } catch { return ''; } };

  const pageTitle = filter === 'all' ? 'All URLs' : filter === 'pinned' ? 'Pinned' : (CAT_LABELS[filter] ?? filter);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="app">

      {/* Sidebar */}
      <aside className="sidebar">
        <div className="logo">
          <LinkIcon /> URL Manager
        </div>
        <nav className="nav">
          <div className="nav-section-label">Library</div>
          <NavItem icon={<GridIcon />} label="All URLs" count={counts.all}    active={filter === 'all'}    onClick={() => setFilter('all')} />
          <NavItem icon={<PinIcon />}  label="Pinned"   count={counts.pinned} active={filter === 'pinned'} onClick={() => setFilter('pinned')} />

          <div className="nav-section-label" style={{ marginTop: 16 }}>Categories</div>
          {CATS.map(c => (
            <NavItem key={c} dot={c} label={CAT_LABELS[c]} count={counts[c]} active={filter === c} onClick={() => setFilter(c)} />
          ))}
        </nav>
      </aside>

      {/* Main */}
      <div className="main">

        {/* Topbar */}
        <div className="topbar">
          <span className="topbar-title">{pageTitle}</span>
          <div className="search-wrap">
            <SearchIcon />
            <input
              id="search"
              type="text"
              className="search-input"
              placeholder="Search… (Ctrl+K)"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <button className="btn btn-primary" onClick={openAdd}>
            <PlusIcon /> Add URL
          </button>
        </div>

        {/* Toolbar */}
        <div className="toolbar">
          <select className="select-sm" value={sort} onChange={e => setSort(e.target.value)}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="name">Name A–Z</option>
            <option value="pinned">Pinned first</option>
          </select>
          <span className="count-label">{filtered.length} URL{filtered.length !== 1 ? 's' : ''}</span>
        </div>

        {/* Table */}
        <div className="content">
          {loading ? (
            <div className="empty"><p>Loading…</p></div>
          ) : filtered.length === 0 ? (
            <div className="empty">
              <LinkIcon size={40} />
              <h3>{urls.length ? 'No results' : 'No URLs yet'}</h3>
              <p>{urls.length ? 'Try a different search or filter.' : 'Press N or click "Add URL" to start.'}</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>URL</th>
                    <th>Category</th>
                    <th>Tag</th>
                    <th>Added</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(u => (
                    <tr key={u.id} className="url-row">
                      <td>
                        <div className="cell-name">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={fav(u.url)} width={16} height={16} alt="" onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                          {u.pinned ? <span className="pin-star">★</span> : null}
                          <span className="name-text" title={u.name}>{u.name}</span>
                        </div>
                      </td>
                      <td><span className="url-text" title={u.url}>{u.url}</span></td>
                      <td><span className={`badge cat-${u.category}`}>{CAT_LABELS[u.category] ?? u.category}</span></td>
                      <td>{u.tag ? <span className="tag">#{u.tag}</span> : <span className="muted-dash">—</span>}</td>
                      <td className="date-cell">{fmt(u.created_at)}</td>
                      <td>
                        <div className="actions">
                          <button className={`icon-btn${u.pinned ? ' pinned' : ''}`} onClick={() => togglePin(u)} title={u.pinned ? 'Unpin' : 'Pin'}><PinIcon /></button>
                          <button className="icon-btn" onClick={() => copyUrl(u.url)} title="Copy URL"><CopyIcon /></button>
                          <a href={u.url} target="_blank" rel="noopener noreferrer" className="icon-btn" title="Open"><OpenIcon /></a>
                          <button className="icon-btn" onClick={() => openEdit(u)} title="Edit"><EditIcon /></button>
                          <button className="icon-btn danger" onClick={() => deleteUrl(u.id)} title="Delete"><TrashIcon /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Modal */}
      {modal && (
        <div className="overlay" onClick={e => { if (e.target === e.currentTarget) setModal(null); }}>
          <div className="modal">
            <div className="modal-header">
              <span className="modal-title">{modal === 'add' ? 'Add URL' : 'Edit URL'}</span>
              <button className="icon-btn" onClick={() => setModal(null)}><CloseIcon /></button>
            </div>
            <div className="form">
              <div className="form-group">
                <label>Name *</label>
                <input ref={nameRef} type="text" value={form.name} onChange={e => up({ name: e.target.value })} placeholder="e.g. GitHub" onKeyDown={e => e.key === 'Enter' && saveEntry()} />
              </div>
              <div className="form-group">
                <label>URL *</label>
                <input type="url" value={form.url} onChange={e => up({ url: e.target.value })} placeholder="https://…" onKeyDown={e => e.key === 'Enter' && saveEntry()} />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Category</label>
                  <select value={form.category} onChange={e => up({ category: e.target.value })}>
                    {CATS.map(c => <option key={c} value={c}>{CAT_LABELS[c]}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Tag</label>
                  <input type="text" value={form.tag} onChange={e => up({ tag: e.target.value })} placeholder="e.g. dev, api" />
                </div>
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea value={form.description} onChange={e => up({ description: e.target.value })} placeholder="What is this URL for?" />
              </div>
              <label className="pin-label">
                <input type="checkbox" checked={form.pinned} onChange={e => up({ pinned: e.target.checked })} />
                Pin this URL
              </label>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={saveEntry} disabled={saving}>
                {saving ? 'Saving…' : modal === 'edit' ? 'Update' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toasts */}
      <div className="toast-container">
        {toasts.map(t => (
          <div key={t.id} className={`toast toast-${t.type}`}>{t.msg}</div>
        ))}
      </div>
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────
function NavItem({ icon, dot, label, count, active, onClick }: {
  icon?: React.ReactNode; dot?: string;
  label: string; count: number; active: boolean; onClick: () => void;
}) {
  return (
    <button className={`nav-item${active ? ' active' : ''}`} onClick={onClick}>
      {dot ? <span className={`cat-dot dot-${dot}`} /> : icon}
      {label}
      <span className="nav-count">{count}</span>
    </button>
  );
}

// ── Icons ─────────────────────────────────────────────────────────────────────
const LinkIcon = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
  </svg>
);

const GridIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
    <rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>
  </svg>
);

const PinIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="17" x2="12" y2="22"/>
    <path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/>
  </svg>
);

const SearchIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
  </svg>
);

const PlusIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
  </svg>
);

const CopyIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="9" y="9" width="13" height="13" rx="2"/>
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
  </svg>
);

const OpenIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
    <polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>
  </svg>
);

const EditIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
  </svg>
);

const TrashIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6"/>
    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
    <path d="M10 11v6"/><path d="M14 11v6"/>
  </svg>
);

const CloseIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
  </svg>
);
