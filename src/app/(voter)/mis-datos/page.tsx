'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import Loader from '@/components/Loader';
import ApplicationStatusBadge from '@/components/postulaciones/ApplicationStatusBadge';
import Ficha from '@/components/postulaciones/Ficha';
import { downloadCsv } from '@/lib/csv';
import { getMyData, requestDataCorrection, withdrawMyApplications } from '@/lib/postulaciones-api';
import { APPLICATION_STATUS_LABELS, formatDate, formatDateTime } from '@/lib/postulaciones-fields';
import type { MyData } from '@/types/postulaciones';

function studentItems({ student }: MyData): Array<[string, string | null]> {
  return [
    ['Nombre', student.full_name],
    ['Carné', student.carnet],
    ['Identificación', student.cedula],
    ['Correo', student.email],
    ['Sede', student.sede],
    ['Carrera', student.career],
  ];
}

/** Las postulaciones enviadas antes de que existiera el aviso no tienen autorización guardada. */
function authorizationLabel(app: MyData['applications'][number]) {
  if (app.consent_at) return formatDate(app.consent_at);
  return app.submitted_at ? 'No se pedía cuando la enviaste' : 'Todavía no';
}

function downloadCopy(data: MyData) {
  const rows: unknown[][] = [['Sección', 'Dato', 'Valor']];
  for (const [label, value] of studentItems(data)) rows.push(['Padrón', label, value]);
  for (const app of data.applications) {
    const section = `Postulación: ${app.form_title}`;
    rows.push(
      [section, 'Estado', APPLICATION_STATUS_LABELS[app.status]],
      [section, 'Puesto', app.position_name],
      [section, 'Nombre', [app.first_name, app.last_name_1, app.last_name_2].filter(Boolean).join(' ')],
      [section, 'Identificación', app.national_id],
      [section, 'Carné', app.carnet],
      [section, 'Teléfono', app.phone],
      [section, 'Correo', app.email],
      [section, 'Sede', app.sede],
      [section, 'Carrera', app.career],
      [section, 'Documentos', app.file_names.join(', ')],
      [section, 'Comentario del Tribunal', app.review_comment],
      [section, 'Enviada', app.submitted_at && formatDateTime(app.submitted_at)],
      [section, 'Autorización de uso', app.consent_at && formatDateTime(app.consent_at)],
      [section, 'Datos borrados', app.data_erased_at && formatDateTime(app.data_erased_at)]
    );
  }
  for (const title of data.voted_in) rows.push(['Participación', 'Votaste en', title]);
  downloadCsv('mis-datos.csv', rows);
}

