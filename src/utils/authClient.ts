export interface AdminUser {
  username: string;
  role: 'admin';
  managedByEnv: boolean;
}

export interface AuthStatus {
  configured: boolean;
  needsSetup: boolean;
  managedByEnv: boolean;
}

export interface AuthSessionResponse {
  token: string;
  expiresAt: number;
  user: AdminUser;
}

// Held strictly in JS memory (never written to localStorage, sessionStorage, or cookies).
let authToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function getAuthToken(): string | null {
  return authToken;
}

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export function notifyUnauthorized(): void {
  authToken = null;
  if (unauthorizedHandler) {
    unauthorizedHandler();
  }
}

async function requestAuthJson<T>(
  url: string,
  options: {
    method: 'GET' | 'POST';
    body?: unknown;
    withAuth?: boolean;
    notifyOn401?: boolean;
    timeoutMs?: number;
  }
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), options.timeoutMs ?? 20000);

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (options.withAuth && authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }

    const res = await fetch(url, {
      method: options.method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: 'no-store',
      signal: controller.signal,
    });

    const rawText = await res.text();
    const trimmed = rawText.trim();
    let parsed: Record<string, unknown> | null = null;
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        parsed = JSON.parse(trimmed) as Record<string, unknown>;
      } catch {
        parsed = null;
      }
    }

    if (!res.ok) {
      if (res.status === 401 && options.notifyOn401) {
        notifyUnauthorized();
      }
      const serverMsg =
        parsed && typeof parsed.error === 'string' && parsed.error.trim()
          ? parsed.error.trim()
          : '';
      if (serverMsg) {
        throw new Error(serverMsg);
      }
      if (res.status === 404) {
        throw new Error(
          'Layanan backend (/api) tidak aktif di alamat ini (404). Pastikan aplikasi dijalankan dengan server Node (npm run dev / npm run start) atau di-deploy ke AI Studio (Cloud Run) / Vercel.'
        );
      }
      throw new Error(`Permintaan autentikasi gagal (kode ${res.status}). Silakan coba lagi.`);
    }

    if (!parsed) {
      throw new Error('Respons server autentikasi tidak valid. Silakan coba lagi.');
    }

    return parsed as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Koneksi ke server autentikasi melebihi batas waktu. Silakan coba lagi.');
    }
    if (err instanceof TypeError) {
      throw new Error(
        'Server autentikasi tidak dapat dijangkau. Pastikan koneksi internet dan server aktif.'
      );
    }
    throw err instanceof Error ? err : new Error('Terjadi kesalahan saat menghubungi server.');
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fetchAuthStatus(): Promise<AuthStatus> {
  return requestAuthJson<AuthStatus>('/api/auth/status', { method: 'GET' });
}

export async function setupAdminAccount(input: {
  username: string;
  password: string;
  confirmPassword?: string;
}): Promise<AuthSessionResponse> {
  const data = await requestAuthJson<AuthSessionResponse>('/api/auth/setup', {
    method: 'POST',
    body: input,
  });
  setAuthToken(data.token);
  return data;
}

export async function loginAdmin(input: {
  username: string;
  password: string;
}): Promise<AuthSessionResponse> {
  const data = await requestAuthJson<AuthSessionResponse>('/api/auth/login', {
    method: 'POST',
    body: input,
  });
  setAuthToken(data.token);
  return data;
}

export async function logoutAdmin(): Promise<void> {
  try {
    if (authToken) {
      await requestAuthJson<{ ok: boolean }>('/api/auth/logout', {
        method: 'POST',
        withAuth: true,
        timeoutMs: 8000,
      });
    }
  } catch {
    // Always clear the local in-memory token even if the server is temporarily unreachable.
  } finally {
    setAuthToken(null);
  }
}

export async function changeAdminPassword(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<AuthSessionResponse> {
  const data = await requestAuthJson<AuthSessionResponse>('/api/auth/change-password', {
    method: 'POST',
    body: input,
    withAuth: true,
    notifyOn401: true,
  });
  setAuthToken(data.token);
  return data;
}
