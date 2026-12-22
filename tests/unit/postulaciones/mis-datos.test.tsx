import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MisDatosPage from '@/app/(voter)/mis-datos/page';
import LlenarPostulacionPage from '@/app/(voter)/mis-postulaciones/[id]/page';
import { PRIVACY_VERSION } from '@/lib/postulaciones-fields';
import type { MyApplicationDetail, MyData } from '@/types/postulaciones';

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'form-1' }),
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('@/lib/csv', () => ({ downloadCsv: vi.fn() }));
vi.mock('@/lib/postulaciones-api', () => ({
  getMyData: vi.fn(),
  withdrawMyApplications: vi.fn(),
  requestDataCorrection: vi.fn(),
  getMyApplication: vi.fn(),
  saveMyApplication: vi.fn(),
  submitMyApplication: vi.fn(),
  uploadMyFile: vi.fn(),
  deleteMyFile: vi.fn(),
  getMyFileUrl: vi.fn(),
}));

import * as api from '@/lib/postulaciones-api';
import { downloadCsv } from '@/lib/csv';

const application: MyData['applications'][number] = {
  id: 'app-1', status: 'SUBMITTED', last_name_1: 'Solís', last_name_2: 'Vega', first_name: 'Mariana',
  email: 'mariana@estudiantec.cr', national_id: '100000000', carnet: '2020000000', phone: '80000000',
  sede: 'Cartago', career: 'Computación', review_comment: null, submitted_at: '2026-12-14T16:32:00Z',
  consent_version: 1, consent_at: '2026-12-14T16:32:00Z', data_erased_at: null,
  form_title: 'Candidaturas 2027', position_name: null, file_names: ['cedula.pdf', 'carne.pdf'],
  erase_on: '2027-07-15T18:00:00Z',
};
const data: MyData = {
  student: {
    full_name: 'Mariana Solís Vega', carnet: '2020000000', email: 'mariana@estudiantec.cr',
    cedula: '100000000', sede: 'Cartago', career: 'Computación',
  },
  applications: [application],
  voted_in: ['Consejo Ejecutivo 2026'],
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('scrollTo', vi.fn());
  vi.mocked(api.getMyData).mockResolvedValue(data);
});

describe('Mis datos', () => {
  it('muestra lo guardado, el plazo de borrado y la autorización', async () => {
    render(<MisDatosPage />);
    expect(await screen.findByText('Mariana Solís Vega')).toBeInTheDocument();
    expect(screen.getByText('80000000')).toBeInTheDocument();
    expect(screen.getByText('2 archivos')).toBeInTheDocument();
    expect(screen.getByText('15 de julio de 2027')).toBeInTheDocument();
    expect(screen.getByText('14 de diciembre de 2026')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'aviso de privacidad' })).toHaveAttribute('href', '/privacidad');
  });

  it('no borra nada hasta confirmar', async () => {
    vi.mocked(api.withdrawMyApplications).mockResolvedValue({
      ...data,
      applications: [{ ...application, status: 'WITHDRAWN', data_erased_at: '2026-12-22T18:00:00Z' }],
    });
    const user = userEvent.setup();
    render(<MisDatosPage />);

    await user.click(await screen.findByRole('button', { name: 'Retirar la autorización y borrar' }));
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(api.withdrawMyApplications).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Retirar la autorización y borrar' }));
    await user.click(screen.getByRole('button', { name: 'Borrar mis datos' }));
    expect(await screen.findByText('Borramos los datos de tus postulaciones')).toBeInTheDocument();
    expect(screen.getByText('Se borraron')).toBeInTheDocument();
    expect(screen.getByText('22 de diciembre de 2026')).toBeInTheDocument();
    expect(screen.queryByText('80000000')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retirar la autorización y borrar' })).not.toBeInTheDocument();
  });

  it('si el borrado falla lo dice y conserva los datos en pantalla', async () => {
    vi.mocked(api.withdrawMyApplications).mockRejectedValue(new Error('Sin conexión'));
    const user = userEvent.setup();
    render(<MisDatosPage />);
    await user.click(await screen.findByRole('button', { name: 'Retirar la autorización y borrar' }));
    await user.click(screen.getByRole('button', { name: 'Borrar mis datos' }));
    expect(await screen.findByText('Sin conexión')).toBeInTheDocument();
    expect(screen.queryByText('Borramos los datos de tus postulaciones')).not.toBeInTheDocument();
    expect(screen.getByText('80000000')).toBeInTheDocument();
  });

  it('manda la corrección por soporte', async () => {
    vi.mocked(api.requestDataCorrection).mockResolvedValue({ key: 'SOP-7' });
    const user = userEvent.setup();
    render(<MisDatosPage />);
    await user.click(await screen.findByRole('button', { name: 'Pedir una corrección' }));
    await user.type(screen.getByLabelText(/Qué dato está mal/), 'Mi carrera es Diseño');
    await user.click(screen.getByRole('button', { name: 'Enviar solicitud' }));
    expect(await screen.findByText(/SOP-7/)).toBeInTheDocument();
    expect(api.requestDataCorrection).toHaveBeenCalledWith('Mi carrera es Diseño');
  });

  it('descarga padrón, postulaciones y participación', async () => {
    const user = userEvent.setup();
    render(<MisDatosPage />);
    await user.click(await screen.findByRole('button', { name: 'Descargar una copia' }));
    const rows = vi.mocked(downloadCsv).mock.calls[0][1];
    expect(rows).toContainEqual(['Padrón', 'Identificación', '100000000']);
    expect(rows).toContainEqual(['Postulación: Candidaturas 2027', 'Teléfono', '80000000']);
    expect(rows).toContainEqual(['Participación', 'Votaste en', 'Consejo Ejecutivo 2026']);
  });
});

