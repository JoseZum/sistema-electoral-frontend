'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import Loader from '@/components/Loader';
import ApplicationStatusBadge from '@/components/postulaciones/ApplicationStatusBadge';
import Ficha from '@/components/postulaciones/Ficha';
import FileField from '@/components/postulaciones/FileField';
import FileViewer from '@/components/postulaciones/FileViewer';
import {
  deleteMyFile,
  getMyApplication,
  getMyFileUrl,
  saveMyApplication,
  submitMyApplication,
  uploadMyFile,
} from '@/lib/postulaciones-api';
import {
  FILE_FIELDS,
  POSITION_FIELD,
  PRIVACY_VERSION,
  SELECT_FIELDS,
  TEXT_FIELDS,
  formatDate,
  formatDateTime,
} from '@/lib/postulaciones-fields';
import type {
  ApplicationFieldKey,
  ApplicationFileMeta,
  FileFieldKey,
  MyApplicationDetail,
  SaveApplicationPayload,
} from '@/types/postulaciones';

type DataFieldKey = keyof SaveApplicationPayload | 'email';
type FormValues = Record<DataFieldKey, string>;

const EMPTY_VALUES: FormValues = {
  last_name_1: '',
  last_name_2: '',
  first_name: '',
  email: '',
  national_id: '',
  carnet: '',
  phone: '',
  sede: '',
  career: '',
  position_id: '',
};

/** En la ficha de solo lectura, «Número de» sobra. */
const SHORT_LABELS: Partial<Record<DataFieldKey, string>> = {
  email: 'Correo',
  national_id: 'Identificación',
  carnet: 'Carné',
  phone: 'Teléfono',
};

/**
 * Toma lo ya guardado y, para lo que aún está vacío, la sugerencia del padrón.
 * Así un borrador a medias no pierde lo escrito pero el resto llega prellenado.
 */
function buildValues(detail: MyApplicationDetail): FormValues {
  const { application, prefill } = detail;

  const pick = (key: DataFieldKey): string => {
    const saved = application ? (application[key as keyof typeof application] as string | null) : null;
    if (saved !== null && saved !== undefined && saved !== '') return saved;
    return (prefill[key as keyof typeof prefill] as string) ?? '';
  };

  return {
    last_name_1: pick('last_name_1'),
    last_name_2: pick('last_name_2'),
    first_name: pick('first_name'),
    email: prefill.email,
    national_id: pick('national_id'),
    carnet: pick('carnet'),
    phone: pick('phone'),
    sede: pick('sede'),
    career: pick('career'),
    // El puesto no tiene sugerencia del padrón: o está elegido o está vacío.
    position_id: application?.position_id ?? '',
  };
}

