import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  DeepLearningObservasi,
  EkstrakurikulerSiswaRecord,
  MataPelajaran,
  NilaiRecord,
  SekolahProfile,
  SemesterNumber,
  Siswa,
} from '../types/raport';
import {
  AbsensiBatchItem,
  CatatanBatchItem,
  SiswaImportMode,
} from '../db/sqliteService';
import {
  BulkAbsensiRandomModal,
  buildQuickRandomAbsensiBatch,
} from './BulkAbsensiRandomModal';
import { BulkCatatanWaliKelasModal } from './BulkCatatanWaliKelasModal';
import {
  generateBulkCatatanWaliKelas,
  generateSmartCatatanWaliKelas,
} from '../utils/catatanWaliKelasService';
import { computeRaportRankMap } from '../utils/rankUtils';
import {
  DapodikParseResult,
  downloadTemplateDapodikExcel,
  exportSiswaDapodikExcel,
  parseDapodikExcelFile,
} from '../utils/dapodikExcelService';

interface SiswaCrudViewProps {
  sekolah: SekolahProfile;
  activeSemester: SemesterNumber;
  siswaList: Siswa[];
  mapelList: MataPelajaran[];
  nilaiList: NilaiRecord[];
  allNilaiList?: NilaiRecord[];
  deepLearningList: DeepLearningObservasi[];
  ekskulSiswaList: EkstrakurikulerSiswaRecord[];
  onCreate: (data: Omit<Siswa, 'id'>) => Promise<void>;
  onUpdate: (data: Siswa) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
  onImportBatch: (
    rows: Omit<Siswa, 'id'>[],
    mode: SiswaImportMode
  ) => Promise<{ inserted: number; updated: number; total: number }>;
  onUpdateAbsensiBatch: (items: AbsensiBatchItem[]) => Promise<number>;
  onUpdateCatatanBatch: (items: CatatanBatchItem[]) => Promise<number>;
}

const EMPTY_FORM: Omit<Siswa, 'id'> = {
  nis: '',
  nisn: '',
  namaLengkap: '',
  jenisKelamin: 'L',
  tempatLahir: '',
  tanggalLahir: '2014-06-01',
  agama: 'Islam',
  namaOrangTua: '',
  alamat: '',
  sakit: 0,
  izin: 0,
  alpha: 0,
  ekstrakurikuler: 'Pramuka (Baik)',
  catatanWaliKelas: '',
  statusKenaikan: 'Naik ke Kelas VI (Enam)',
};

