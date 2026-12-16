import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Database,
  Download,
  Eye,
  EyeOff,
  Image as ImageIcon,
  KeyRound,
  LogOut,
  Printer,
  RotateCcw,
  Save,
  ShieldCheck,
  Stamp,
  Upload,
} from 'lucide-react';
import {
  OrientasiKertas,
  PAPER_SPECS,
  RAPORT_COLUMN_COLOR_PRESETS,
  SekolahProfile,
  SemesterNumber,
  UkuranKertas,
  WatermarkTipe,
  getContrastTextColor,
  getPaperDimensionsMm,
  getSemesterLabel,
  normalizeHexColor,
  normalizeWatermarkTipe,
} from '../types/raport';
import { DEFAULT_SEKOLAH } from '../db/seedData';
import { SqliteImportSummary } from '../db/sqliteService';
import { AdminUser, changeAdminPassword } from '../utils/authClient';

interface PengaturanViewProps {
  sekolah: SekolahProfile;
  dbSizeBytes: number;
  dbStats: {
    siswaCount: number;
    mapelCount: number;
    nilaiCount: number;
    capaianCount: number;
  };
  adminUser: AdminUser;
  onAdminUserChange: (user: AdminUser) => void;
  onLogout: () => Promise<void>;
  onUpdateSekolah: (profile: SekolahProfile) => Promise<void>;
  onDownloadSqlite: () => Promise<void>;
  onUploadSqlite: (file: File) => Promise<SqliteImportSummary>;
  onResetDatabase: (preserveSekolah: boolean) => Promise<void>;
}

