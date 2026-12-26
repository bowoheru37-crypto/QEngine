/**
 * Minimal client-side Google Drive v3 helper scoped to `drive.file`.
 * Only reads/writes/deletes backup files created by QEngine.
 * Access tokens are passed in memory per call and never persisted to web storage.
 */

export type QEngineDriveBackupKind = 'project' | 'html' | 'dna';

export interface QEngineDriveBackupFile {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  modifiedTime: string;
  kind: QEngineDriveBackupKind;
}

export class DriveAuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = 'DriveAuthError';
    this.status = status;
  }
}

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';
const MAX_DRIVE_BACKUP_BYTES = 10 * 1024 * 1024;

export function sanitizeDriveFilename(rawTitle: string, ext: string): string {
  const base = rawTitle
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'qengine-game';
  const cleanExt = ext.startsWith('.') ? ext : `.${ext}`;
  return `${base}${cleanExt}`;
}

async function handleDriveResponseError(res: Response, fallbackMessage: string): Promise<never> {
  if (res.status === 401 || res.status === 403) {
    throw new DriveAuthError(
      'Izin Google Drive kedaluwarsa atau belum diberikan. Hubungkan ulang akun Google Anda.',
      res.status
    );
  }
  let detail = '';
  try {
    const body = (await res.json()) as { error?: { message?: string } };
    if (body?.error?.message) detail = ` (${body.error.message})`;
  } catch {
    // Keep generic fallback message if error body is non-JSON.
  }
  throw new Error(`${fallbackMessage}${detail}`);
}

export async function listQEngineDriveBackups(
  accessToken: string
): Promise<QEngineDriveBackupFile[]> {
  const query = encodeURIComponent(
    "trashed = false and appProperties has { key='qengineBackup' and value='true' }"
  );
  const fields = encodeURIComponent(
    'files(id,name,mimeType,size,modifiedTime,appProperties)'
  );
  const url = `${DRIVE_API_BASE}/files?q=${query}&orderBy=modifiedTime%20desc&pageSize=30&fields=${fields}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    await handleDriveResponseError(res, 'Gagal membaca daftar backup Google Drive.');
  }
  const data = (await res.json()) as {
    files?: Array<{
      id?: string;
      name?: string;
      mimeType?: string;
      size?: string;
      modifiedTime?: string;
      appProperties?: Record<string, string>;
    }>;
  };
  return (data.files ?? [])
    .filter((file): file is Required<Pick<typeof file, 'id' | 'name'>> & typeof file => Boolean(file.id && file.name))
    .map((file) => {
      const rawKind = file.appProperties?.qengineKind;
      const kind: QEngineDriveBackupKind =
        rawKind === 'html' || rawKind === 'dna' ? rawKind : 'project';
      return {
        id: file.id,
        name: file.name,
        mimeType: file.mimeType || 'application/octet-stream',
        sizeBytes: Number(file.size || 0) || 0,
        modifiedTime: file.modifiedTime || '',
        kind,
      };
    });
}

export async function uploadQEngineDriveBackup(
  accessToken: string,
  options: {
    name: string;
    mimeType: string;
    content: string;
    kind: QEngineDriveBackupKind;
    existingFileId?: string;
  }
): Promise<QEngineDriveBackupFile> {
  const bytes = new TextEncoder().encode(options.content).byteLength;
  if (bytes === 0) {
    throw new Error('Konten backup kosong.');
  }
  if (bytes > MAX_DRIVE_BACKUP_BYTES) {
    throw new Error(
      `Ukuran backup (${Math.round(bytes / 1024)} KB) melebihi batas aman 10 MB.`
    );
  }

  const metadata: Record<string, unknown> = {
    name: options.name,
    mimeType: options.mimeType,
    appProperties: {
      qengineBackup: 'true',
      qengineKind: options.kind,
    },
  };

  const boundary = `qengine_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  const body = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    `Content-Type: ${options.mimeType}; charset=UTF-8`,
    '',
    options.content,
    `--${boundary}--`,
  ].join('\r\n');

  const isUpdate = Boolean(options.existingFileId);
  const endpoint = isUpdate
    ? `${DRIVE_UPLOAD_BASE}/files/${encodeURIComponent(options.existingFileId!)}?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,appProperties`
    : `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,appProperties`;

  const res = await fetch(endpoint, {
    method: isUpdate ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });
  if (!res.ok) {
    await handleDriveResponseError(
      res,
      isUpdate ? 'Gagal memperbarui backup di Google Drive.' : 'Gagal menyimpan backup ke Google Drive.'
    );
  }
  const file = (await res.json()) as {
    id?: string;
    name?: string;
    mimeType?: string;
    size?: string;
    modifiedTime?: string;
    appProperties?: Record<string, string>;
  };
  if (!file.id || !file.name) {
    throw new Error('Respons Google Drive tidak menyertakan ID file yang valid.');
  }
  return {
    id: file.id,
    name: file.name,
    mimeType: file.mimeType || options.mimeType,
    sizeBytes: Number(file.size || bytes) || bytes,
    modifiedTime: file.modifiedTime || new Date().toISOString(),
    kind: options.kind,
  };
}

export async function downloadQEngineDriveBackupText(
  accessToken: string,
  fileId: string
): Promise<string> {
  const url = `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    await handleDriveResponseError(res, 'Gagal mengunduh file backup dari Google Drive.');
  }
  return await res.text();
}

export async function deleteQEngineDriveBackup(
  accessToken: string,
  fileId: string
): Promise<void> {
  const url = `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`;
  const res = await fetch(url, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok && res.status !== 204) {
    await handleDriveResponseError(res, 'Gagal menghapus file backup dari Google Drive.');
  }
}
