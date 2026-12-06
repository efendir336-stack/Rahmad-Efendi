import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Image as ImageIcon,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { TemaTampilan } from '../types/raport';

interface TemaTampilanViewProps {
  temaList: TemaTampilan[];
  activeTema: TemaTampilan;
  onActivate: (id: number) => Promise<void>;
  onCreate: (data: Omit<TemaTampilan, 'id'>) => Promise<void>;
  onUpdate: (data: TemaTampilan) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}

const ACCENT_PALETTES = [
  { nama: 'Teal Merdeka', utama: '#0F766E', gelap: '#115E59', lembut: '#F0FDFA' },
  { nama: 'Zamrud Kelas', utama: '#047857', gelap: '#065F46', lembut: '#ECFDF5' },
  { nama: 'Biru Sains', utama: '#0369A1', gelap: '#075985', lembut: '#F0F9FF' },
  { nama: 'Indigo Literasi', utama: '#4338CA', gelap: '#3730A3', lembut: '#EEF2FF' },
  { nama: 'Soga Nusantara', utama: '#B45309', gelap: '#92400E', lembut: '#FFFBEB' },
  { nama: 'Merah Pramuka', utama: '#BE123C', gelap: '#9F1239', lembut: '#FFF1F2' },
];

const KATEGORI_OPTIONS = [
  'Kurikulum Merdeka',
  'Lingkungan Belajar',
  'Sains & Numerasi',
  'Literasi Sekolah',
  'Kearifan Lokal',
  'Hari Besar & Kegiatan',
  'Tema Kelas Kustom',
];