async function resizeLogoToPngDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas logo.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar logo tidak didukung.'));
      img.onload = () => {
        const maxSide = 320;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Gagal memproses gambar logo.'));
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const PengaturanView: React.FC<PengaturanViewProps> = ({
  sekolah,
  dbSizeBytes,
  dbStats,
  adminUser,
  onAdminUserChange,
  onLogout,
  onUpdateSekolah,
  onDownloadSqlite,
  onUploadSqlite,
  onResetDatabase,
}) => {
  const [form, setForm] = useState<SekolahProfile>(sekolah);
  const [saving, setSaving] = useState(false);
  const [exportingBackup, setExportingBackup] = useState(false);
  const [restoringBackup, setRestoringBackup] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingLogoKanan, setUploadingLogoKanan] = useState(false);
  const [resettingDb, setResettingDb] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [dbError, setDbError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [preserveSekolahOnReset, setPreserveSekolahOnReset] = useState(true);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const logoKananInputRef = useRef<HTMLInputElement | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setForm(sekolah);
  }, [sekolah]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const showNotice = (msg: string) => {
    setDbError(null);
    setSavedNotice(msg);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setSavedNotice(null);
      noticeTimerRef.current = null;
    }, 4500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setDbError(null);
    try {
      await onUpdateSekolah(form);
      showNotice(
        'Identitas satuan pendidikan, logo, dan pengaturan cetak tersimpan di Basis Data SQLite Lokal.'
      );
    } catch (err) {
      setDbError(
        err instanceof Error ? err.message : 'Gagal menyimpan pengaturan identitas sekolah.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAndDownloadBackup = async () => {
    setExportingBackup(true);
    setDbError(null);
    try {
      await onUpdateSekolah(form);
      await onDownloadSqlite();
      showNotice(
        `Cadangan lengkap (.sqlite) berisi Identitas ${form.namaSekolah}, logo, dan seluruh data raport berhasil diunduh.`
      );
    } catch (err) {
      setDbError(
        err instanceof Error ? err.message : 'Gagal membuat cadangan Basis Data SQLite.'
      );
    } finally {
      setExportingBackup(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setDbError('Silakan pilih berkas gambar (PNG, JPG, WebP, atau SVG) untuk logo.');
      return;
    }
    setDbError(null);
    setUploadingLogo(true);
    try {
      const dataUrl = await resizeLogoToPngDataUrl(file);
      const updated = { ...form, logoAplikasi: dataUrl };
      setForm(updated);
      await onUpdateSekolah(updated);
      showNotice('Logo aplikasi & kop raport berhasil diperbarui dan disimpan di SQLite.');
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'Gagal memproses logo aplikasi.');
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  const handleResetLogo = async () => {
    setDbError(null);
    setUploadingLogo(true);
    try {
      const updated = { ...form, logoAplikasi: DEFAULT_SEKOLAH.logoAplikasi };
      setForm(updated);
      await onUpdateSekolah(updated);
      showNotice('Logo kiri dikembalikan ke Lambang Kabupaten Berau bawaan dan disimpan di SQLite.');
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'Gagal mereset logo aplikasi.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleClearLogo = async () => {
    setDbError(null);
    setUploadingLogo(true);
    try {
      const updated = { ...form, logoAplikasi: '' };
      setForm(updated);
      await onUpdateSekolah(updated);
      showNotice('Logo kiri dikosongkan.');
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'Gagal mengosongkan logo kiri.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleLogoKananUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setDbError('Silakan pilih berkas gambar (PNG, JPG, WebP, atau SVG) untuk logo kop kanan.');
      return;
    }
    setDbError(null);
    setUploadingLogoKanan(true);
    try {
      const dataUrl = await resizeLogoToPngDataUrl(file);
      const updated = { ...form, logoKopKanan: dataUrl };
      setForm(updated);
      await onUpdateSekolah(updated);
      showNotice('Logo sisi kanan kop raport berhasil diperbarui dan disimpan di SQLite.');
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'Gagal memproses logo kop kanan.');
    } finally {
      setUploadingLogoKanan(false);
      e.target.value = '';
    }
  };

  const handleRestoreLogoKanan = async () => {
    setDbError(null);
    setUploadingLogoKanan(true);
    try {
      const updated = { ...form, logoKopKanan: DEFAULT_SEKOLAH.logoKopKanan };
      setForm(updated);
      await onUpdateSekolah(updated);
      showNotice('Logo kanan dikembalikan ke Lambang Tut Wuri Handayani bawaan dan disimpan di SQLite.');
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'Gagal memulihkan logo kop kanan.');
    } finally {
      setUploadingLogoKanan(false);
    }
  };

  const handleResetLogoKanan = async () => {
    setDbError(null);
    setUploadingLogoKanan(true);
    try {
      const updated = { ...form, logoKopKanan: '' };
      setForm(updated);
      await onUpdateSekolah(updated);
      showNotice('Logo sisi kanan kop raport dihapus.');
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'Gagal menghapus logo kop kanan.');
    } finally {
      setUploadingLogoKanan(false);
    }
  };

  const handleApplyDefaultKop = async () => {
    setSaving(true);
    setDbError(null);
    try {
      const updated: SekolahProfile = {
        ...form,
        kopInstansi: DEFAULT_SEKOLAH.kopInstansi,
        kopDinas: DEFAULT_SEKOLAH.kopDinas,
        namaSekolah: DEFAULT_SEKOLAH.namaSekolah,
        npsn: DEFAULT_SEKOLAH.npsn,
        nss: DEFAULT_SEKOLAH.nss,
        emailSekolah: DEFAULT_SEKOLAH.emailSekolah,
        akreditasi: DEFAULT_SEKOLAH.akreditasi,
        alamat: DEFAULT_SEKOLAH.alamat,
        tempatTanggalRaport: DEFAULT_SEKOLAH.tempatTanggalRaport,
        tempatTanggalRaportSem2: DEFAULT_SEKOLAH.tempatTanggalRaportSem2,
        logoAplikasi: DEFAULT_SEKOLAH.logoAplikasi,
        logoKopKanan: DEFAULT_SEKOLAH.logoKopKanan,
      };
      setForm(updated);
      await onUpdateSekolah(updated);
      showNotice(
        'Seluruh item Kop Surat SD Negeri 001 Gunung Sari dan kedua logo resmi telah diisi otomatis dan disimpan ke SQLite.'
      );
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'Gagal mengisi otomatis format kop surat.');
    } finally {
      setSaving(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDbError(null);
    setRestoringBackup(true);
    try {
      const summary = await onUploadSqlite(file);
      showNotice(
        `Pemulihan berhasil: Identitas ${summary.sekolahNama} (NPSN ${summary.npsn || '-'}), ${summary.siswaCount} siswa, dan ${summary.nilaiCount} nilai dipulihkan dari file .sqlite.`
      );
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'Gagal membaca file SQLite.');
    } finally {
      setRestoringBackup(false);
      e.target.value = '';
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!currentPassword) {
      setPasswordError('Masukkan kata sandi saat ini terlebih dahulu.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('Kata sandi baru minimal 8 karakter.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError('Kata sandi baru harus berbeda dari kata sandi saat ini.');
      return;
    }

    setChangingPassword(true);
    try {
      const session = await changeAdminPassword({
        currentPassword,
        newPassword,
        confirmPassword: confirmNewPassword,
      });
      onAdminUserChange(session.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordSuccess('Kata sandi admin berhasil diperbarui. Sesi aktif Anda telah disegarkan.');
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : 'Gagal memperbarui kata sandi admin.'
      );
    } finally {
      setChangingPassword(false);
    }
  };

  const handleLogoutClick = async () => {
    setLoggingOut(true);
    try {
      await onLogout();
    } finally {
      setLoggingOut(false);
    }
  };

  const logoSrc = form.logoAplikasi || '/icon.svg';

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Pengaturan Identitas Sekolah, Logo & Basis Data SQLite
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Identitas Satuan Pendidikan, logo kop raport, pengaturan cetak, serta seluruh data siswa dan nilai tersimpan menjadi satu dalam Basis Data SQLite Lokal (Offline-First).
        </p>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          <Check className="h-4 w-4 text-emerald-700 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {dbError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {dbError}
        </div>
      )}

      {/* Cadangan & Pemulihan Terpadu (Identitas Satuan Pendidikan + Basis Data SQLite Lokal) */}
      <section className="rounded-xl border border-teal-200 bg-white/95 p-6 backdrop-blur-xs">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-brand" />
              <h2 className="text-base font-semibold text-slate-900">
                Cadangan & Pemulihan Terpadu — Basis Data SQLite Lokal (Offline-First)
              </h2>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Satu berkas <code className="font-mono font-semibold">.sqlite</code> mencadangkan dan memulihkan{' '}
              <span className="font-semibold text-slate-800">Identitas Satuan Pendidikan</span>, logo kop, pengaturan cetak, profil siswa, nilai, capaian kompetensi, kokurikuler, ekstrakurikuler, serta tema sekaligus—aman saat pembaruan fitur atau pindah perangkat.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 self-start rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 whitespace-nowrap">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span>Auto-Snapshot Aktif</span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-slate-500">Identitas Satuan Pendidikan</div>
            <div className="mt-0.5 truncate text-xs font-bold text-slate-900">
              {form.namaSekolah || '-'}
            </div>
            <div className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
              NPSN {form.npsn || '-'} · {form.tahunAjaran}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-slate-500">Penandatangan & Logo</div>
            <div className="mt-0.5 truncate text-xs font-bold text-slate-900">
              {form.namaWaliKelas || '-'}
            </div>
            <div className="mt-0.5 truncate text-[11px] text-slate-500">
              {form.logoAplikasi ? 'Logo Kiri Aktif' : 'Logo Bawaan'} · {form.ukuranKertas || 'A4'}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-slate-500">Data Akademik Tersimpan</div>
            <div className="mt-0.5 font-mono text-xs font-bold text-slate-900 tabular-nums">
              {dbStats.siswaCount} Siswa · {dbStats.mapelCount} Mapel
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
              {dbStats.nilaiCount} Nilai · {dbStats.capaianCount} Template Capaian
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-slate-500">Ukuran Berkas SQLite</div>
            <div className="mt-0.5 font-mono text-sm font-bold text-slate-900 tabular-nums">
              {(dbSizeBytes / 1024).toFixed(1)} KB
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">Tersimpan di IndexedDB + Snapshot</div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={exportingBackup}
            onClick={handleSaveAndDownloadBackup}
            className="btn-brand inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>
              {exportingBackup
                ? 'Menyiapkan Cadangan...'
                : 'Unduh Cadangan Lengkap (.sqlite)'}
            </span>
          </button>

          <button
            type="button"
            disabled={restoringBackup}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-teal-600 hover:text-teal-700 disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5 text-brand" />
            <span>
              {restoringBackup ? 'Memulihkan...' : 'Pulihkan Identitas & Data (.sqlite)'}
            </span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".sqlite,.db"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => {
              setPreserveSekolahOnReset(true);
              setConfirmReset(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-white px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Data Contoh</span>
          </button>
        </div>
      </section>

      {/* Akun & Keamanan Admin */}
      <section className="rounded-xl border border-slate-200 bg-white/95 p-6 backdrop-blur-xs">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-brand" />
              <h2 className="text-base font-semibold text-slate-900">
                Akun &amp; Keamanan Admin
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Masuk sebagai <span className="font-mono font-semibold text-slate-900">{adminUser.username}</span> · Administrator
            </p>
          </div>
          <button
            type="button"
            disabled={loggingOut}
            onClick={() => {
              void handleLogoutClick();
            }}
            className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50 sm:self-auto whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{loggingOut ? 'Mengakhiri Sesi...' : 'Keluar dari Admin'}</span>
          </button>
        </div>

        {adminUser.managedByEnv ? (
          <p className="mt-4 text-xs leading-relaxed text-slate-600">
            Kata sandi admin saat ini dikelola melalui variabel lingkungan{' '}
            <code className="font-mono font-semibold text-slate-800">ADMIN_PASSWORD</code> di
            panel <span className="font-semibold text-slate-800">Settings &gt; Secrets</span>.
            Perbarui nilainya di sana jika ingin mengganti kata sandi admin.
          </p>
        ) : (
          <form onSubmit={handleChangePassword} className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">Ubah Kata Sandi Admin</h3>
              <button
                type="button"
                onClick={() => setShowPasswords((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                <span>{showPasswords ? 'Sembunyikan sandi' : 'Tampilkan sandi'}</span>
              </button>
            </div>

            {passwordSuccess && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900"
              >
                <Check className="h-4 w-4 shrink-0 text-emerald-700" />
                <span>{passwordSuccess}</span>
              </div>
            )}

            {passwordError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                <span>{passwordError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="pw-current"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Kata Sandi Saat Ini
                </label>
                <input
                  id="pw-current"
                  type={showPasswords ? 'text' : 'password'}
                  autoComplete="current-password"
                  disabled={changingPassword}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none disabled:bg-slate-50"
                />
              </div>
              <div>
                <label
                  htmlFor="pw-new"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Kata Sandi Baru
                </label>
                <input
                  id="pw-new"
                  type={showPasswords ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Minimal 8 karakter"
                  disabled={changingPassword}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none disabled:bg-slate-50"
                />
              </div>
              <div>
                <label
                  htmlFor="pw-confirm"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Konfirmasi Kata Sandi Baru
                </label>
                <input
                  id="pw-confirm"
                  type={showPasswords ? 'text' : 'password'}
                  autoComplete="new-password"
                  disabled={changingPassword}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none disabled:bg-slate-50"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-slate-500">
                Mengubah kata sandi akan mengakhiri sesi admin lain yang sedang aktif.
              </p>
              <button
                type="submit"
                disabled={changingPassword}
                className="btn-brand inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{changingPassword ? 'Menyimpan...' : 'Perbarui Kata Sandi'}</span>
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Pengaturan Logo Aplikasi & Kop Raport (Kiri & Kanan) */}
      <section className="rounded-xl border border-slate-200 bg-white/95 p-6 backdrop-blur-xs">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
          <ImageIcon className="h-4 w-4 text-brand" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Logo Aplikasi & Kop Raport (Kiri & Kanan)
            </h2>
            <p className="text-xs text-slate-500">
              Disarankan format PNG transparan berbentuk persegi agar tampil tajam pada pratinjau dan cetak PDF.
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Logo Kiri / Aplikasi */}
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 lg:border-b-0 lg:border-r lg:pb-0 lg:pr-6">
            <div className="flex items-start gap-4">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2">
                <img
                  src={logoSrc}
                  alt="Logo Aplikasi dan Kop Kiri"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Logo Aplikasi & Kop Kiri
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Tampil di bilah navigasi, tab peramban, dan sisi kiri kop raport (mis. Logo Pemda / Dinas Pendidikan).
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Status:{' '}
                  {form.logoAplikasi === DEFAULT_SEKOLAH.logoAplikasi
                    ? 'Logo Kab. Berau bawaan aktif'
                    : form.logoAplikasi
                    ? 'Logo kustom aktif'
                    : 'Ikon bawaan RaportKu 5'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={uploadingLogo}
                onClick={() => logoInputRef.current?.click()}
                className="btn-brand inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{uploadingLogo ? 'Memproses...' : 'Unggah Logo Kiri'}</span>
              </button>
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={handleLogoUpload}
                className="hidden"
              />

              {form.logoAplikasi !== DEFAULT_SEKOLAH.logoAplikasi && (
                <button
                  type="button"
                  disabled={uploadingLogo}
                  onClick={handleResetLogo}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Logo Berau</span>
                </button>
              )}

              {form.logoAplikasi && (
                <button
                  type="button"
                  disabled={uploadingLogo}
                  onClick={handleClearLogo}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap"
                >
                  <span>Kosongkan</span>
                </button>
              )}
            </div>
          </div>

          {/* Logo Kop Kanan */}
          <div className="flex flex-col justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2">
                {form.logoKopKanan ? (
                  <img
                    src={form.logoKopKanan}
                    alt="Logo Kop Kanan Raport"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <ImageIcon className="h-7 w-7 text-slate-300" />
                )}
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Logo Kop Kanan Raport
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Tampil di sisi kanan kop pratinjau raport dan cetak PDF (mis. Logo Tut Wuri Handayani atau Logo Sekolah).
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Status:{' '}
                  {form.logoKopKanan === DEFAULT_SEKOLAH.logoKopKanan
                    ? 'Logo Tut Wuri Handayani bawaan aktif'
                    : form.logoKopKanan
                    ? 'Logo kop kanan kustom aktif'
                    : 'Belum diunggah (opsional)'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={uploadingLogoKanan}
                onClick={() => logoKananInputRef.current?.click()}
                className="btn-brand inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{uploadingLogoKanan ? 'Memproses...' : 'Unggah Logo Kanan'}</span>
              </button>
              <input
                ref={logoKananInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={handleLogoKananUpload}
                className="hidden"
              />

              {form.logoKopKanan !== DEFAULT_SEKOLAH.logoKopKanan && (
                <button
                  type="button"
                  disabled={uploadingLogoKanan}
                  onClick={handleRestoreLogoKanan}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Logo Tut Wuri</span>
                </button>
              )}

              {form.logoKopKanan && (
                <button
                  type="button"
                  disabled={uploadingLogoKanan}
                  onClick={handleResetLogoKanan}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap"
                >
                  <span>Hapus Logo Kanan</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Pratinjau Mini Kop Surat Raport */}
        <div className="mt-6 border-t border-slate-100 pt-5">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700">
              Pratinjau Kop Surat Resmi Saat Cetak Raport
            </span>
            <button
              type="button"
              disabled={saving}
              onClick={handleApplyDefaultKop}
              className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Isi Otomatis Format Kop SDN 001 Gunung Sari</span>
            </button>
          </div>
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
            <div className="mx-auto min-w-[560px] max-w-3xl font-serif text-slate-950">
              <div className="grid grid-cols-[64px_1fr_64px] items-center gap-3">
                <div className="flex items-center justify-center">
                  {form.logoAplikasi && (
                    <img
                      src={form.logoAplikasi}
                      alt="Logo Kop Kiri"
                      referrerPolicy="no-referrer"
                      className="h-16 w-14 object-contain"
                    />
                  )}
                </div>
                <div className="text-center leading-tight">
                  {form.kopInstansi && (
                    <div className="text-sm font-semibold uppercase tracking-wide">
                      {form.kopInstansi}
                    </div>
                  )}
                  {form.kopDinas && (
                    <div className="mt-0.5 text-sm font-semibold uppercase tracking-wide">
                      {form.kopDinas}
                    </div>
                  )}
                  <div className="mt-0.5 text-lg font-bold uppercase tracking-wide">
                    {form.namaSekolah}
                  </div>
                  {form.alamat && (
                    <div className="mt-0.5 text-[11px] italic text-slate-900">
                      {form.alamat}
                    </div>
                  )}
                  <div className="mt-0.5 text-[11px]">
                    {form.npsn && (
                      <span>
                        <strong className="font-bold">NPSN</strong> : {form.npsn}
                      </span>
                    )}
                    {form.emailSekolah && (
                      <span className="ml-2">
                        Email : <span className="italic">{form.emailSekolah}</span>
                      </span>
                    )}
                    {form.nss && <span className="ml-2">NSS : {form.nss}</span>}
                  </div>
                  {form.akreditasi && (
                    <div className="mt-0.5 text-xs font-semibold uppercase tracking-wide">
                      TERAKREDITASI : {form.akreditasi}
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-center">
                  {form.logoKopKanan && (
                    <img
                      src={form.logoKopKanan}
                      alt="Logo Kop Kanan"
                      referrerPolicy="no-referrer"
                      className="h-16 w-16 object-contain"
                    />
                  )}
                </div>
              </div>
              <div className="mt-2 border-b-[3px] border-slate-950" />
              <div className="mt-[2px] border-b border-slate-950" />
            </div>
          </div>
        </div>
      </section>

      {/* Identitas Sekolah */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white/95 p-6 backdrop-blur-xs space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Identitas Satuan Pendidikan &amp; Kop Raport
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Tersimpan otomatis di Basis Data SQLite Lokal dan ikut tercakup dalam berkas cadangan &amp; pemulihan <code className="font-mono">.sqlite</code>.
            </p>
          </div>
          <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600">
            Terintegrasi SQLite Lokal
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Kop Baris 1 — Pemerintah / Instansi
            </label>
            <input
              type="text"
              value={form.kopInstansi}
              onChange={(e) => setForm({ ...form, kopInstansi: e.target.value })}
              placeholder="PEMERINTAH KABUPATEN BERAU"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Kop Baris 2 — Dinas / Yayasan
            </label>
            <input
              type="text"
              value={form.kopDinas}
              onChange={(e) => setForm({ ...form, kopDinas: e.target.value })}
              placeholder="DINAS PENDIDIKAN"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Nama Sekolah</label>
            <input
              type="text"
              value={form.namaSekolah}
              onChange={(e) => setForm({ ...form, namaSekolah: e.target.value })}
              placeholder="SD NEGERI 001 GUNUNG SARI"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Alamat Lengkap (Kop Surat)</label>
            <input
              type="text"
              value={form.alamat}
              onChange={(e) => setForm({ ...form, alamat: e.target.value })}
              placeholder="Jalan Utama RT. III Gunung Sari Kec. Segah, Kab. Berau Provinsi Kaltim, Kode Pos 77361"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700">NPSN</label>
            <input
              type="text"
              value={form.npsn}
              onChange={(e) => setForm({ ...form, npsn: e.target.value })}
              placeholder="30404492"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">NSS</label>
            <input
              type="text"
              value={form.nss}
              onChange={(e) => setForm({ ...form, nss: e.target.value })}
              placeholder="101160307003"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Email Sekolah</label>
            <input
              type="email"
              value={form.emailSekolah}
              onChange={(e) => setForm({ ...form, emailSekolah: e.target.value })}
              placeholder="sdn001segah@yahoo.com"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Akreditasi</label>
            <input
              type="text"
              value={form.akreditasi}
              onChange={(e) => setForm({ ...form, akreditasi: e.target.value })}
              placeholder="A"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm uppercase focus:border-teal-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Kelas</label>
            <input
              type="text"
              value={form.kelas}
              onChange={(e) => setForm({ ...form, kelas: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Fase CP Aktif</label>
            <select
              value={form.fase}
              onChange={(e) => setForm({ ...form, fase: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            >
              <option value="Fase C">Fase C (Kelas V)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Semester Aktif</label>
            <select
              value={form.semesterAktif}
              onChange={(e) => {
                const sem: SemesterNumber = Number(e.target.value) === 2 ? 2 : 1;
                setForm({
                  ...form,
                  semesterAktif: sem,
                  semester: getSemesterLabel(sem),
                });
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            >
              <option value={1}>Semester 1 (Ganjil)</option>
              <option value={2}>Semester 2 (Genap)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Tahun Ajaran</label>
            <input
              type="text"
              value={form.tahunAjaran}
              onChange={(e) => setForm({ ...form, tahunAjaran: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Nama Wali Kelas V</label>
            <input
              type="text"
              value={form.namaWaliKelas}
              onChange={(e) => setForm({ ...form, namaWaliKelas: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">NIP Wali Kelas</label>
            <input
              type="text"
              value={form.nipWaliKelas}
              onChange={(e) => setForm({ ...form, nipWaliKelas: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Nama Kepala Sekolah</label>
            <input
              type="text"
              value={form.namaKepalaSekolah}
              onChange={(e) => setForm({ ...form, namaKepalaSekolah: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">NIP Kepala Sekolah</label>
            <input
              type="text"
              value={form.nipKepalaSekolah}
              onChange={(e) => setForm({ ...form, nipKepalaSekolah: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Tempat & Tanggal Raport Semester 1
            </label>
            <input
              type="text"
              value={form.tempatTanggalRaport}
              onChange={(e) => setForm({ ...form, tempatTanggalRaport: e.target.value })}
              placeholder="Contoh: Bandung, 19 Desember 2025"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Tempat & Tanggal Raport Semester 2
            </label>
            <input
              type="text"
              value={form.tempatTanggalRaportSem2}
              onChange={(e) => setForm({ ...form, tempatTanggalRaportSem2: e.target.value })}
              placeholder="Contoh: Bandung, 19 Juni 2026"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
        </div>

        {/* Pengaturan Kertas & Margin Cetak */}
        <div className="space-y-4 border-t border-slate-200 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Printer className="h-4 w-4 text-brand" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Pengaturan Kertas & Margin Cetak Raport
                </h3>
                <p className="text-xs text-slate-500">
                  Digunakan otomatis untuk cetak langsung maupun unduh PDF raport satuan dan massal.
                </p>
              </div>
            </div>
            <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums">
              {(() => {
                const dim = getPaperDimensionsMm(
                  form.ukuranKertas || 'A4',
                  form.orientasiKertas || 'portrait'
                );
                return `${dim.widthMm} × ${dim.heightMm} mm`;
              })()}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Ukuran Kertas</label>
              <select
                value={form.ukuranKertas || 'A4'}
                onChange={(e) =>
                  setForm({ ...form, ukuranKertas: e.target.value as UkuranKertas })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              >
                {(Object.keys(PAPER_SPECS) as UkuranKertas[]).map((key) => (
                  <option key={key} value={key}>
                    {PAPER_SPECS[key].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Orientasi Kertas</label>
              <select
                value={form.orientasiKertas || 'portrait'}
                onChange={(e) =>
                  setForm({ ...form, orientasiKertas: e.target.value as OrientasiKertas })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              >
                <option value="portrait">Potret (Tegak)</option>
                <option value="landscape">Lanskap (Mendatar)</option>
              </select>
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">Margin Halaman (mm)</span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: 'Rapat 10 mm', t: 10, b: 10, l: 10, r: 10 },
                  { label: 'Standar 15 mm', t: 15, b: 15, l: 15, r: 15 },
                  { label: 'Lebar 20 mm', t: 20, b: 20, l: 20, r: 20 },
                  { label: 'Jilid Kiri 25 mm', t: 15, b: 15, l: 25, r: 15 },
                ].map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        marginAtas: p.t,
                        marginBawah: p.b,
                        marginKiri: p.l,
                        marginKanan: p.r,
                      })
                    }
                    className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="block text-[11px] font-medium text-slate-600">Atas (mm)</label>
                <input
                  type="number"
                  min={5}
                  max={40}
                  value={form.marginAtas ?? 15}
                  onChange={(e) => setForm({ ...form, marginAtas: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm tabular-nums focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600">Bawah (mm)</label>
                <input
                  type="number"
                  min={5}
                  max={40}
                  value={form.marginBawah ?? 15}
                  onChange={(e) => setForm({ ...form, marginBawah: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm tabular-nums focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600">Kiri (mm)</label>
                <input
                  type="number"
                  min={5}
                  max={40}
                  value={form.marginKiri ?? 15}
                  onChange={(e) => setForm({ ...form, marginKiri: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm tabular-nums focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600">Kanan (mm)</label>
                <input
                  type="number"
                  min={5}
                  max={40}
                  value={form.marginKanan ?? 15}
                  onChange={(e) => setForm({ ...form, marginKanan: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm tabular-nums focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-semibold text-slate-700">
                  Warna Header Kolom Raport (Pratinjau, Cetak &amp; PDF)
                </span>
                <p className="text-[11px] text-slate-500">
                  Menentukan warna blok judul kolom tabel A–F pada cetakan langsung dan ekspor PDF.
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-slate-700 uppercase">
                {normalizeHexColor(form.warnaKolomRaport, '#0F766E')}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {RAPORT_COLUMN_COLOR_PRESETS.map((preset) => {
                const currentColor = normalizeHexColor(form.warnaKolomRaport, '#0F766E');
                const active = currentColor === preset.hex;
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    title={preset.nama}
                    aria-label={`Pilih warna kolom ${preset.nama}`}
                    onClick={() => setForm({ ...form, warnaKolomRaport: preset.hex })}
                    style={{ backgroundColor: preset.hex }}
                    className={`h-7 w-7 rounded-lg border transition-transform hover:scale-105 ${
                      active
                        ? 'border-slate-950 ring-2 ring-slate-900 ring-offset-1'
                        : 'border-slate-300'
                    }`}
                  >
                    {active && (
                      <Check
                        className="mx-auto h-3.5 w-3.5"
                        style={{ color: getContrastTextColor(preset.hex) }}
                      />
                    )}
                  </button>
                );
              })}
              <label className="ml-1 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700">
                <input
                  type="color"
                  value={normalizeHexColor(form.warnaKolomRaport, '#0F766E')}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      warnaKolomRaport: normalizeHexColor(e.target.value, '#0F766E'),
                    })
                  }
                  className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                />
                <span>Warna Kustom</span>
              </label>
            </div>
          </div>

          <div className="space-y-3 border-t border-slate-100 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Stamp className="h-4 w-4 text-teal-700" />
                <div>
                  <span className="text-xs font-semibold text-slate-700">
                    Watermark Resmi Mode Cetak Raport
                  </span>
                  <p className="text-[11px] text-slate-500">
                    Ditampilkan di latar belakang setiap halaman pratinjau, cetak langsung, dan ekspor PDF.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setForm({ ...form, watermarkAktif: !(form.watermarkAktif ?? true) })
                }
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  (form.watermarkAktif ?? true)
                    ? 'border-teal-700 bg-teal-700 text-white hover:bg-teal-800'
                    : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {(form.watermarkAktif ?? true) ? 'Aktif' : 'Nonaktif'}
              </button>
            </div>

            {(form.watermarkAktif ?? true) && (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700">
                    Tipe Watermark
                  </label>
                  <select
                    value={normalizeWatermarkTipe(form.watermarkTipe)}
                    onChange={(e) =>
                      setForm({ ...form, watermarkTipe: e.target.value as WatermarkTipe })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  >
                    <option value="logo_dan_teks">Logo Sekolah &amp; Teks Diagonal</option>
                    <option value="teks">Teks Diagonal Saja</option>
                    <option value="logo">Logo Sekolah Saja</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700">
                    Teks Watermark Kustom (Opsional)
                  </label>
                  <input
                    type="text"
                    value={form.watermarkTeks ?? ''}
                    onChange={(e) => setForm({ ...form, watermarkTeks: e.target.value })}
                    placeholder={form.namaSekolah || 'Otomatis menggunakan nama sekolah'}
                    disabled={normalizeWatermarkTipe(form.watermarkTipe) === 'logo'}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-semibold text-slate-700">
                      Kepekatan (Opasitas)
                    </label>
                    <span className="font-mono text-xs font-bold text-slate-800 tabular-nums">
                      {Math.max(4, Math.min(25, Number(form.watermarkOpasitas) || 8))}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={25}
                    value={Math.max(4, Math.min(25, Number(form.watermarkOpasitas) || 8))}
                    onChange={(e) =>
                      setForm({ ...form, watermarkOpasitas: Number(e.target.value) })
                    }
                    className="mt-2.5 w-full accent-teal-700"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
          <button
            type="button"
            disabled={exportingBackup || saving}
            onClick={handleSaveAndDownloadBackup}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-teal-600 hover:text-teal-700 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5 text-brand" />
            <span>Simpan &amp; Unduh Cadangan (.sqlite)</span>
          </button>
          <button
            type="submit"
            disabled={saving || exportingBackup}
            className="btn-brand inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan Sekolah & Cetak'}</span>
          </button>
        </div>
      </form>

      {confirmReset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="text-base font-semibold text-slate-900">Reset Basis Data ke Data Contoh?</h3>
            <p className="mt-2 text-sm text-slate-600">
              Data siswa, nilai, dan catatan yang belum dicadangkan akan dikembalikan ke data awal contoh SD Kelas 5 Kurikulum Merdeka.
            </p>

            <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-800">
              <input
                type="checkbox"
                checked={preserveSekolahOnReset}
                onChange={(e) => setPreserveSekolahOnReset(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              <span>
                <strong className="font-semibold text-slate-900">
                  Pertahankan Identitas Satuan Pendidikan, Logo &amp; Format Cetak saat ini
                </strong>
                <span className="mt-0.5 block text-[11px] text-slate-600">
                  Direkomendasikan agar nama sekolah, NPSN, wali kelas, kepala sekolah, dan logo kop tidak perlu diisi ulang.
                </span>
              </span>
            </label>

            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={resettingDb}
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={resettingDb}
                onClick={async () => {
                  setResettingDb(true);
                  setDbError(null);
                  try {
                    await onResetDatabase(preserveSekolahOnReset);
                    setConfirmReset(false);
                    showNotice(
                      preserveSekolahOnReset
                        ? 'Data contoh dipulihkan dengan tetap mempertahankan Identitas Satuan Pendidikan Anda.'
                        : 'Seluruh database termasuk identitas sekolah dikembalikan ke data awal contoh.'
                    );
                  } catch (err) {
                    setConfirmReset(false);
                    setDbError(
                      err instanceof Error ? err.message : 'Gagal mereset basis data SQLite.'
                    );
                  } finally {
                    setResettingDb(false);
                  }
                }}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {resettingDb ? 'Mereset...' : 'Ya, Reset Database'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