/** Las correcciones llegan al equipo por el mismo canal que el botón de soporte. */
function CorrectionForm({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticket, setTicket] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSending(true);
    setError(null);
    try {
      setTicket((await requestDataCorrection(text)).key);
    } catch {
      setError('No se pudo enviar la solicitud. Inténtalo de nuevo.');
    } finally {
      setSending(false);
    }
  }

  if (ticket) {
    return (
      <div className="postulacion-banner approved" role="status">
        <div className="postulacion-banner-title">Recibimos tu solicitud {ticket}</div>
        Te respondemos en un máximo de 5 días hábiles.
      </div>
    );
  }

  return (
    <form onSubmit={submit} style={{ display: 'grid', gap: '1rem' }}>
      <div className="input-group">
        <label htmlFor="correccion">Qué dato está mal y cómo debe quedar</label>
        <textarea
          id="correccion"
          className="input"
          rows={3}
          required
          maxLength={2000}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </div>
      {error && <div className="postulacion-field-error" role="alert">{error}</div>}
      <div className="hoja-acciones">
        <button type="submit" className="btn btn-primary" disabled={sending}>
          {sending ? 'Enviando…' : 'Enviar solicitud'}
        </button>
        <button type="button" className="btn btn-outline" onClick={onClose} disabled={sending}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

export default function MisDatosPage() {
  const [data, setData] = useState<MyData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [correcting, setCorrecting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [erasing, setErasing] = useState(false);
  const [erased, setErased] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getMyData()
      .then((result) => !cancelled && setData(result))
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'No se pudieron cargar tus datos');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleErase() {
    setErasing(true);
    setError(null);
    try {
      setData(await withdrawMyApplications());
      setErased(true);
      setConfirming(false);
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron borrar los datos');
    } finally {
      setErasing(false);
    }
  }

  const applications = data?.applications ?? [];
  const canErase = applications.some((app) => !app.data_erased_at);

  return (
    <div className="voter-content">
      <header className="voter-hero">
        <div className="swiss-bar" />
        <h2 className="voter-hero-title">Tus <em>datos</em></h2>
        <p className="voter-hero-sub">
          Esto es lo que el sistema guarda sobre ti. Puedes pedir que se corrija o borrarlo, sin
          costo. Lee el <Link href="/privacidad" className="enlace">aviso de privacidad</Link>.
        </p>
      </header>

      {error && <div className="postulacion-banner rejected" role="alert">{error}</div>}
      {erased && (
        <div className="postulacion-banner approved" role="status">
          <div className="postulacion-banner-title">Borramos los datos de tus postulaciones</div>
          También retiramos tu autorización para usarlos.
        </div>
      )}

      {!data && !error && <Loader />}

      {data && (
        <div className="card hoja">
          <section>
            <h3 className="hoja-titulo">Del padrón</h3>
            <Ficha items={studentItems(data)} />
            {correcting ? (
              <CorrectionForm onClose={() => setCorrecting(false)} />
            ) : (
              <div className="hoja-acciones">
                <button type="button" className="btn btn-outline" onClick={() => setCorrecting(true)}>
                  Pedir una corrección
                </button>
                <button type="button" className="btn btn-outline" onClick={() => downloadCopy(data)}>
                  Descargar una copia
                </button>
              </div>
            )}
          </section>

          <section>
            <h3 className="hoja-titulo">De tus postulaciones</h3>
            {applications.length === 0 && (
              <p className="hoja-nota">No has enviado ni empezado ninguna postulación.</p>
            )}
            {applications.map((app) => (
              <div key={app.id} className="postulacion-datos">
                <h4>
                  {app.form_title} <ApplicationStatusBadge status={app.status} size="sm" />
                </h4>
                <Ficha
                  items={
                    app.data_erased_at
                      ? [['Se borraron', formatDate(app.data_erased_at)]]
                      : [
                          ['Identificación', app.national_id],
                          ['Teléfono', app.phone],
                          ['Documentos', app.file_names.length === 1 ? '1 archivo' : `${app.file_names.length} archivos`],
                          ['Autorización', authorizationLabel(app)],
                          ['Se borran', app.erase_on && formatDate(app.erase_on)],
                        ]
                  }
                />
              </div>
            ))}
          </section>

          <section>
            <h3 className="hoja-titulo">Tu participación</h3>
            <p className="hoja-texto">
              Conservamos si votaste o no, para evitar votos dobles y resolver reclamos. En las
              votaciones por papeleta no guardamos tu nombre junto a la opción que elegiste.
            </p>
          </section>

          {canErase && (
            <section>
              <h3 className="hoja-titulo">Borrar los datos de tus postulaciones</h3>
              {confirming ? (
                <>
                  <div className="postulacion-banner rejected" role="alert">
                    <div className="postulacion-banner-title">Esto no se puede deshacer</div>
                    Las postulaciones que ya enviaste se retiran y no podrás volver a postularte en
                    esas convocatorias.
                  </div>
                  <div className="hoja-acciones">
                    <button type="button" className="btn btn-accent" onClick={handleErase} disabled={erasing}>
                      {erasing ? 'Borrando…' : 'Borrar mis datos'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => setConfirming(false)}
                      disabled={erasing}
                    >
                      Cancelar
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="hoja-texto">
                    Retiras tu autorización y borramos lo que escribiste y los documentos que
                    subiste. Tus datos del padrón se mantienen.
                  </p>
                  <div className="hoja-acciones">
                    <button
                      type="button"
                      className="btn btn-outline btn-peligro"
                      onClick={() => setConfirming(true)}
                    >
                      Retirar la autorización y borrar
                    </button>
                  </div>
                </>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
