'use client';

import { DragEvent, useRef, useState } from 'react';
import {
  ACCEPTED_FILE_TYPES,
  MAX_FILE_BYTES,
  formatFileSize,
} from '@/lib/postulaciones-fields';
import type { ApplicationFileMeta } from '@/types/postulaciones';

interface FileFieldProps {
  label: string;
  /** Archivos ya subidos para este campo. */
  files: ApplicationFileMeta[];
  /** false cuando el campo está bloqueado (postulación en revisión o resuelta). */
  editable: boolean;
  multiple?: boolean;
  required?: boolean;
  /** El Tribunal pidió corregir este documento. */
  toFix?: boolean;
  uploading?: boolean;
  error?: string | null;
  onUpload: (file: File) => void;
  onRemove: (fileId: string) => void;
  onView: (file: ApplicationFileMeta) => void;
}

const FileIcon = ({ mime }: { mime: string }) =>
  mime === 'application/pdf' ? (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
      <path d="M14 2v6h6" />
    </svg>
  ) : (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-5-5L5 21" />
    </svg>
  );

export default function FileField({
  label,
  files,
  editable,
  multiple = false,
  required = true,
  toFix = false,
  uploading = false,
  error,
  onUpload,
  onRemove,
  onView,
}: FileFieldProps) {
  const [dragover, setDragover] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const canAddMore = editable && (multiple || files.length === 0);

  // Se valida el tamaño antes de subir para no gastar una petición que el
  // servidor va a rechazar igual.
  const handleFile = (file: File | undefined) => {
    if (!file) return;

    if (file.size > MAX_FILE_BYTES) {
      setLocalError(`"${file.name}" pesa ${formatFileSize(file.size)}; el máximo es 4 MB`);
      return;
    }
    setLocalError(null);
    onUpload(file);
  };

  const handleDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragover(false);
    if (!canAddMore || uploading) return;
    handleFile(event.dataTransfer.files[0]);
  };

  const shownError = error || localError;

  return (
    <div
      className={`documento ${dragover ? 'dragover' : ''}`}
      onDragOver={(event) => {
        event.preventDefault();
        if (canAddMore) setDragover(true);
      }}
      onDragLeave={() => setDragover(false)}
      onDrop={handleDrop}
    >
      <div className="documento-linea">
        <span className="documento-nombre">
          {label}
          {!required && <span className="hoja-nota"> (opcional)</span>}
          {toFix && <span className="por-corregir">Por corregir</span>}
        </span>
        {canAddMore && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? 'Subiendo…' : files.length > 0 ? 'Añadir otro archivo' : 'Subir archivo'}
            <span className="sr-only">: {label}</span>
          </button>
        )}
        {!editable && files.length === 0 && <span className="hoja-nota">Sin archivo adjunto</span>}
      </div>

      {files.map((file) => (
        <div key={file.id} className="documento-linea">
          <span className="documento-archivo">
            <FileIcon mime={file.mime_type} />
            <span className="documento-archivo-nombre" title={file.file_name}>{file.file_name}</span>
            <span className="documento-archivo-peso">{formatFileSize(file.size_bytes)}</span>
          </span>
          <span className="documento-acciones hoja-nota">
            <button type="button" className="enlace" onClick={() => onView(file)}>
              Ver<span className="sr-only">: {file.file_name}</span>
            </button>
            {editable && (
              <button
                type="button"
                className="enlace"
                onClick={() => onRemove(file.id)}
                disabled={uploading}
              >
                Eliminar<span className="sr-only">: {file.file_name}</span>
              </button>
            )}
          </span>
        </div>
      ))}

      {canAddMore && (
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_FILE_TYPES}
          style={{ display: 'none' }}
          onChange={(event) => {
            handleFile(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
      )}

      {shownError && <div className="postulacion-field-error" role="alert">{shownError}</div>}
    </div>
  );
}