export default function LlenarPostulacionPage() {
  const params = useParams();
  const router = useRouter();
  const formId = String(params.id);

  const [detail, setDetail] = useState<MyApplicationDetail | null>(null);
  const [values, setValues] = useState<FormValues>(EMPTY_VALUES);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [uploadingField, setUploadingField] = useState<FileFieldKey | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<{ field: FileFieldKey; message: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [viewingFile, setViewingFile] = useState<ApplicationFileMeta | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await getMyApplication(formId);
      setDetail(data);
      setValues(buildValues(data));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar el formulario');
    } finally {
      setLoading(false);
    }
  }, [formId]);

  useEffect(() => {
    load();
  }, [load]);

  const editable = useMemo(
    () => new Set<ApplicationFieldKey>(detail?.editable_fields ?? []),
    [detail]
  );

  const filesByField = useMemo(() => {
    const map = new Map<string, ApplicationFileMeta[]>();
    for (const file of detail?.files ?? []) {
      map.set(file.field_key, [...(map.get(file.field_key) ?? []), file]);
    }
    return map;
  }, [detail]);

  function update(key: DataFieldKey, value: string) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  /** Se manda solo lo editable: el backend descarta el resto de todas formas. */
  function editablePayload(): SaveApplicationPayload {
    const payload: SaveApplicationPayload = {};
    for (const key of Object.keys(values) as DataFieldKey[]) {
      if (key !== 'email' && editable.has(key as ApplicationFieldKey)) {
        payload[key as keyof SaveApplicationPayload] = values[key] || null;
      }
    }
    return payload;
  }

  async function handleSaveDraft() {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const data = await saveMyApplication(formId, editablePayload());
      setDetail(data);
      setNotice('Borrador guardado. Puedes volver más tarde para terminar.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el borrador');
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);

    try {
      // Se guarda primero para que el servidor valide la completitud contra
      // lo que el estudiante tiene en pantalla, no contra el último borrador.
      await saveMyApplication(formId, editablePayload());
      const data = await submitMyApplication(formId, PRIVACY_VERSION);
      setDetail(data);
      setValues(buildValues(data));
      // El aviso de envío queda arriba y el botón estaba al final.
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo enviar la postulación');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpload(fieldKey: FileFieldKey, file: File) {
    setUploadingField(fieldKey);
    setFileError(null);
    try {
      await uploadMyFile(formId, fieldKey, file);
      // Sin tocar `values`: recargarlos borraría lo escrito que aún no se guarda.
      setDetail(await getMyApplication(formId));
    } catch (err) {
      setFileError({
        field: fieldKey,
        message: err instanceof Error ? err.message : 'No se pudo subir el archivo',
      });
    } finally {
      setUploadingField(null);
    }
  }

  async function handleRemoveFile(fieldKey: FileFieldKey, fileId: string) {
    setFileError(null);
    try {
      await deleteMyFile(formId, fileId);
      setDetail(await getMyApplication(formId));
    } catch (err) {
      setFileError({
        field: fieldKey,
        message: err instanceof Error ? err.message : 'No se pudo eliminar el archivo',
      });
    }
  }

  if (loading) return <Loader />;

  if (!detail) {
    return (
      <div className="voter-content">
        <div className="postulacion-banner rejected">
          {error || 'Este formulario no está disponible'}
        </div>
        <button type="button" className="btn btn-outline" onClick={() => router.push('/mis-postulaciones')}>
          Volver
        </button>
      </div>
    );
  }

  const { form, application } = detail;
  const canEdit = form.can_edit;
  const isConditioned = application?.status === 'CONDITIONED';
  const alreadyAuthorized = application?.consent_version === PRIVACY_VERSION;
  const authorized = alreadyAuthorized || accepted;
  const visibleFileFields = FILE_FIELDS.filter(
    (field) => field.key !== 'other' || form.allow_other_documents
  );

  // Solo es campo lo que se puede cambiar; el resto se muestra como texto.
  const canChange = (key: ApplicationFieldKey | 'email') =>
    canEdit && key !== 'email' && editable.has(key as ApplicationFieldKey);
  const textInputs = TEXT_FIELDS.filter((field) => canChange(field.key));
  const selectInputs = SELECT_FIELDS.filter((field) => canChange(field.key));
  const fixed = [...TEXT_FIELDS, ...SELECT_FIELDS].filter((field) => !canChange(field.key));
  const fixTag = isConditioned && <span className="por-corregir">Por corregir</span>;
  const positionName = detail.positions.find((position) => position.id === values.position_id)?.name;

  return (
    <div className="voter-content">
      <header className="voter-hero">
        <Link href="/mis-postulaciones" className="volver">← Tus postulaciones</Link>
        <div className="swiss-bar" />
        <div className="voter-hero-linea">
          <h2 className="voter-hero-title">{form.title}</h2>
          {application && <ApplicationStatusBadge status={application.status} />}
        </div>
        {form.description && <p className="voter-hero-sub">{form.description}</p>}
        {form.status === 'OPEN' && (
          <p className="voter-hero-sub">Cierra el {formatDateTime(form.end_time)}</p>
        )}
      </header>

      {/* Resolución del administrador */}
      {isConditioned && (
        <div className="postulacion-banner conditioned">
          <div className="postulacion-banner-title">Debes corregir tu postulación</div>
          {form.review_comment && <div>{form.review_comment}</div>}
          <div>
            Solo puedes cambiar lo marcado como «Por corregir». Tienes hasta el{' '}
            {formatDateTime(form.correction_deadline)}
          </div>
        </div>
      )}

      {application?.status === 'APPROVED' && (
        <div className="postulacion-banner approved">
          <div className="postulacion-banner-title">Postulación aprobada</div>
          {application.review_comment && <div>{application.review_comment}</div>}
        </div>
      )}

      {application?.status === 'REJECTED' && (
        <div className="postulacion-banner rejected">
          <div className="postulacion-banner-title">Postulación denegada</div>
          {application.review_comment && <div>{application.review_comment}</div>}
        </div>
      )}

      {application?.status === 'SUBMITTED' && (
        <div className="postulacion-banner info" role="status">
          <div className="postulacion-banner-title">Tu postulación fue enviada</div>
          La enviaste el {formatDateTime(application.submitted_at)} Está en revisión y aquí verás la
          resolución. Puedes ver o retirar tu autorización en{' '}
          <Link href="/mis-datos" className="enlace">Mis datos</Link>.
        </div>
      )}

      {application?.data_erased_at && (
        <div className="postulacion-banner info">
          <div className="postulacion-banner-title">
            {application.status === 'WITHDRAWN' ? 'Retiraste esta postulación' : 'Postulación archivada'}
          </div>
          Borramos sus datos y documentos el {formatDate(application.data_erased_at)}.
        </div>
      )}

      {/* Sin datos no hay nada que mostrar, y el prellenado del padrón confundiría. */}
      {!application?.data_erased_at && (
        <form onSubmit={handleSubmit} className="card hoja">
          {/* Puesto: solo aparece si el formulario define alguno */}
          {detail.positions.length > 0 && (
            <section>
              {canChange(POSITION_FIELD.key) ? (
                <>
                  <h3 className="hoja-titulo">
                    <label htmlFor={POSITION_FIELD.key}>Puesto al que te postulas</label>
                    {fixTag}
                  </h3>
                  <select
                    id={POSITION_FIELD.key}
                    className="input"
                    value={values.position_id}
                    onChange={(event) => update(POSITION_FIELD.key, event.target.value)}
                  >
                    <option value="">{POSITION_FIELD.placeholder}</option>
                    {detail.positions.map((position) => (
                      <option key={position.id} value={position.id}>{position.name}</option>
                    ))}
                  </select>
                </>
              ) : (
                <>
                  <h3 className="hoja-titulo">Puesto al que te postulas</h3>
                  <p className="hoja-texto">{positionName || '—'}</p>
                </>
              )}
            </section>
          )}

          <section>
            <h3 className="hoja-titulo">Información personal</h3>
            {textInputs.some((field) => field.numeric) && (
              <p className="hoja-nota">Escribe los números sin guiones ni espacios.</p>
            )}
            {textInputs.length + selectInputs.length > 0 && (
              <div className="postulacion-grid-2">
                {textInputs.map((field) => (
                  <div key={field.key} className="input-group">
                    <label htmlFor={field.key}>{field.label}{fixTag}</label>
                    <input
                      id={field.key}
                      className="input"
                      value={values[field.key]}
                      inputMode={field.inputMode}
                      onChange={(event) => {
                        // Los campos numéricos filtran en el propio input para
                        // que el usuario vea de inmediato que no van guiones.
                        const raw = event.target.value;
                        update(field.key, field.numeric ? raw.replace(/[^0-9]/g, '') : raw);
                      }}
                    />
                  </div>
                ))}
                {selectInputs.map((field) => {
                  const options = field.key === 'sede' ? detail.sedes : detail.careers;
                  return (
                    <div key={field.key} className="input-group">
                      <label htmlFor={field.key}>{field.label}{fixTag}</label>
                      <select
                        id={field.key}
                        className="input"
                        value={values[field.key]}
                        onChange={(event) => update(field.key, event.target.value)}
                      >
                        <option value="">{field.placeholder}</option>
                        {/* Si el padrón trae un valor que ya no está en el catálogo,
                            se añade para no perder lo que el estudiante tenía. */}
                        {!options.includes(values[field.key]) && values[field.key] && (
                          <option value={values[field.key]}>{values[field.key]}</option>
                        )}
                        {options.map((option) => (
                          <option key={option} value={option}>{option}</option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            )}
            <Ficha
              items={fixed.map((field) => [SHORT_LABELS[field.key] ?? field.label, values[field.key]])}
            />
          </section>

          <section>
            <h3 className="hoja-titulo">Documentos</h3>
            {canEdit && <p className="hoja-nota">PDF o imagen, hasta 4 MB por archivo.</p>}
            <div>
              {visibleFileFields.map((field) => (
                <FileField
                  key={field.key}
                  label={
                    field.key === 'other' && form.other_documents_label
                      ? form.other_documents_label
                      : field.label
                  }
                  files={filesByField.get(field.key) ?? []}
                  editable={canEdit && editable.has(field.key)}
                  toFix={isConditioned && editable.has(field.key)}
                  multiple={field.multiple}
                  required={!field.optional}
                  uploading={uploadingField === field.key}
                  error={fileError?.field === field.key ? fileError.message : null}
                  onUpload={(file) => handleUpload(field.key, file)}
                  onRemove={(fileId) => handleRemoveFile(field.key, fileId)}
                  onView={setViewingFile}
                />
              ))}
            </div>
          </section>

          {canEdit && (
            <section>
              <h3 className="hoja-titulo">Uso de tus datos personales</h3>
              <p className="hoja-texto">
                Usaremos tu identificación, tu teléfono y tus documentos solo para tramitar esta
                postulación.
              </p>
              <Ficha
                items={[
                  ['Quién los ve', 'Administradores del Tribunal'],
                  ['Se borran', '6 meses después del cierre'],
                  ['Se guardan en', 'Servidores de Estados Unidos'],
                  ...(alreadyAuthorized
                    ? [['Autorización', formatDate(application?.consent_at)] as [string, string]]
                    : []),
                ]}
              />
              {/* En otra pestaña para no perder lo que ya escribió. */}
              <p className="hoja-nota">
                <Link href="/privacidad" target="_blank" className="enlace">
                  Leer el aviso de privacidad completo
                </Link>
              </p>
              {!alreadyAuthorized && (
                <label className="autorizacion">
                  <input
                    type="checkbox"
                    checked={accepted}
                    onChange={(event) => setAccepted(event.target.checked)}
                  />
                  <span>
                    Autorizo al Tribunal a usar estos datos para tramitar mi postulación y a
                    guardarlos fuera de Costa Rica.
                  </span>
                </label>
              )}
            </section>
          )}

          {canEdit && (
            <div className="hoja-pie">
              {notice && <div className="postulacion-banner approved" role="status">{notice}</div>}
              {error && <div className="postulacion-banner rejected" role="alert">{error}</div>}
              <div className="hoja-acciones">
                {!authorized && (
                  <span id="falta-autorizacion" className="hoja-nota">
                    Para enviarla, marca la autorización.
                  </span>
                )}
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={handleSaveDraft}
                  disabled={saving || submitting}
                >
                  {saving ? 'Guardando…' : 'Guardar borrador'}
                </button>
                <button
                  type="submit"
                  className="btn btn-accent"
                  disabled={saving || submitting || !authorized}
                  aria-describedby={authorized ? undefined : 'falta-autorizacion'}
                >
                  {submitting ? 'Enviando…' : isConditioned ? 'Reenviar postulación' : 'Enviar postulación'}
                </button>
              </div>
            </div>
          )}
        </form>
      )}

      <FileViewer file={viewingFile} loadUrl={getMyFileUrl} onClose={() => setViewingFile(null)} />
    </div>
  );
}
