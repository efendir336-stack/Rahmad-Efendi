import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  ClipboardCheck,
  Code2,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Palette,
  Settings,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  ActiveTab,
  AiAnalisisRecord,
  CapaianKompetensiTemplate,
  DeepLearningObservasi,
  EkstrakurikulerSiswaRecord,
  MataPelajaran,
  NilaiRecord,
  ProgramKurikulum,
  SekolahProfile,
  SemesterNumber,
  Siswa,
  TemaTampilan,
  getSemesterLabel,
} from './types/raport';
import {
  createEkskulSiswa,
  createMapel,
  createProgramKurikulum,
  createSiswa,
  createTema,
  deleteEkskulSiswa,
  deleteMapel,
  deleteNilai,
  deleteProgramKurikulum,
  deleteSiswa,
  deleteTema,
  exportSqliteFile,
  getAllData,
  importNilaiBatch,
  importSiswaBatch,
  importSqliteFile,
  resetDatabase,
  saveAiAnalisis,
  setActiveSemester,
  setActiveTema,
  updateEkskulSiswa,
  updateMapel,
  updateProgramKurikulum,
  updateSekolah,
  updateSiswa,
  updateSiswaAbsensiBatch,
  updateSiswaCatatanBatch,
  updateTema,
  upsertCapaianKelas5,
  upsertCapaianKelas5Batch,
  upsertCapaianSiswaBatch,
  upsertDeepLearning,
  upsertNilai,
} from './db/sqliteService';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import { DashboardView } from './components/DashboardView';
import { AdminLoginView } from './components/AdminLoginView';
import {
  AdminUser,
  AuthStatus,
  fetchAuthStatus,
  logoutAdmin,
  setUnauthorizedHandler,
} from './utils/authClient';

const SiswaCrudView = lazy(() =>
  import('./components/SiswaCrudView').then((m) => ({ default: m.SiswaCrudView }))
);
const MapelCrudView = lazy(() =>
  import('./components/MapelCrudView').then((m) => ({ default: m.MapelCrudView }))
);
const InputNilaiView = lazy(() =>
  import('./components/InputNilaiView').then((m) => ({ default: m.InputNilaiView }))
);
const CapaianKompetensiView = lazy(() =>
  import('./components/CapaianKompetensiView').then((m) => ({
    default: m.CapaianKompetensiView,
  }))
);
const AiAnalisisView = lazy(() =>
  import('./components/AiAnalisisView').then((m) => ({ default: m.AiAnalisisView }))
);
const RaportPreviewView = lazy(() =>
  import('./components/RaportPreviewView').then((m) => ({ default: m.RaportPreviewView }))
);
const AndroidKotlinView = lazy(() =>
  import('./components/AndroidKotlinView').then((m) => ({ default: m.AndroidKotlinView }))
);
const PengaturanView = lazy(() =>
  import('./components/PengaturanView').then((m) => ({ default: m.PengaturanView }))
);
const TemaTampilanView = lazy(() =>
  import('./components/TemaTampilanView').then((m) => ({ default: m.TemaTampilanView }))
);

interface NavItem {
  id: ActiveTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  section: 'utama' | 'sistem';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Beranda', icon: LayoutDashboard, section: 'utama' },
  { id: 'siswa', label: 'Profil Siswa', icon: Users, section: 'utama' },
  { id: 'mapel', label: 'Kurikulum & CP Kelas 5', icon: BookOpen, section: 'utama' },
  { id: 'nilai', label: 'Penilaian A·B·C', icon: ClipboardCheck, section: 'utama' },
  { id: 'capaian', label: 'Capaian Kelas 5 (S1·S2)', icon: Award, section: 'utama' },
  { id: 'ai-analisis', label: 'Analisis AI', icon: Sparkles, section: 'utama' },
  { id: 'raport', label: 'Cetak & Ekspor', icon: FileText, section: 'utama' },
  { id: 'tema', label: 'Tema & Latar', icon: Palette, section: 'sistem' },
  { id: 'android-kotlin', label: 'Kode Kotlin Android', icon: Code2, section: 'sistem' },
  { id: 'pengaturan', label: 'Pengaturan & SQLite', icon: Settings, section: 'sistem' },
];