function darkenHex(hex: string, factor = 0.82): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#115E59';
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * factor));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * factor));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * factor));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b
    .toString(16)
    .padStart(2, '0')}`;
}

function lightenHex(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#F0FDFA';
  const r = Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * 0.1 + 255 * 0.9));
  const g = Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * 0.1 + 255 * 0.9));
  const b = Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * 0.1 + 255 * 0.9));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b
    .toString(16)
    .padStart(2, '0')}`;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak didukung.'));
      img.onload = () => {
        const maxWidth = 1600;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Gagal memproses kanvas gambar.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const TemaTampilanView: React.FC<TemaTampilanViewProps> = ({
  temaList,
  activeTema,
  onActivate,
  onCreate,
  onUpdate,
  onDelete,
}) => {
  const [filterScope, setFilterScope] = useState<'ALL' | 'BAWAAN' | 'KUSTOM'>('ALL');
  const [toast, setToast] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadingQuick, setUploadingQuick] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTema, setEditingTema] = useState<TemaTampilan | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TemaTampilan | null>(null);
  const [savingForm, setSavingForm] = useState(false);

  const [form, setForm] = useState<Omit<TemaTampilan, 'id'>>({
    nama: '',
    kategori: 'Tema Kelas Kustom',
    deskripsi: '',
    aksenUtama: '#0F766E',
    aksenGelap: '#115E59',
    aksenLembut: '#F0FDFA',
    bgTipe: 'solid',
    bgNilai: '#F8FAFC',
    bgOpasitas: 32,
    bgBlur: 0,
    isBawaan: false,
    isAktif: true,
  });

  const quickUploadRef = useRef<HTMLInputElement | null>(null);
  const modalUploadRef = useRef<HTMLInputElement | null>(null);

  const presetImages = useMemo(
    () =>
      temaList
        .filter((t) => t.bgTipe === 'preset')
        .map((t) => ({ nama: t.nama, src: t.bgNilai })),
    [temaList]
  );

  const filteredTemas = useMemo(() => {
    return temaList.filter((t) => {
      if (filterScope === 'BAWAAN') return t.isBawaan;
      if (filterScope === 'KUSTOM') return !t.isBawaan;
      return true;
    });
  }, [temaList, filterScope]);

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  };

  const handleQuickBackgroundUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Silakan pilih berkas gambar (JPG, PNG, atau WebP).');
      return;
    }
    setUploadError(null);
    setUploadingQuick(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      await onUpdate({
        ...activeTema,
        bgTipe: 'upload',
        bgNilai: dataUrl,
        bgOpasitas: activeTema.bgTipe === 'solid' ? 30 : activeTema.bgOpasitas,
        isAktif: true,
      });
      showNotice(`Gambar latar "${file.name}" berhasil diterapkan ke tema aktif dan disimpan di SQLite.`);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Gagal mengunggah gambar latar.');
    } finally {
      setUploadingQuick(false);
      e.target.value = '';
    }
  };

  const handleQuickResetToSolid = async () => {
    await onUpdate({
      ...activeTema,
      bgTipe: 'solid',
      bgNilai: '#F8FAFC',
      bgOpasitas: 100,
      bgBlur: 0,
      isAktif: true,
    });
    showNotice('Latar belakang tema aktif dikembalikan ke warna polos bersih.');
  };

  const handleSliderUpdate = async (patch: Partial<TemaTampilan>) => {
    await onUpdate({
      ...activeTema,
      ...patch,
      isAktif: true,
    });
  };

  const openCreateModal = () => {
    setEditingTema(null);
    setForm({
      nama: '',
      kategori: 'Tema Kelas Kustom',
      deskripsi: '',
      aksenUtama: '#0F766E',
      aksenGelap: '#115E59',
      aksenLembut: '#F0FDFA',
      bgTipe: 'preset',
      bgNilai: presetImages[0]?.src ?? '#F8FAFC',
      bgOpasitas: 32,
      bgBlur: 0,
      isBawaan: false,
      isAktif: true,
    });
    setUploadError(null);
    setModalOpen(true);
  };

  const openEditModal = (tema: TemaTampilan) => {
    setEditingTema(tema);
    const { id: _id, ...rest } = tema;
    setForm(rest);
    setUploadError(null);
    setModalOpen(true);
  };

  const handleModalImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Silakan pilih berkas gambar (JPG, PNG, atau WebP).');
      return;
    }
    setUploadError(null);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setForm((prev) => ({
        ...prev,
        bgTipe: 'upload',
        bgNilai: dataUrl,
        bgOpasitas: prev.bgTipe === 'solid' ? 32 : prev.bgOpasitas,
      }));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Gagal memproses gambar.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nama.trim()) return;
    setSavingForm(true);
    try {
      if (editingTema) {
        await onUpdate({ id: editingTema.id, ...form });
        showNotice(`Tema "${form.nama}" berhasil diperbarui.`);
      } else {
        await onCreate({ ...form, isBawaan: false });
        showNotice(`Tema pendidikan "${form.nama}" berhasil ditambahkan dan diaktifkan.`);
      }
      setModalOpen(false);
    } finally {
      setSavingForm(false);
    }
  };

  const isImageBg = activeTema.bgTipe === 'preset' || activeTema.bgTipe === 'upload';

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Tema Pendidikan & Latar Belakang
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Pilih tema pendidikan bawaan, unggah gambar latar belakang sendiri, atau buat tema kelas baru yang tersimpan otomatis di SQLite lokal.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="btn-brand inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Tema Baru</span>
        </button>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs font-medium text-slate-800">
          <Check className="h-4 w-4 text-brand shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {uploadError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {uploadError}
        </div>
      )}

      {/* Panel Kontrol Cepat Latar Belakang & Tema Aktif */}
      <section className="rounded-xl border border-slate-200 bg-white/95 p-6 backdrop-blur-xs">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Pratinjau Visual Latar Aktif */}
          <div className="lg:col-span-5">
            <div className="relative h-48 w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
              {isImageBg ? (
                <img
                  src={activeTema.bgNilai}
                  alt={`Pratinjau latar ${activeTema.nama}`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                  style={{
                    opacity: activeTema.bgOpasitas / 100,
                    filter: activeTema.bgBlur > 0 ? `blur(${activeTema.bgBlur}px)` : undefined,
                  }}
                />
              ) : (
                <div
                  className="h-full w-full"
                  style={{ backgroundColor: activeTema.bgNilai || '#F8FAFC' }}
                />
              )}

              {/* Mini Mockup Kartu di atas latar untuk memeriksa kontras */}
              <div className="absolute inset-4 flex flex-col justify-between rounded-lg border border-slate-200/90 bg-white/92 p-4 backdrop-blur-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 truncate">{activeTema.nama}</span>
                  <span
                    className="h-3.5 w-3.5 rounded-full shrink-0"
                    style={{ backgroundColor: activeTema.aksenUtama }}
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="h-2 w-2/3 rounded bg-slate-200" />
                  <div className="h-2 w-1/2 rounded bg-slate-200" />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>{activeTema.kategori}</span>
                  <span className="font-semibold" style={{ color: activeTema.aksenUtama }}>
                    Aktif Sekarang
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Kontrol Upload & Slider Keterbacaan */}
          <div className="flex flex-col justify-between space-y-5 lg:col-span-7">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>Tema Aktif</span>
                <span aria-hidden="true">·</span>
                <span>{activeTema.kategori}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {activeTema.bgTipe === 'upload'
                    ? 'Gambar Unggahan'
                    : activeTema.bgTipe === 'preset'
                    ? 'Latar Pendidikan'
                    : 'Warna Polos'}
                </span>
              </div>
              <h2 className="mt-1 text-lg font-bold text-slate-900">{activeTema.nama}</h2>
              <p className="mt-1 text-sm text-slate-600">{activeTema.deskripsi}</p>
            </div>

            {/* Tombol Upload Cepat */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={uploadingQuick}
                onClick={() => quickUploadRef.current?.click()}
                className="btn-brand inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{uploadingQuick ? 'Memproses Gambar...' : 'Unggah Gambar Background'}</span>
              </button>
              <input
                ref={quickUploadRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleQuickBackgroundUpload}
                className="hidden"
              />

              {isImageBg && (
                <button
                  type="button"
                  onClick={handleQuickResetToSolid}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Gunakan Latar Polos</span>
                </button>
              )}
            </div>

            {/* Slider Opasitas & Blur bila latar berupa gambar */}
            {isImageBg && (
              <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="opacity-slider" className="font-semibold text-slate-700">
                      Kejelasan Gambar Latar
                    </label>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {activeTema.bgOpasitas}%
                    </span>
                  </div>
                  <input
                    id="opacity-slider"
                    type="range"
                    min={10}
                    max={80}
                    step={2}
                    value={activeTema.bgOpasitas}
                    onChange={(e) => handleSliderUpdate({ bgOpasitas: Number(e.target.value) })}
                    className="mt-2 w-full accent-teal-700"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="blur-slider" className="font-semibold text-slate-700">
                      Efek Buram (Blur)
                    </label>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {activeTema.bgBlur} px
                    </span>
                  </div>
                  <input
                    id="blur-slider"
                    type="range"
                    min={0}
                    max={10}
                    step={1}
                    value={activeTema.bgBlur}
                    onChange={(e) => handleSliderUpdate({ bgBlur: Number(e.target.value) })}
                    className="mt-2 w-full accent-teal-700"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Galeri Tema Pendidikan */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Koleksi Tema Pendidikan</h2>
            <p className="text-xs text-slate-500">
              Ganti suasana ruang kerja raport sesuai mata pelajaran, kegiatan sekolah, atau preferensi guru.
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start">
            {(
              [
                ['ALL', `Semua (${temaList.length})`],
                ['BAWAAN', 'Tema Bawaan'],
                ['KUSTOM', `Tema Kustom (${temaList.filter((t) => !t.isBawaan).length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilterScope(key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  filterScope === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredTemas.map((tema) => {
            const hasImage = tema.bgTipe === 'preset' || tema.bgTipe === 'upload';
            return (
              <div
                key={tema.id}
                className={`flex flex-col overflow-hidden rounded-xl border bg-white/95 backdrop-blur-xs transition-colors ${
                  tema.isAktif ? 'border-slate-900 ring-1 ring-slate-900' : 'border-slate-200'
                }`}
              >
                {/* Thumbnail Latar */}
                <div className="relative h-36 w-full overflow-hidden border-b border-slate-100 bg-slate-100">
                  {hasImage ? (
                    <img
                      src={tema.bgNilai}
                      alt={tema.nama}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div
                      className="flex h-full w-full items-center justify-center"
                      style={{ backgroundColor: tema.bgNilai }}
                    >
                      <Palette className="h-7 w-7 text-slate-300" />
                    </div>
                  )}
                  {/* Bar warna aksen bawah tipis */}
                  <div
                    className="absolute inset-x-0 bottom-0 h-1.5"
                    style={{ backgroundColor: tema.aksenUtama }}
                  />
                </div>

                {/* Konten Kartu */}
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span>{tema.kategori}</span>
                      <span className="font-mono text-[11px]">
                        {tema.isBawaan ? 'Bawaan' : 'Kustom'}
                      </span>
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-slate-900">{tema.nama}</h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
                      {tema.deskripsi || 'Tema tampilan kustom untuk ruang kerja raport kelas 5.'}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    {tema.isAktif ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand">
                        <Check className="h-3.5 w-3.5" />
                        <span>Sedang Aktif</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          await onActivate(tema.id);
                          showNotice(`Tema "${tema.nama}" diaktifkan.`);
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:border-slate-900 hover:bg-slate-50 whitespace-nowrap"
                      >
                        Terapkan Tema
                      </button>
                    )}

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(tema)}
                        aria-label={`Ubah ${tema.nama}`}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-slate-400 hover:text-slate-900"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      {!tema.isBawaan && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(tema)}
                          aria-label={`Hapus ${tema.nama}`}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-rose-500 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Modal Tambah / Edit Tema Pendidikan */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                {editingTema ? 'Ubah Tema Pendidikan' : 'Tambah Tema Pendidikan Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="space-y-4 p-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Nama Tema *</label>
                  <input
                    type="text"
                    required
                    value={form.nama}
                    onChange={(e) => setForm({ ...form, nama: e.target.value })}
                    placeholder="Contoh: Tema Pramuka Kelas 5"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Kategori Pendidikan</label>
                  <select
                    value={form.kategori}
                    onChange={(e) => setForm({ ...form, kategori: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  >
                    {KATEGORI_OPTIONS.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Deskripsi Singkat</label>
                <input
                  type="text"
                  value={form.deskripsi}
                  onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
                  placeholder="Keterangan singkat penggunaan tema ini..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>

              {/* Pilihan Warna Aksen */}
              <div>
                <label className="block text-xs font-semibold text-slate-700">Warna Aksen Utama</label>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {ACCENT_PALETTES.map((p) => (
                    <button
                      key={p.utama}
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          aksenUtama: p.utama,
                          aksenGelap: p.gelap,
                          aksenLembut: p.lembut,
                        })
                      }
                      className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                        form.aksenUtama.toLowerCase() === p.utama.toLowerCase()
                          ? 'border-slate-900 bg-slate-50 text-slate-900'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full"
                        style={{ backgroundColor: p.utama }}
                      />
                      <span>{p.nama}</span>
                    </button>
                  ))}

                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50">
                    <input
                      type="color"
                      value={form.aksenUtama}
                      onChange={(e) => {
                        const val = e.target.value;
                        setForm({
                          ...form,
                          aksenUtama: val,
                          aksenGelap: darkenHex(val),
                          aksenLembut: lightenHex(val),
                        });
                      }}
                      className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                    />
                    <span>Warna Bebas</span>
                  </label>
                </div>
              </div>

              {/* Sumber Latar Belakang */}
              <div className="space-y-3 border-t border-slate-100 pt-4">
                <label className="block text-xs font-semibold text-slate-700">
                  Sumber Latar Belakang
                </label>
                <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
                  {(
                    [
                      ['upload', 'Upload Gambar'],
                      ['preset', 'Gambar Pendidikan'],
                      ['solid', 'Warna Polos'],
                    ] as const
                  ).map(([tipe, label]) => (
                    <button
                      key={tipe}
                      type="button"
                      onClick={() => {
                        if (tipe === 'solid') {
                          setForm({ ...form, bgTipe: 'solid', bgNilai: '#F8FAFC' });
                        } else if (tipe === 'preset') {
                          setForm({
                            ...form,
                            bgTipe: 'preset',
                            bgNilai:
                              form.bgTipe === 'preset'
                                ? form.bgNilai
                                : presetImages[0]?.src ?? '#F8FAFC',
                          });
                        } else {
                          setForm({ ...form, bgTipe: 'upload' });
                        }
                      }}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        form.bgTipe === tipe
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {form.bgTipe === 'upload' && (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => modalUploadRef.current?.click()}
                      className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-xs font-semibold text-slate-700 hover:border-slate-500 hover:bg-slate-100"
                    >
                      <ImageIcon className="h-4 w-4 text-slate-500" />
                      <span>Pilih Gambar dari Perangkat (JPG / PNG / WebP)</span>
                    </button>
                    <input
                      ref={modalUploadRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleModalImageUpload}
                      className="hidden"
                    />
                    {form.bgNilai.startsWith('data:image') && (
                      <div className="h-32 w-full overflow-hidden rounded-lg border border-slate-200">
                        <img
                          src={form.bgNilai}
                          alt="Pratinjau unggahan"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}
                  </div>
                )}

                {form.bgTipe === 'preset' && (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {presetImages.map((img) => (
                      <button
                        key={img.src}
                        type="button"
                        onClick={() => setForm({ ...form, bgTipe: 'preset', bgNilai: img.src })}
                        className={`overflow-hidden rounded-lg border text-left ${
                          form.bgNilai === img.src
                            ? 'border-slate-900 ring-1 ring-slate-900'
                            : 'border-slate-200'
                        }`}
                      >
                        <img
                          src={img.src}
                          alt={img.nama}
                          referrerPolicy="no-referrer"
                          className="h-16 w-full object-cover"
                        />
                        <div className="truncate px-2 py-1 text-[11px] font-medium text-slate-700">
                          {img.nama}
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {form.bgTipe === 'solid' && (
                  <div className="flex items-center gap-3">
                    {['#F8FAFC', '#F1F5F9', '#F0FDFA', '#EFF6FF', '#FEFCE8'].map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setForm({ ...form, bgNilai: hex })}
                        aria-label={`Warna latar ${hex}`}
                        className={`h-8 w-8 rounded-lg border ${
                          form.bgNilai === hex ? 'border-slate-900 ring-1 ring-slate-900' : 'border-slate-300'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                )}

                {(form.bgTipe === 'upload' || form.bgTipe === 'preset') && (
                  <div className="grid grid-cols-2 gap-4 pt-2">
                    <div>
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-slate-700">Opasitas Gambar</span>
                        <span className="font-mono tabular-nums">{form.bgOpasitas}%</span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={80}
                        step={2}
                        value={form.bgOpasitas}
                        onChange={(e) => setForm({ ...form, bgOpasitas: Number(e.target.value) })}
                        className="mt-1.5 w-full accent-teal-700"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-slate-700">Efek Buram</span>
                        <span className="font-mono tabular-nums">{form.bgBlur} px</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={10}
                        step={1}
                        value={form.bgBlur}
                        onChange={(e) => setForm({ ...form, bgBlur: Number(e.target.value) })}
                        className="mt-1.5 w-full accent-teal-700"
                      />
                    </div>
                  </div>
                )}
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
                  disabled={savingForm || (form.bgTipe === 'upload' && !form.bgNilai.startsWith('data:image'))}
                  className="btn-brand rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
                >
                  {savingForm ? 'Menyimpan...' : editingTema ? 'Simpan Perubahan' : 'Simpan & Aktifkan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Tema Kustom */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="text-base font-semibold text-slate-900">Hapus Tema Kustom?</h3>
            <p className="mt-2 text-sm text-slate-600">
              Tema <strong>{deleteTarget.nama}</strong> akan dihapus permanen dari SQLite lokal.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onDelete(deleteTarget.id);
                  setDeleteTarget(null);
                  showNotice('Tema kustom berhasil dihapus.');
                }}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
