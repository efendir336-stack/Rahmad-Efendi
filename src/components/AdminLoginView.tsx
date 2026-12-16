import React, { useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import portalCover from '../assets/images/admin_portal_cover_1797461640256.jpg';
import {
  AdminUser,
  AuthStatus,
  loginAdmin,
  setupAdminAccount,
} from '../utils/authClient';

interface AdminLoginViewProps {
  status: AuthStatus | null;
  statusLoading: boolean;
  statusError: string | null;
  sessionNotice: string | null;
  onRetryStatus: () => void;
  onAuthenticated: (user: AdminUser) => void;
}

export const AdminLoginView: React.FC<AdminLoginViewProps> = ({
  status,
  statusLoading,
  statusError,
  sessionNotice,
  onRetryStatus,
  onAuthenticated,
}) => {
  const isSetup = Boolean(status?.needsSetup);

  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [coverFailed, setCoverFailed] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!status) return;

    const trimmedUser = username.trim();
    if (!trimmedUser) {
      setErrorMsg('Masukkan username admin terlebih dahulu.');
      return;
    }

    if (isSetup) {
      if (trimmedUser.length < 3 || trimmedUser.length > 40) {
        setErrorMsg('Username admin harus terdiri dari 3–40 karakter.');
        return;
      }
      if (password.length < 8) {
        setErrorMsg('Kata sandi admin minimal 8 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Konfirmasi kata sandi tidak cocok.');
        return;
      }
    } else if (!password) {
      setErrorMsg('Masukkan kata sandi admin terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const session = isSetup
        ? await setupAdminAccount({
            username: trimmedUser,
            password,
            confirmPassword,
          })
        : await loginAdmin({
            username: trimmedUser,
            password,
          });
      setPassword('');
      setConfirmPassword('');
      onAuthenticated(session.user);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal memproses autentikasi admin.';
      setErrorMsg(message);
      if (
        message.toLowerCase().includes('sudah dikonfigurasi') ||
        message.toLowerCase().includes('belum dibuat')
      ) {
        onRetryStatus();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 items-stretch bg-white text-slate-900 lg:grid-cols-12">
      {/* Left Institutional Editorial Panel */}
      <aside className="relative hidden overflow-hidden bg-slate-900 lg:col-span-6 lg:flex lg:flex-col lg:justify-between xl:col-span-7">
        {!coverFailed ? (
          <img
            src={portalCover}
            alt="Meja kerja administrasi akademik dengan buku leger raport di ruang perpustakaan sekolah"
            referrerPolicy="no-referrer"
            onError={() => setCoverFailed(true)}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-teal-950 to-slate-900" />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/38 to-slate-950/50"
        />

        <div className="relative z-10 flex items-center gap-3 p-10 xl:p-12">
          <img
            src="/icon.svg"
            alt="Logo RaportKu 5"
            referrerPolicy="no-referrer"
            className="h-8 w-8 rounded-lg bg-white/95 object-contain p-1"
          />
          <span className="text-lg font-bold tracking-tight text-white whitespace-nowrap">
            RaportKu 5
          </span>
        </div>

        <div className="relative z-10 max-w-xl p-10 xl:p-12">
          <p className="text-xs font-semibold tracking-wide text-teal-200">
            Portal Administrasi Raport
          </p>
          <h1 className="mt-2.5 text-3xl font-bold leading-tight tracking-tight text-white [text-wrap:balance] xl:text-4xl">
            Ruang kerja penilaian SD Kelas 5 yang terjaga.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-200">
            Kelola data peserta didik, capaian Kurikulum Merdeka, catatan wali kelas,
            serta cetak raport dan sertifikat dari satu akun administrator terverifikasi.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-white/15 pt-4 text-xs text-slate-300">
            <span>Kurikulum Merdeka</span>
            <span aria-hidden="true">·</span>
            <span>Fase C</span>
            <span aria-hidden="true">·</span>
            <span>SQLite Lokal &amp; Layanan AI</span>
          </div>
        </div>
      </aside>

      {/* Right Authentication Form Panel */}
      <main className="flex flex-col justify-between bg-white px-6 py-8 sm:px-12 lg:col-span-6 lg:px-14 xl:col-span-5 xl:px-16">
        <div className="flex items-center gap-2.5 lg:hidden">
          <img
            src="/icon.svg"
            alt="Logo RaportKu 5"
            referrerPolicy="no-referrer"
            className="h-7 w-7 rounded-md object-contain"
          />
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            RaportKu 5
          </span>
        </div>
        <div className="hidden lg:block" aria-hidden="true" />

        <div className="mx-auto w-full max-w-sm py-10 lg:py-0">
          {statusLoading && !status ? (
            <div className="space-y-3 py-8 text-center">
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-teal-700" />
              <p className="text-sm font-medium text-slate-700">
                Memeriksa status akses admin...
              </p>
            </div>
          ) : statusError && !status ? (
            <div className="space-y-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700">
                <AlertCircle className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold tracking-tight text-slate-900">
                  Server Tidak Dapat Dijangkau
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{statusError}</p>
              </div>
              <button
                type="button"
                onClick={onRetryStatus}
                className="btn-brand inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Coba Lagi</span>
              </button>
            </div>
          ) : (
            <div>
              <div className="mb-5 flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-teal-700">
                {isSetup ? (
                  <ShieldCheck className="h-5 w-5" />
                ) : (
                  <Lock className="h-5 w-5" />
                )}
              </div>

              <h2 className="text-2xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                {isSetup ? 'Buat Akun Admin Pertama' : 'Masuk sebagai Admin'}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {isSetup
                  ? 'Tetapkan username dan kata sandi administrator untuk pertama kali. Setelah tersimpan, formulir ini terkunci otomatis.'
                  : 'Masukkan username dan kata sandi administrator untuk membuka ruang kerja raport.'}
              </p>

              {sessionNotice && !errorMsg && (
                <div
                  role="status"
                  className="mt-5 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-900"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <span>{sessionNotice}</span>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="mt-5 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs leading-relaxed text-rose-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="admin-username"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Username Admin
                  </label>
                  <input
                    id="admin-username"
                    name="username"
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    required
                    disabled={submitting}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="admin"
                    className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20 disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Kata Sandi
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="admin-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={isSetup ? 'new-password' : 'current-password'}
                      required
                      disabled={submitting}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={isSetup ? 'Minimal 8 karakter' : 'Masukkan kata sandi'}
                      className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-3.5 pr-11 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20 disabled:bg-slate-50 disabled:text-slate-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-slate-400 transition-colors hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-teal-700"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {isSetup && (
                  <div>
                    <label
                      htmlFor="admin-password-confirm"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Konfirmasi Kata Sandi
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        id="admin-password-confirm"
                        name="confirmPassword"
                        type={showConfirm ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        disabled={submitting}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Ulangi kata sandi"
                        className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-3.5 pr-11 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20 disabled:bg-slate-50 disabled:text-slate-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirm((prev) => !prev)}
                        aria-label={
                          showConfirm
                            ? 'Sembunyikan konfirmasi kata sandi'
                            : 'Tampilkan konfirmasi kata sandi'
                        }
                        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-slate-400 transition-colors hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-teal-700"
                      >
                        {showConfirm ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-brand mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>
                    {submitting
                      ? isSetup
                        ? 'Menyimpan Akun...'
                        : 'Memverifikasi...'
                      : isSetup
                      ? 'Simpan & Masuk sebagai Admin'
                      : 'Masuk'}
                  </span>
                </button>
              </form>

              <p className="mt-5 text-xs leading-relaxed text-slate-500">
                Sesi admin hanya disimpan selama tab ini terbuka dan berakhir otomatis saat
                halaman dimuat ulang atau Anda menekan tombol keluar.
              </p>
            </div>
          )}
        </div>

        <footer className="text-center text-xs text-slate-400 lg:text-left">
          RaportKu 5 · Akses Administrator
        </footer>
      </main>
    </div>
  );
};