export default function App() {
  const [authUser, setAuthUser] = useState<AdminUser | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [authStatusLoading, setAuthStatusLoading] = useState(true);
  const [authStatusError, setAuthStatusError] = useState<string | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [loading, setLoading] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);

  const [sekolah, setSekolah] = useState<SekolahProfile | null>(null);
  const [siswaList, setSiswaList] = useState<Siswa[]>([]);
  const [mapelList, setMapelList] = useState<MataPelajaran[]>([]);
  const [programKurikulumList, setProgramKurikulumList] = useState<ProgramKurikulum[]>([]);
  const [ekskulSiswaList, setEkskulSiswaList] = useState<EkstrakurikulerSiswaRecord[]>([]);
  const [capaianKelas5List, setCapaianKelas5List] = useState<CapaianKompetensiTemplate[]>([]);
  const [nilaiList, setNilaiList] = useState<NilaiRecord[]>([]);
  const [deepLearningList, setDeepLearningList] = useState<DeepLearningObservasi[]>([]);
  const [aiAnalisisList, setAiAnalisisList] = useState<AiAnalisisRecord[]>([]);
  const [temaList, setTemaList] = useState<TemaTampilan[]>([]);
  const [dbSizeBytes, setDbSizeBytes] = useState(0);
  const [selectedSiswaId, setSelectedSiswaId] = useState<number>(0);

  const activeTema = temaList.find((t) => t.isAktif) ?? temaList[0] ?? null;

  useEffect(() => {
    const root = document.documentElement;
    if (!authUser || !activeTema) {
      root.style.setProperty('--accent-primary', '#0f766e');
      root.style.setProperty('--accent-hover', '#115e59');
      root.style.setProperty('--accent-soft', '#f0fdfa');
      root.style.setProperty('--accent-text', '#115e59');
      return;
    }
    root.style.setProperty('--accent-primary', activeTema.aksenUtama);
    root.style.setProperty('--accent-hover', activeTema.aksenGelap);
    root.style.setProperty('--accent-soft', activeTema.aksenLembut);
    root.style.setProperty('--accent-text', activeTema.aksenGelap);
  }, [authUser, activeTema]);

  useEffect(() => {
    const iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!iconLink) return;
    if (sekolah?.logoAplikasi) {
      iconLink.type = 'image/png';
      iconLink.href = sekolah.logoAplikasi;
    } else {
      iconLink.type = 'image/svg+xml';
      iconLink.href = '/icon.svg';
    }
  }, [sekolah?.logoAplikasi]);

  const refreshData = useCallback(async () => {
    try {
      const data = await getAllData();
      setSekolah(data.sekolah);
      setSiswaList(data.siswa);
      setMapelList(data.mapel);
      setProgramKurikulumList(data.programKurikulum);
      setEkskulSiswaList(data.ekskulSiswa);
      setCapaianKelas5List(data.capaianKelas5);
      setNilaiList(data.nilai);
      setDeepLearningList(data.deepLearning);
      setAiAnalisisList(data.aiAnalisis);
      setTemaList(data.temaList);
      setDbSizeBytes(data.dbSizeBytes);
      setSelectedSiswaId((prev) => {
        if (prev && data.siswa.some((s) => s.id === prev)) return prev;
        return data.siswa[0]?.id ?? 0;
      });
      setInitError(null);
    } catch (err) {
      setInitError(
        err instanceof Error ? err.message : 'Gagal memuat basis data SQLite lokal.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const clearWorkspaceData = useCallback(() => {
    setSekolah(null);
    setSiswaList([]);
    setMapelList([]);
    setProgramKurikulumList([]);
    setEkskulSiswaList([]);
    setCapaianKelas5List([]);
    setNilaiList([]);
    setDeepLearningList([]);
    setAiAnalisisList([]);
    setTemaList([]);
    setDbSizeBytes(0);
    setSelectedSiswaId(0);
    setInitError(null);
    setLoading(false);
    setMobileMenuOpen(false);
    setActiveTab('dashboard');
  }, []);

  const loadAuthStatus = useCallback(async () => {
    setAuthStatusLoading(true);
    setAuthStatusError(null);
    try {
      const status = await fetchAuthStatus();
      setAuthStatus(status);
    } catch (err) {
      setAuthStatusError(
        err instanceof Error ? err.message : 'Gagal memeriksa status akses admin.'
      );
    } finally {
      setAuthStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAuthStatus();
  }, [loadAuthStatus]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAuthUser(null);
      clearWorkspaceData();
      setSessionNotice('Sesi admin Anda telah berakhir. Silakan masuk kembali.');
      void loadAuthStatus();
    });
    return () => {
      setUnauthorizedHandler(null);
    };
  }, [clearWorkspaceData, loadAuthStatus]);

  useEffect(() => {
    if (!authUser) return;
    setLoading(true);
    void refreshData();
  }, [authUser, refreshData]);

  const handleLogout = useCallback(async () => {
    setLoggingOut(true);
    try {
      await logoutAdmin();
    } finally {
      setAuthUser(null);
      clearWorkspaceData();
      setSessionNotice(null);
      setLoggingOut(false);
      void loadAuthStatus();
    }
  }, [clearWorkspaceData, loadAuthStatus]);

  const activeSemester: SemesterNumber = sekolah?.semesterAktif === 2 ? 2 : 1;

  const effectiveSekolah: SekolahProfile | null = sekolah
    ? {
        ...sekolah,
        semesterAktif: activeSemester,
        semester: getSemesterLabel(activeSemester),
        tempatTanggalRaport:
          activeSemester === 2
            ? sekolah.tempatTanggalRaportSem2
            : sekolah.tempatTanggalRaport,
      }
    : null;

  const nilaiSemesterAktif = nilaiList.filter((n) => n.semester === activeSemester);
  const dlSemesterAktif = deepLearningList.filter((d) => d.semester === activeSemester);
  const aiSemesterAktif = aiAnalisisList.filter((a) => a.semester === activeSemester);
  const ekskulSemesterAktif = ekskulSiswaList.filter((e) => e.semester === activeSemester);

  const handleNavigate = (tab: ActiveTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const handleSwitchSemester = async (sem: SemesterNumber) => {
    if (sem === activeSemester) return;
    await setActiveSemester(sem);
    await refreshData();
  };

  const handleExportExcel = async () => {
    if (!effectiveSekolah) return;
    const { exportLegerExcel } = await import('./utils/exportService');
    exportLegerExcel({
      sekolah: effectiveSekolah,
      siswaList,
      mapel: mapelList,
      programKurikulum: programKurikulumList,
      ekskulSiswa: ekskulSemesterAktif,
      nilai: nilaiSemesterAktif,
      allNilai: nilaiList,
      deepLearning: dlSemesterAktif,
      aiAnalisis: aiSemesterAktif,
    });
  };

  const handleExportBatchPdf = async (paperOverride?: Partial<SekolahProfile>) => {
    if (!effectiveSekolah || siswaList.length === 0) return;
    const { exportRaportBatchPdf } = await import('./utils/exportService');
    await exportRaportBatchPdf({
      sekolah: paperOverride ? { ...effectiveSekolah, ...paperOverride } : effectiveSekolah,
      siswaList,
      mapel: mapelList,
      nilai: nilaiSemesterAktif,
      deepLearning: dlSemesterAktif,
      ekskulSiswa: ekskulSemesterAktif,
      aiAnalisis: aiSemesterAktif,
    });
  };

  const handleExportSinglePdf = async (siswa: Siswa, paperOverride?: Partial<SekolahProfile>) => {
    if (!effectiveSekolah) return;
    const { exportRaportSinglePdf } = await import('./utils/exportService');
    await exportRaportSinglePdf({
      sekolah: paperOverride ? { ...effectiveSekolah, ...paperOverride } : effectiveSekolah,
      siswa,
      mapel: mapelList,
      nilai: nilaiSemesterAktif,
      deepLearning: dlSemesterAktif.find((d) => d.siswaId === siswa.id),
      ekskulSiswa: ekskulSemesterAktif.filter((e) => e.siswaId === siswa.id),
      aiAnalisis: aiSemesterAktif.find((a) => a.siswaId === siswa.id),
      allSiswa: siswaList,
      allNilai: nilaiSemesterAktif,
    });
  };

  const handleDownloadSqlite = async () => {
    const bytes = await exportSqliteFile();
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const blob = new Blob([copy], { type: 'application/x-sqlite3' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const schoolSlug = (sekolah?.namaSekolah || 'kelas5')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 32);
    a.download = `raportku5_${schoolSlug || 'kelas5'}_${new Date().toISOString().slice(0, 10)}.sqlite`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUploadSqlite = async (file: File) => {
    const buffer = await file.arrayBuffer();
    const summary = await importSqliteFile(new Uint8Array(buffer));
    await refreshData();
    return summary;
  };

  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];

  if (!authUser) {
    return (
      <AdminLoginView
        status={authStatus}
        statusLoading={authStatusLoading}
        statusError={authStatusError}
        sessionNotice={sessionNotice}
        onRetryStatus={() => {
          void loadAuthStatus();
        }}
        onAuthenticated={(user) => {
          setSessionNotice(null);
          setAuthStatus({ configured: true, needsSetup: false, managedByEnv: user.managedByEnv });
          setAuthUser(user);
        }}
      />
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
        <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 text-center">
          <p className="text-sm font-semibold text-slate-900">Memuat Basis Data SQLite...</p>
          <p className="mt-1 text-xs text-slate-500">
            Menyiapkan ruang kerja Raport SD Kelas 5 Kurikulum Merdeka.
          </p>
        </div>
      </div>
    );
  }

  if (initError || !sekolah || !effectiveSekolah) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
        <div className="w-full max-w-md rounded-xl border border-rose-200 bg-white p-6">
          <h1 className="text-base font-semibold text-slate-900">Gagal Memuat Basis Data</h1>
          <p className="mt-2 text-sm text-rose-700">{initError || 'Data sekolah tidak ditemukan.'}</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              refreshData();
            }}
            className="mt-4 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            Coba Lagi
          </button>
        </div>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={sekolah.logoAplikasi || '/icon.svg'}
              alt="Logo RaportKu 5"
              referrerPolicy="no-referrer"
              className="h-7 w-7 shrink-0 rounded-md object-contain"
            />
            <span className="truncate text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
              RaportKu 5
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Tutup navigasi"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Pengalih Semester 1 (Ganjil) & Semester 2 (Genap) */}
        <div className="border-b border-slate-200 px-3 py-3">
          <div className="px-1 pb-1.5 text-[11px] font-medium text-slate-500">
            Semester Aktif · {sekolah.tahunAjaran}
          </div>
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
            {([1, 2] as const).map((sem) => (
              <button
                key={sem}
                type="button"
                onClick={() => handleSwitchSemester(sem)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeSemester === sem
                    ? 'btn-brand shadow-xs'
                    : 'text-slate-600 hover:bg-white hover:text-slate-900'
                }`}
              >
                {sem === 1 ? 'Sem 1 (Ganjil)' : 'Sem 2 (Genap)'}
              </button>
            ))}
          </div>
        </div>

        <nav className="space-y-6 p-3" aria-label="Menu Utama">
          <div className="space-y-0.5">
            {NAV_ITEMS.filter((i) => i.section === 'utama').map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'nav-brand-active font-semibold'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${isActive ? 'text-brand' : 'text-slate-400'}`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="border-t border-slate-200 pt-4">
            <div className="px-3 pb-1.5 text-xs font-medium text-slate-400">
              Tampilan & Sistem
            </div>
            <div className="space-y-0.5">
              {NAV_ITEMS.filter((i) => i.section === 'sistem').map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'nav-brand-active font-semibold'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${isActive ? 'text-brand' : 'text-slate-400'}`}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </nav>
      </div>

      <div className="space-y-3 border-t border-slate-200 p-4">
        <PWAInstallButton />
        <div className="flex items-start justify-between gap-2 text-xs text-slate-500">
          <div className="min-w-0">
            <div className="truncate font-medium text-slate-700">{sekolah.namaWaliKelas}</div>
            <div className="mt-0.5 truncate text-[11px] text-slate-500">
              Admin · {authUser.username}
            </div>
            <div className="mt-0.5 font-mono text-[11px] tabular-nums">
              SQLite Lokal · {(dbSizeBytes / 1024).toFixed(1)} KB
            </div>
          </div>
          <button
            type="button"
            disabled={loggingOut}
            onClick={() => {
              void handleLogout();
            }}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-teal-700 disabled:opacity-50 whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{loggingOut ? 'Keluar...' : 'Keluar'}</span>
          </button>
        </div>
      </div>
    </div>
  );

  const hasCustomImageBg =
    activeTema && (activeTema.bgTipe === 'preset' || activeTema.bgTipe === 'upload');

  return (
    <div
      className="relative min-h-screen text-slate-900 transition-colors"
      style={{
        backgroundColor:
          activeTema && activeTema.bgTipe === 'solid' ? activeTema.bgNilai : '#F8FAFC',
      }}
    >
      {/* Lapisan Latar Belakang Gambar Tema / Unggahan Guru */}
      {hasCustomImageBg && (
        <div className="no-print pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <img
            src={activeTema.bgNilai}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover transition-opacity duration-300"
            style={{
              opacity: activeTema.bgOpasitas / 100,
              filter: activeTema.bgBlur > 0 ? `blur(${activeTema.bgBlur}px)` : undefined,
              transform: activeTema.bgBlur > 0 ? 'scale(1.03)' : undefined,
            }}
          />
          <div className="absolute inset-0 bg-slate-50/45" />
        </div>
      )}

      {/* Sidebar Desktop */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200 bg-white/95 backdrop-blur-xs lg:block">
        {sidebarContent}
      </aside>

      {/* Sidebar Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[82vw] border-r border-slate-200 bg-white">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Wrapper */}
      <div className="relative z-10 flex min-h-screen flex-col lg:pl-64 print:pl-0">
        {/* Top Bar Contract (Breadcrumb + 1 Primary Action) */}
        <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white/92 px-4 backdrop-blur-xs sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka navigasi"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden text-slate-400 sm:inline whitespace-nowrap">
                Kelas 5 · {getSemesterLabel(activeSemester)}
              </span>
              <span className="hidden text-slate-300 sm:inline">/</span>
              <span className="truncate font-semibold text-slate-900">{activeNav.label}</span>
            </div>
          </div>

          <div className="flex items-center shrink-0">
            {activeTab !== 'nilai' ? (
              <button
                type="button"
                onClick={() => handleNavigate('nilai')}
                className="btn-brand rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                Input Nilai
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleNavigate('raport')}
                className="btn-brand rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                Pratinjau Raport
              </button>
            )}
          </div>
        </header>

        {/* Viewport Konten Utama */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8 sm:py-8 print:max-w-none print:p-0">
          <Suspense
            fallback={
              <div className="rounded-xl border border-slate-200 bg-white/90 p-8 text-center text-sm text-slate-500">
                Memuat halaman...
              </div>
            }
          >
          {activeTab === 'dashboard' && (
            <DashboardView
              sekolah={effectiveSekolah}
              siswa={siswaList}
              mapel={mapelList}
              nilai={nilaiSemesterAktif}
              deepLearning={dlSemesterAktif}
              aiAnalisis={aiSemesterAktif}
              onNavigate={handleNavigate}
              onExportExcel={handleExportExcel}
              onExportBatchPdf={handleExportBatchPdf}
              onSelectStudentForAi={(id) => {
                setSelectedSiswaId(id);
                handleNavigate('ai-analisis');
              }}
            />
          )}

          {activeTab === 'siswa' && (
            <SiswaCrudView
              sekolah={effectiveSekolah}
              activeSemester={activeSemester}
              siswaList={siswaList}
              mapelList={mapelList}
              nilaiList={nilaiSemesterAktif}
              allNilaiList={nilaiList}
              deepLearningList={dlSemesterAktif}
              ekskulSiswaList={ekskulSemesterAktif}
              onCreate={async (data) => {
                await createSiswa(data);
                await refreshData();
              }}
              onUpdate={async (data) => {
                await updateSiswa(data);
                await refreshData();
              }}
              onDelete={async (id) => {
                await deleteSiswa(id);
                await refreshData();
              }}
              onImportBatch={async (rows, mode) => {
                const res = await importSiswaBatch(rows, mode);
                await refreshData();
                return res;
              }}
              onUpdateAbsensiBatch={async (items) => {
                const count = await updateSiswaAbsensiBatch(items);
                await refreshData();
                return count;
              }}
              onUpdateCatatanBatch={async (items) => {
                const count = await updateSiswaCatatanBatch(items);
                await refreshData();
                return count;
              }}
            />
          )}

          {activeTab === 'mapel' && (
            <MapelCrudView
              mapelList={mapelList}
              programList={programKurikulumList}
              onCreate={async (data) => {
                await createMapel(data);
                await refreshData();
              }}
              onUpdate={async (data) => {
                await updateMapel(data);
                await refreshData();
              }}
              onDelete={async (id) => {
                await deleteMapel(id);
                await refreshData();
              }}
              onCreateProgram={async (data) => {
                await createProgramKurikulum(data);
                await refreshData();
              }}
              onUpdateProgram={async (data) => {
                await updateProgramKurikulum(data);
                await refreshData();
              }}
              onDeleteProgram={async (id) => {
                await deleteProgramKurikulum(id);
                await refreshData();
              }}
            />
          )}

          {activeTab === 'nilai' && (
            <InputNilaiView
              activeSemester={activeSemester}
              sekolahNama={effectiveSekolah.namaSekolah}
              tahunAjaran={effectiveSekolah.tahunAjaran}
              sekolahFase={sekolah.fase}
              siswaList={siswaList}
              mapelList={mapelList}
              programList={programKurikulumList}
              nilaiList={nilaiSemesterAktif}
              allNilaiList={nilaiList}
              capaianTemplates={capaianKelas5List}
              deepLearningList={dlSemesterAktif}
              ekskulSiswaList={ekskulSemesterAktif}
              selectedSiswaId={selectedSiswaId}
              onSelectSiswa={setSelectedSiswaId}
              onSaveNilai={async (input) => {
                await upsertNilai({ ...input, semester: activeSemester });
                await refreshData();
              }}
              onImportNilaiBatch={async (items) => {
                const res = await importNilaiBatch(items);
                await refreshData();
                return res;
              }}
              onDeleteNilai={async (siswaId, mapelId) => {
                await deleteNilai(siswaId, mapelId, activeSemester);
                await refreshData();
              }}
              onSaveDeepLearning={async (input) => {
                await upsertDeepLearning({ ...input, semester: activeSemester });
                await refreshData();
              }}
              onCreateEkskul={async (input) => {
                await createEkskulSiswa(input);
                await refreshData();
              }}
              onUpdateEkskul={async (input) => {
                await updateEkskulSiswa(input);
                await refreshData();
              }}
              onDeleteEkskul={async (id, siswaId, semester) => {
                await deleteEkskulSiswa(id, siswaId, semester);
                await refreshData();
              }}
              onUpdateAbsensiBatch={async (items) => {
                const count = await updateSiswaAbsensiBatch(items);
                await refreshData();
                return count;
              }}
              onUpdateCatatanBatch={async (items) => {
                const count = await updateSiswaCatatanBatch(items);
                await refreshData();
                return count;
              }}
            />
          )}

          {activeTab === 'capaian' && (
            <CapaianKompetensiView
              siswaList={siswaList}
              mapelList={mapelList}
              allNilaiList={nilaiList}
              capaianTemplates={capaianKelas5List}
              selectedSiswaId={selectedSiswaId}
              onSelectSiswa={setSelectedSiswaId}
              onSaveTemplate={async (input) => {
                await upsertCapaianKelas5(input);
                await refreshData();
              }}
              onSaveTemplateBatch={async (items) => {
                await upsertCapaianKelas5Batch(items);
                await refreshData();
              }}
              onSaveCapaianSiswaBatch={async (items) => {
                await upsertCapaianSiswaBatch(items);
                await refreshData();
              }}
              onExportExcel={async () => {
                const { exportCapaianKelas5Excel } = await import('./utils/exportService');
                exportCapaianKelas5Excel({
                  sekolah: effectiveSekolah,
                  siswaList,
                  mapel: mapelList,
                  capaianTemplates: capaianKelas5List,
                  allNilai: nilaiList,
                });
              }}
            />
          )}

          {activeTab === 'ai-analisis' && (
            <AiAnalisisView
              sekolah={effectiveSekolah}
              activeSemester={activeSemester}
              siswaList={siswaList}
              mapelList={mapelList}
              nilaiList={nilaiSemesterAktif}
              allNilaiList={nilaiList}
              deepLearningList={dlSemesterAktif}
              aiAnalisisList={aiSemesterAktif}
              selectedSiswaId={selectedSiswaId}
              onSelectSiswa={setSelectedSiswaId}
              onSaveAiAnalisis={async (data) => {
                await saveAiAnalisis({ ...data, semester: activeSemester });
                await refreshData();
              }}
              onApplyCatatanToSiswa={async (siswa, catatan) => {
                await updateSiswa({ ...siswa, catatanWaliKelas: catatan });
                await refreshData();
              }}
            />
          )}

          {activeTab === 'raport' && (
            <RaportPreviewView
              sekolah={effectiveSekolah}
              siswaList={siswaList}
              mapelList={mapelList}
              nilaiList={nilaiSemesterAktif}
              allNilaiList={nilaiList}
              deepLearningList={dlSemesterAktif}
              ekskulSiswaList={ekskulSemesterAktif}
              aiAnalisisList={aiSemesterAktif}
              selectedSiswaId={selectedSiswaId}
              onSelectSiswa={setSelectedSiswaId}
              onUpdatePaperSettings={async (patch) => {
                await updateSekolah({ ...sekolah, ...patch });
                await refreshData();
              }}
              onExportSinglePdf={handleExportSinglePdf}
              onExportBatchPdf={handleExportBatchPdf}
              onExportExcel={handleExportExcel}
            />
          )}

          {activeTab === 'tema' &&
            (activeTema ? (
              <TemaTampilanView
                temaList={temaList}
                activeTema={activeTema}
                onActivate={async (id) => {
                  await setActiveTema(id);
                  await refreshData();
                }}
                onCreate={async (data) => {
                  await createTema(data);
                  await refreshData();
                }}
                onUpdate={async (data) => {
                  await updateTema(data);
                  await refreshData();
                }}
                onDelete={async (id) => {
                  await deleteTema(id);
                  await refreshData();
                }}
              />
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
                Tema tampilan belum tersedia. Muat ulang aplikasi untuk memulihkan tema bawaan.
              </div>
            ))}

          {activeTab === 'android-kotlin' && <AndroidKotlinView />}

          {activeTab === 'pengaturan' && (
            <PengaturanView
              sekolah={sekolah}
              dbSizeBytes={dbSizeBytes}
              dbStats={{
                siswaCount: siswaList.length,
                mapelCount: mapelList.length,
                nilaiCount: nilaiList.length,
                capaianCount: capaianKelas5List.length,
              }}
              adminUser={authUser}
              onAdminUserChange={setAuthUser}
              onLogout={handleLogout}
              onUpdateSekolah={async (profile) => {
                await updateSekolah(profile);
                await refreshData();
              }}
              onDownloadSqlite={handleDownloadSqlite}
              onUploadSqlite={handleUploadSqlite}
              onResetDatabase={async (preserveSekolah) => {
                await resetDatabase(preserveSekolah);
                await refreshData();
              }}
            />
          )}
          </Suspense>
        </main>
      </div>

      <OfflineIndicator />
    </div>
  );
}
