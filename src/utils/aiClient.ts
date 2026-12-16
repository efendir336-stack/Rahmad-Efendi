import { getAuthToken, notifyUnauthorized } from './authClient';

export async function postAiJson<T>(
  url: string,
  payload: unknown,
  timeoutMs = 55000
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const token = getAuthToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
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
      if (res.status === 401) {
        notifyUnauthorized();
      }
      const serverMsg =
        parsed && typeof parsed.error === 'string' && parsed.error.trim()
          ? parsed.error.trim()
          : '';
      if (serverMsg) {
        throw new Error(serverMsg);
      }
      if (res.status === 502 || res.status === 504 || res.status === 408) {
        throw new Error(
          'Server AI membutuhkan waktu terlalu lama atau sedang sibuk. Silakan coba lagi beberapa saat lagi.'
        );
      }
      if (res.status === 404) {
        throw new Error(
          'Layanan AI server (/api/ai) tidak ditemukan. Pastikan aplikasi berjalan dengan backend server aktif.'
        );
      }
      throw new Error(`Layanan AI gagal merespons (kode ${res.status}). Silakan coba lagi.`);
    }

    if (!parsed) {
      throw new Error(
        'Respons dari server bukan format JSON yang valid (kemungkinan koneksi terputus atau batas waktu server habis). Silakan coba ulangi.'
      );
    }

    return parsed as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(
        'Permintaan ke Gemini AI melebihi batas waktu. Coba kurangi jumlah siswa per proses atau ulangi kembali.'
      );
    }
    throw err instanceof Error
      ? err
      : new Error('Terjadi kesalahan jaringan saat menghubungi Gemini AI.');
  } finally {
    window.clearTimeout(timer);
  }
}
