'use client';

import { useState } from 'react';
import { apiClient } from '@/lib/api-client';

type TicketType = 'bug' | 'mejora' | 'consulta';

export default function SupportButton() {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<TicketType>('bug');
  const [summary, setSummary] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setStatus(null);
    try {
      const r = await apiClient<{ key: string }>('/api/support/tickets', {
        method: 'POST',
        body: JSON.stringify({ type, summary, description, pageUrl: window.location.href }),
      });
      setStatus(`Ticket ${r.key} enviado. ¡Gracias!`);
      setSummary('');
      setDescription('');
    } catch {
      setStatus('No se pudo enviar el ticket. Intentá de nuevo.');
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        aria-label="Soporte"
        onClick={() => setOpen((o) => !o)}
        style={{ position: 'fixed', right: 20, bottom: 20, zIndex: 1000, display: 'flex', alignItems: 'center', gap: 8, padding: '10px 16px', borderRadius: 999, border: 'none', background: 'var(--accent)', color: '#fff', boxShadow: '0 4px 14px rgba(0,0,0,.2)', cursor: 'pointer', fontWeight: 600 }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 14v-3a9 9 0 0 1 18 0v3" />
          <path d="M21 16a2 2 0 0 1-2 2h-1v-6h1a2 2 0 0 1 2 2zM3 16a2 2 0 0 0 2 2h1v-6H5a2 2 0 0 0-2 2z" />
          <path d="M18 18v1a3 3 0 0 1-3 3h-3" />
        </svg>
        Soporte
      </button>
      {open && (
        <form
          onSubmit={submit}
          style={{ position: 'fixed', right: 20, bottom: 76, zIndex: 1000, width: 'min(360px, calc(100vw - 40px))', display: 'flex', flexDirection: 'column', gap: 10, padding: 16, borderRadius: 12, background: 'var(--surface)', boxShadow: '0 10px 30px rgba(0,0,0,.25)' }}
        >
          <strong>Reportar al equipo</strong>
          <select className="input" value={type} onChange={(e) => setType(e.target.value as TicketType)}>
            <option value="bug">Error (bug)</option>
            <option value="mejora">Mejora</option>
            <option value="consulta">Consulta</option>
          </select>
          <input className="input" required minLength={5} maxLength={200} placeholder="Resumen" value={summary} onChange={(e) => setSummary(e.target.value)} />
          <textarea className="input" required maxLength={5000} rows={5} placeholder="¿Qué pasó o qué te gustaría mejorar?" value={description} onChange={(e) => setDescription(e.target.value)} />
          <button type="submit" className="btn btn-primary" disabled={sending}>{sending ? 'Enviando…' : 'Enviar ticket'}</button>
          {status && <small role="status">{status}</small>}
        </form>
      )}
    </>
  );
}