describe('autorización al postularse', () => {
  function detail(overrides: Record<string, unknown> | null): MyApplicationDetail {
    return {
      form: {
        id: 'form-1', title: 'Candidaturas 2027', description: null, status: 'OPEN', start_time: null,
        end_time: '2027-01-15T18:00:00Z', allow_other_documents: false, other_documents_label: null,
        application_status: null, submitted_at: null, correction_deadline: null, review_comment: null,
        can_edit: true,
      },
      application: overrides && { ...application, form_id: 'form-1', student_id: 's', position_id: null,
        unlocked_fields: null, correction_deadline: null, reviewed_by: null, reviewed_at: null,
        created_at: '', updated_at: '', ...overrides },
      files: [], reviews: [], editable_fields: ['phone'], positions: [], sedes: [], careers: [],
      prefill: { last_name_1: '', last_name_2: '', first_name: '', email: 'm@estudiantec.cr', national_id: '',
        carnet: '', sede: '', career: '', locked_fields: ['email'] },
    } as MyApplicationDetail;
  }

  it('no deja enviar sin marcarla y manda la versión aceptada', async () => {
    vi.mocked(api.getMyApplication).mockResolvedValue(detail(null));
    vi.mocked(api.saveMyApplication).mockResolvedValue(detail({ status: 'DRAFT', consent_version: null }));
    vi.mocked(api.submitMyApplication).mockResolvedValue(detail({ status: 'SUBMITTED' }));
    const user = userEvent.setup();
    render(<LlenarPostulacionPage />);

    const submit = await screen.findByRole('button', { name: 'Enviar postulación' });
    expect(submit).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Guardar borrador' })).toBeEnabled();

    await user.click(screen.getByRole('checkbox', { name: /Autorizo al Tribunal/ }));
    await user.click(submit);
    await waitFor(() => expect(api.submitMyApplication).toHaveBeenCalledWith('form-1', PRIVACY_VERSION));
  });

  it('no la vuelve a pedir al corregir si la versión es la misma', async () => {
    vi.mocked(api.getMyApplication).mockResolvedValue(detail({ status: 'CONDITIONED' }));
    render(<LlenarPostulacionPage />);
    expect(await screen.findByRole('button', { name: 'Reenviar postulación' })).toBeEnabled();
    expect(screen.queryByRole('checkbox', { name: /Autorizo/ })).not.toBeInTheDocument();
  });

  it('al corregir, solo es campo lo que pidió el Tribunal', async () => {
    vi.mocked(api.getMyApplication).mockResolvedValue(detail({ status: 'CONDITIONED' }));
    render(<LlenarPostulacionPage />);
    expect(await screen.findByLabelText(/Número de teléfono/)).toHaveValue('80000000');
    expect(screen.getAllByRole('textbox')).toHaveLength(1);
    expect(screen.getByText('Por corregir')).toBeInTheDocument();
    expect(screen.getByText('Solís')).toBeInTheDocument();
  });

  it('subir un archivo no borra lo escrito sin guardar', async () => {
    vi.mocked(api.getMyApplication).mockResolvedValue({
      ...detail({ status: 'DRAFT' }),
      editable_fields: ['phone', 'id_copy'],
    } as MyApplicationDetail);
    vi.mocked(api.uploadMyFile).mockResolvedValue({} as never);
    const user = userEvent.setup();
    const { container } = render(<LlenarPostulacionPage />);

    const phone = await screen.findByLabelText('Número de teléfono');
    await user.clear(phone);
    await user.type(phone, '70001111');
    await user.upload(
      container.querySelector<HTMLInputElement>('input[type=file]')!,
      new File(['%PDF'], 'cedula.pdf', { type: 'application/pdf' })
    );
    await waitFor(() => expect(api.getMyApplication).toHaveBeenCalledTimes(2));
    expect(phone).toHaveValue('70001111');
  });

  it('una postulación retirada no muestra el formulario', async () => {
    vi.mocked(api.getMyApplication).mockResolvedValue(
      detail({ status: 'WITHDRAWN', data_erased_at: '2026-12-22T18:00:00Z' })
    );
    render(<LlenarPostulacionPage />);
    expect(await screen.findByText('Retiraste esta postulación')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });
});