export const SiswaCrudView: React.FC<SiswaCrudViewProps> = ({
  sekolah,
  activeSemester,
  siswaList,
  mapelList,
  nilaiList,
  allNilaiList,
  deepLearningList,
  ekskulSiswaList,
  onCreate,
  onUpdate,
  onDelete,
  onImportBatch,
  onUpdateAbsensiBatch,
  onUpdateCatatanBatch,
}) => {
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState<'ALL' | 'L' | 'P'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<Omit<Siswa, 'id'>>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Siswa | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [absensiModalOpen, setAbsensiModalOpen] = useState(false);
  const [quickRandomizing, setQuickRandomizing] = useState(false);
  const [catatanModalOpen, setCatatanModalOpen] = useState(false);
  const [quickGeneratingCatatan, setQuickGeneratingCatatan] = useState(false);

  // State Impor / Ekspor Excel Format Dapodik
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [parsedDapodik, setParsedDapodik] = useState<DapodikParseResult | null>(null);
  const [importFileName, setImportFileName] = useState('');
  const [selectedRombel, setSelectedRombel] = useState<string>('ALL');
  const [importMode, setImportMode] = useState<SiswaImportMode>('upsert');
  const [parsingExcel, setParsingExcel] = useState(false);
  const [importingExcel, setImportingExcel] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [toastNotice, setToastNotice] = useState<string | null>(null);
  const excelInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return siswaList.filter((s) => {
      if (genderFilter !== 'ALL' && s.jenisKelamin !== genderFilter) return false;
      if (!q) return true;
      return (
        s.namaLengkap.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        s.nisn.toLowerCase().includes(q) ||
        s.namaOrangTua.toLowerCase().includes(q)
      );
    });
  }, [siswaList, search, genderFilter]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEdit = (siswa: Siswa) => {
    setEditingId(siswa.id);
    const { id: _id, ...rest } = siswa;
    setForm(rest);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.namaLengkap.trim() || !form.nis.trim()) {
      setErrorMsg('Nama lengkap dan NIS wajib diisi.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      if (editingId !== null) {
        await onUpdate({ id: editingId, ...form });
      } else {
        await onCreate(form);
      }
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan data siswa.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const targetName = deleteTarget.namaLengkap;
      await onDelete(deleteTarget.id);
      setDeleteTarget(null);
      showToast(`Profil siswa ${targetName} berhasil dihapus.`);
    } catch (err) {
      setDeleteTarget(null);
      setImportError(err instanceof Error ? err.message : 'Gagal menghapus profil siswa.');
    } finally {
      setDeleting(false);
    }
  };

  const existingNisnSet = useMemo(
    () => new Set(siswaList.map((s) => s.nisn.trim()).filter(Boolean)),
    [siswaList]
  );
  const existingNisSet = useMemo(
    () => new Set(siswaList.map((s) => s.nis.trim()).filter(Boolean)),
    [siswaList]
  );

  const importPreviewRows = useMemo(() => {
    if (!parsedDapodik) return [];
    if (selectedRombel === 'ALL') return parsedDapodik.rows;
    return parsedDapodik.rows.filter((r) => r.rombel === selectedRombel);
  }, [parsedDapodik, selectedRombel]);

  const showToast = (msg: string) => {
    setToastNotice(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastNotice(null);
      toastTimerRef.current = null;
    }, 4000);
  };

  const openImportModal = () => {
    setImportError(null);
    setImportModalOpen(true);
  };

  const handleExcelFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsingExcel(true);
    setImportError(null);
    setImportFileName(file.name);
    try {
      const result = await parseDapodikExcelFile(file);
      setParsedDapodik(result);
      // Otomatis pilih rombel Kelas 5 jika tersedia di file Dapodik multi-rombel
      if (result.rombels.length > 1) {
        const kelas5Match = result.rombels.find((rm) =>
          /\b(5|v)\b|kelas\s*5|kelas\s*v/i.test(rm)
        );
        setSelectedRombel(kelas5Match ?? 'ALL');
      } else {
        setSelectedRombel('ALL');
      }
      setImportModalOpen(true);
    } catch (err) {
      setParsedDapodik(null);
      setImportError(
        err instanceof Error
          ? err.message
          : 'Gagal membaca berkas Excel Dapodik. Pastikan format file valid (.xlsx / .xls / .csv).'
      );
      setImportModalOpen(true);
    } finally {
      setParsingExcel(false);
      e.target.value = '';
    }
  };

  const handleConfirmImport = async () => {
    if (importPreviewRows.length === 0) return;
    setImportingExcel(true);
    setImportError(null);
    try {
      const summary = await onImportBatch(
        importPreviewRows.map((r) => r.data),
        importMode
      );
      setImportModalOpen(false);
      setParsedDapodik(null);
      setImportFileName('');
      const parts: string[] = [];
      if (summary.inserted > 0) parts.push(`${summary.inserted} siswa baru ditambahkan`);
      if (summary.updated > 0) parts.push(`${summary.updated} siswa diperbarui`);
      showToast(
        `Impor Excel Dapodik berhasil (${summary.total} siswa: ${parts.join(', ') || 'selesai'}).`
      );
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Gagal menyimpan data impor ke SQLite.');
    } finally {
      setImportingExcel(false);
    }
  };

  const handleExportDapodik = () => {
    exportSiswaDapodikExcel(siswaList, sekolah);
    showToast(`Data ${siswaList.length} siswa diekspor ke Excel format Dapodik.`);
  };

  return (
    <div className="space-y-6">
      {/* Header & Action */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Profil Siswa Kelas 5
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Kelola biodata peserta didik, impor/ekspor Excel format Aplikasi Dapodik, kehadiran, dan catatan wali kelas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-teal-600 bg-teal-50/80 overflow-hidden shrink-0">
            <button
              type="button"
              disabled={siswaList.length === 0 || quickRandomizing}
              onClick={async () => {
                setQuickRandomizing(true);
                try {
                  const items = buildQuickRandomAbsensiBatch(siswaList);
                  const count = await onUpdateAbsensiBatch(items);
                  showToast(
                    `Berhasil! Absensi random (Sakit, Izin, Alpha) untuk ${count} siswa langsung diisi & tersimpan.`
                  );
                } finally {
                  setQuickRandomizing(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100 disabled:opacity-50 whitespace-nowrap"
            >
              <Shuffle className="h-3.5 w-3.5 text-teal-700" />
              <span>
                {quickRandomizing ? 'Mengisi...' : '1-Klik Isi Absensi Random'}
              </span>
            </button>
            <button
              type="button"
              disabled={siswaList.length === 0 || quickRandomizing}
              onClick={() => setAbsensiModalOpen(true)}
              title="Atur rentang angka acak & pratinjau manual"
              aria-label="Atur rentang absensi random"
              className="border-l border-teal-300 px-2.5 py-2.5 text-teal-700 transition-colors hover:bg-teal-100 disabled:opacity-50"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="inline-flex items-center rounded-lg border border-indigo-600 bg-indigo-50/80 overflow-hidden shrink-0">
            <button
              type="button"
              disabled={siswaList.length === 0 || quickGeneratingCatatan}
              onClick={async () => {
                setQuickGeneratingCatatan(true);
                try {
                  const items = generateBulkCatatanWaliKelas({
                    siswaList,
                    activeSemester,
                    mapelList,
                    nilaiList,
                    allNilaiList,
                    deepLearningList,
                    ekskulSiswaList,
                  });
                  const count = await onUpdateCatatanBatch(items);
                  showToast(
                    `Berhasil! Catatan wali kelas otomatis (menyebut nama masing-masing siswa) untuk ${count} siswa langsung dibuat & tersimpan.`
                  );
                } finally {
                  setQuickGeneratingCatatan(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-indigo-800 transition-colors hover:bg-indigo-100 disabled:opacity-50 whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5 text-indigo-700" />
              <span>
                {quickGeneratingCatatan ? 'Menyusun...' : '1-Klik Catatan Wali Kelas'}
              </span>
            </button>
            <button
              type="button"
              disabled={siswaList.length === 0 || quickGeneratingCatatan}
              onClick={() => setCatatanModalOpen(true)}
              title="Atur gaya bahasa, nama siswa, Gemini AI & pratinjau catatan"
              aria-label="Atur catatan wali kelas otomatis"
              className="border-l border-indigo-300 px-2.5 py-2.5 text-indigo-700 transition-colors hover:bg-indigo-100 disabled:opacity-50"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={openImportModal}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5 text-teal-700" />
            <span>Impor Excel Dapodik</span>
          </button>

          <button
            type="button"
            onClick={handleExportDapodik}
            disabled={siswaList.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
            <span>Ekspor Excel Dapodik</span>
          </button>

          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Siswa</span>
          </button>
        </div>
      </div>

      {toastNotice && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          <Check className="h-4 w-4 text-emerald-700 shrink-0" />
          <span>{toastNotice}</span>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama siswa, NIS, NISN, atau wali..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start">
          {(['ALL', 'L', 'P'] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGenderFilter(g)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                genderFilter === g
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {g === 'ALL' ? `Semua (${siswaList.length})` : g === 'L' ? 'Laki-laki' : 'Perempuan'}
            </button>
          ))}
        </div>
      </div>

      {/* Tabel Data Siswa */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="px-5 py-3">NIS / NISN</th>
                <th className="px-4 py-3">Nama Peserta Didik</th>
                <th className="px-4 py-3">L/P · Agama</th>
                <th className="px-4 py-3">Orang Tua / Wali</th>
                <th className="px-4 py-3 text-right">S / I / A</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center">
                    <p className="text-sm font-medium text-slate-700">Tidak ada data siswa ditemukan.</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Ubah kata kunci pencarian atau tambahkan siswa baru.
                    </p>
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-600 tabular-nums">
                      <div className="font-semibold text-slate-900">{s.nis}</div>
                      <div>{s.nisn}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-slate-900">{s.namaLengkap}</div>
                      <div className="text-xs text-slate-500">
                        {s.tempatLahir}, {s.tanggalLahir}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {s.jenisKelamin === 'L' ? 'Laki-laki' : 'Perempuan'} · {s.agama}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="text-sm text-slate-800">{s.namaOrangTua}</div>
                      <div className="max-w-xs truncate text-xs text-slate-500">{s.ekstrakurikuler || '-'}</div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                      {s.sakit} / {s.izin} / {s.alpha}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(s)}
                          aria-label={`Ubah ${s.namaLengkap}`}
                          className="rounded-lg border border-slate-200 p-2 text-slate-600 transition-colors hover:border-teal-600 hover:text-teal-700"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(s)}
                          aria-label={`Hapus ${s.namaLengkap}`}
                          className="rounded-lg border border-slate-200 p-2 text-slate-600 transition-colors hover:border-rose-600 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Tambah / Edit Siswa */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                {editingId !== null ? 'Ubah Profil Siswa' : 'Tambah Siswa Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              {errorMsg && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Nama Lengkap *</label>
                  <input
                    type="text"
                    required
                    value={form.namaLengkap}
                    onChange={(e) => setForm({ ...form, namaLengkap: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">NIS *</label>
                    <input
                      type="text"
                      required
                      value={form.nis}
                      onChange={(e) => setForm({ ...form, nis: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">NISN</label>
                    <input
                      type="text"
                      value={form.nisn}
                      onChange={(e) => setForm({ ...form, nisn: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Jenis Kelamin</label>
                  <select
                    value={form.jenisKelamin}
                    onChange={(e) =>
                      setForm({ ...form, jenisKelamin: e.target.value === 'P' ? 'P' : 'L' })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  >
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Tempat Lahir</label>
                  <input
                    type="text"
                    value={form.tempatLahir}
                    onChange={(e) => setForm({ ...form, tempatLahir: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Tanggal Lahir</label>
                  <input
                    type="date"
                    value={form.tanggalLahir}
                    onChange={(e) => setForm({ ...form, tanggalLahir: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Agama</label>
                  <select
                    value={form.agama}
                    onChange={(e) => setForm({ ...form, agama: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  >
                    {['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu'].map((ag) => (
                      <option key={ag} value={ag}>
                        {ag}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Nama Orang Tua / Wali</label>
                  <input
                    type="text"
                    value={form.namaOrangTua}
                    onChange={(e) => setForm({ ...form, namaOrangTua: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Alamat</label>
                <input
                  type="text"
                  value={form.alamat}
                  onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Sakit (hari)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.sakit}
                    onChange={(e) => setForm({ ...form, sakit: Math.max(0, Number(e.target.value)) })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Izin (hari)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.izin}
                    onChange={(e) => setForm({ ...form, izin: Math.max(0, Number(e.target.value)) })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Alpha (hari)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.alpha}
                    onChange={(e) => setForm({ ...form, alpha: Math.max(0, Number(e.target.value)) })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Ekstrakurikuler</label>
                <input
                  type="text"
                  value={form.ekstrakurikuler}
                  onChange={(e) => setForm({ ...form, ekstrakurikuler: e.target.value })}
                  placeholder="Contoh: Pramuka (Sangat Baik), Klub Sains (Baik)"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Keputusan Kenaikan Kelas (Khusus Raport Semester 2)
                </label>
                <select
                  value={form.statusKenaikan || 'Naik ke Kelas VI (Enam)'}
                  onChange={(e) => setForm({ ...form, statusKenaikan: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                >
                  <option value="Naik ke Kelas VI (Enam)">Naik ke Kelas VI (Enam)</option>
                  <option value="Tinggal di Kelas V (Lima)">Tinggal di Kelas V (Lima)</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Catatan Wali Kelas
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const tempSiswa: Siswa = {
                        id: editingId ?? 0,
                        ...form,
                      };
                      const rankMap = computeRaportRankMap(siswaList, mapelList, nilaiList);
                      const note = generateSmartCatatanWaliKelas({
                        siswa: tempSiswa,
                        activeSemester,
                        mapelList,
                        nilaiList,
                        allNilaiList,
                        deepLearning: deepLearningList.find((d) => d.siswaId === tempSiswa.id),
                        ekskulSiswa: ekskulSiswaList.filter((e) => e.siswaId === tempSiswa.id),
                        rankInfo: rankMap.get(tempSiswa.id),
                      });
                      setForm({ ...form, catatanWaliKelas: note });
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:text-teal-800"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>Buat Otomatis (Sebut Nama)</span>
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={form.catatanWaliKelas}
                  onChange={(e) => setForm({ ...form, catatanWaliKelas: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Data'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Impor Excel Format Dapodik */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Impor Data Siswa dari Excel Format Dapodik
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Mendukung langsung file ekspor <strong>Daftar Peserta Didik</strong> asli Aplikasi Dapodik (.xlsx / .xls / .csv) termasuk header gabungan 2 baris (Data Ayah, Data Ibu, Data Wali, Rombel Saat Ini).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              {/* Baris Pilih File & Unduh Template */}
              <div className="flex flex-col gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-slate-800">
                    {importFileName
                      ? `Berkas dipilih: ${importFileName}`
                      : 'Pilih file Excel hasil unduhan Daftar Peserta Didik dari Dapodik'}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Kolom terbaca otomatis: Nama, NIPD/NIS, JK (L/P), NISN, Tempat &amp; Tanggal Lahir, Agama, Alamat (RT/RW/Kel/Kec), Nama Ayah/Ibu/Wali, dan Rombel Saat Ini.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={parsingExcel}
                    onClick={() => excelInputRef.current?.click()}
                    className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>
                      {parsingExcel
                        ? 'Membaca...'
                        : parsedDapodik
                        ? 'Pilih File Lain'
                        : 'Pilih File Excel'}
                    </span>
                  </button>
                  <input
                    ref={excelInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleExcelFileChange}
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={() => downloadTemplateDapodikExcel(sekolah)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5 text-teal-700" />
                    <span>Unduh Template Dapodik</span>
                  </button>
                </div>
              </div>

              {importError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
                  {importError}
                </div>
              )}

              {parsedDapodik && (
                <>
                  {/* Pengaturan Filter Rombel & Mode Impor */}
                  <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Filter Rombel Saat Ini
                      </label>
                      <select
                        value={selectedRombel}
                        onChange={(e) => setSelectedRombel(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                      >
                        <option value="ALL">
                          Semua Rombel ({parsedDapodik.rows.length} siswa)
                        </option>
                        {parsedDapodik.rombels.map((rm) => {
                          const count = parsedDapodik.rows.filter((r) => r.rombel === rm).length;
                          return (
                            <option key={rm} value={rm}>
                              {rm} ({count} siswa)
                            </option>
                          );
                        })}
                      </select>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Terdeteksi:{' '}
                        {parsedDapodik.detectedFormat === 'dapodik-2row'
                          ? 'Format Asli Dapodik (Header 2 Baris)'
                          : 'Format Tabel Dapodik'}{' '}
                        · Sheet &ldquo;{parsedDapodik.sheetName}&rdquo;
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Mode Penyimpanan ke SQLite
                      </label>
                      <select
                        value={importMode}
                        onChange={(e) => setImportMode(e.target.value as SiswaImportMode)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                      >
                        <option value="upsert">
                          Perbarui jika NISN/NIPD sama, tambah jika baru (Disarankan)
                        </option>
                        <option value="append">Tambahkan semua sebagai siswa baru</option>
                        <option value="replace">
                          Ganti seluruh daftar siswa dengan data Excel ini
                        </option>
                      </select>
                      {importMode === 'replace' && (
                        <p className="mt-1 text-[11px] font-medium text-rose-700">
                          Perhatian: Data siswa beserta nilai yang ada saat ini akan dihapus dan diganti dengan data impor.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Tabel Pratinjau */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-800">
                        Pratinjau Data Siap Impor ({importPreviewRows.length} siswa)
                      </span>
                      <span className="text-slate-500">
                        Menampilkan maksimal 50 baris pertama pada pratinjau
                      </span>
                    </div>

                    <div className="max-h-72 overflow-auto rounded-xl border border-slate-200">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead className="sticky top-0 bg-slate-50 text-slate-600">
                          <tr className="border-b border-slate-200">
                            <th className="px-3 py-2">No</th>
                            <th className="px-3 py-2">NIPD / NISN</th>
                            <th className="px-3 py-2">Nama Peserta Didik</th>
                            <th className="px-3 py-2">L/P · Agama</th>
                            <th className="px-3 py-2">Orang Tua / Wali</th>
                            <th className="px-3 py-2">Rombel</th>
                            <th className="px-3 py-2 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 bg-white">
                          {importPreviewRows.slice(0, 50).map((item, idx) => {
                            const isMatch =
                              importMode === 'upsert' &&
                              ((item.data.nisn && existingNisnSet.has(item.data.nisn.trim())) ||
                                (item.data.nis && existingNisSet.has(item.data.nis.trim())));
                            return (
                              <tr key={`${item.rowNumber}-${idx}`} className="hover:bg-slate-50/70">
                                <td className="px-3 py-2 font-mono text-slate-500 tabular-nums">
                                  {idx + 1}
                                </td>
                                <td className="px-3 py-2 font-mono tabular-nums">
                                  <div className="font-semibold text-slate-900">
                                    {item.data.nis}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {item.data.nisn || '-'}
                                  </div>
                                </td>
                                <td className="px-3 py-2">
                                  <div className="font-medium text-slate-900">
                                    {item.data.namaLengkap}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {item.data.tempatLahir || '-'}, {item.data.tanggalLahir}
                                  </div>
                                </td>
                                <td className="px-3 py-2 text-slate-700">
                                  {item.data.jenisKelamin} · {item.data.agama}
                                </td>
                                <td className="px-3 py-2 text-slate-700">
                                  <div>{item.data.namaOrangTua}</div>
                                  <div className="max-w-[180px] truncate text-[11px] text-slate-500">
                                    {item.data.alamat || '-'}
                                  </div>
                                </td>
                                <td className="px-3 py-2 text-slate-600">{item.rombel || '-'}</td>
                                <td className="px-3 py-2 text-right">
                                  <span
                                    className={`inline-block rounded px-2 py-0.5 text-[11px] font-semibold ${
                                      isMatch
                                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                        : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                    }`}
                                  >
                                    {isMatch ? 'Perbarui' : 'Baru'}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-6 py-4">
              <span className="text-xs text-slate-500">
                {parsedDapodik
                  ? `${importPreviewRows.length} siswa siap disimpan ke SQLite lokal.`
                  : 'Belum ada file Excel yang dimuat.'}
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setImportModalOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  disabled={importingExcel || importPreviewRows.length === 0}
                  onClick={handleConfirmImport}
                  className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>
                    {importingExcel
                      ? 'Mengimpor...'
                      : `Impor ${importPreviewRows.length} Siswa ke SQLite`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="text-base font-semibold text-slate-900">Hapus Profil Siswa?</h3>
            <p className="mt-2 text-sm text-slate-600">
              Data siswa <strong>{deleteTarget.namaLengkap}</strong> beserta seluruh nilai dan catatan
              observasi Deep Learning terkait akan dihapus dari SQLite lokal.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDelete}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {deleting ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Isi Absensi Acak Massal */}
      <BulkAbsensiRandomModal
        open={absensiModalOpen}
        siswaList={siswaList}
        onClose={() => setAbsensiModalOpen(false)}
        onSaveBatch={onUpdateAbsensiBatch}
        onSaved={(count) =>
          showToast(`Absensi acak (Sakit, Izin, Alpha) untuk ${count} siswa berhasil disimpan ke SQLite.`)
        }
      />

      {/* Modal Catatan Wali Kelas Otomatis Massal */}
      <BulkCatatanWaliKelasModal
        open={catatanModalOpen}
        activeSemester={activeSemester}
        siswaList={siswaList}
        mapelList={mapelList}
        nilaiList={nilaiList}
        allNilaiList={allNilaiList}
        deepLearningList={deepLearningList}
        ekskulSiswaList={ekskulSiswaList}
        onClose={() => setCatatanModalOpen(false)}
        onSaveBatch={onUpdateCatatanBatch}
        onSaved={(count) =>
          showToast(`Catatan wali kelas otomatis untuk ${count} siswa berhasil disimpan ke SQLite.`)
        }
      />
    </div>
  );
};
