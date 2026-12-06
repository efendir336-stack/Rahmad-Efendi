import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  FaseKurikulum,
  MataPelajaran,
  PilarKurikulum,
  ProgramKurikulum,
  getCpByFase,
  getFaseDetail,
  normalizeFase,
} from '../types/raport';

interface MapelCrudViewProps {
  sekolahFase: string;
  mapelList: MataPelajaran[];
  programList: ProgramKurikulum[];
  onCreate: (data: Omit<MataPelajaran, 'id'>) => Promise<void>;
  onUpdate: (data: MataPelajaran) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
  onCreateProgram: (data: Omit<ProgramKurikulum, 'id'>) => Promise<void>;
  onUpdateProgram: (data: ProgramKurikulum) => Promise<void>;
  onDeleteProgram: (id: number) => Promise<void>;
}

interface MapelFormState {
  kode: string;
  nama: string;
  kelompok: 'Wajib' | 'Muatan Lokal';
  kktp: number;
  urutan: number;
  cpFaseA: string;
  cpFaseB: string;
  cpFaseC: string;
  tpText: string;
}

interface ProgramFormState {
  jenis: 'Kokurikuler' | 'Ekstrakurikuler';
  kode: string;
  nama: string;
  dimensiUtama: string;
  urutan: number;
  cpFaseA: string;
  cpFaseB: string;
  cpFaseC: string;
}

type FaseFilter = FaseKurikulum | 'ALL';

export const MapelCrudView: React.FC<MapelCrudViewProps> = ({
  sekolahFase,
  mapelList,
  programList,
  onCreate,
  onUpdate,
  onDelete,
  onCreateProgram,
  onUpdateProgram,
  onDeleteProgram,
}) => {
  const defaultFase = normalizeFase(sekolahFase);
  const [activePilar, setActivePilar] = useState<PilarKurikulum>('Intrakurikuler');
  const [faseView, setFaseView] = useState<FaseFilter>(defaultFase);
  const [filterKelompok, setFilterKelompok] = useState<'ALL' | 'Wajib' | 'Muatan Lokal'>('ALL');

  // Mapel modal state
  const [mapelModalOpen, setMapelModalOpen] = useState(false);
  const [editingMapelId, setEditingMapelId] = useState<number | null>(null);
  const [deleteMapelTarget, setDeleteMapelTarget] = useState<MataPelajaran | null>(null);
  const [saving, setSaving] = useState(false);

  const [mapelForm, setMapelForm] = useState<MapelFormState>({
    kode: '',
    nama: '',
    kelompok: 'Wajib',
    kktp: 75,
    urutan: mapelList.length + 1,
    cpFaseA: '',
    cpFaseB: '',
    cpFaseC: '',
    tpText: '',
  });

  // Program (Kokurikuler / Ekstrakurikuler) modal state
  const [programModalOpen, setProgramModalOpen] = useState(false);
  const [editingProgramId, setEditingProgramId] = useState<number | null>(null);
  const [deleteProgramTarget, setDeleteProgramTarget] = useState<ProgramKurikulum | null>(null);

  const [programForm, setProgramForm] = useState<ProgramFormState>({
    jenis: 'Kokurikuler',
    kode: '',
    nama: '',
    dimensiUtama: '',
    urutan: 1,
    cpFaseA: '',
    cpFaseB: '',
    cpFaseC: '',
  });

  const kokurikulerList = useMemo(
    () => programList.filter((p) => p.jenis === 'Kokurikuler'),
    [programList]
  );
  const ekstrakurikulerList = useMemo(
    () => programList.filter((p) => p.jenis === 'Ekstrakurikuler'),
    [programList]
  );

  const filteredMapel = mapelList.filter(
    (m) => filterKelompok === 'ALL' || m.kelompok === filterKelompok
  );

  const activePrograms = activePilar === 'Kokurikuler' ? kokurikulerList : ekstrakurikulerList;

  const openCreateMapel = () => {
    setEditingMapelId(null);
    setMapelForm({
      kode: '',
      nama: '',
      kelompok: 'Wajib',
      kktp: 75,
      urutan: mapelList.length + 1,
      cpFaseA: '',
      cpFaseB: '',
      cpFaseC: '',
      tpText: '',
    });
    setMapelModalOpen(true);
  };

  const openEditMapel = (m: MataPelajaran) => {
    setEditingMapelId(m.id);
    setMapelForm({
      kode: m.kode,
      nama: m.nama,
      kelompok: m.kelompok,
      kktp: m.kktp,
      urutan: m.urutan,
      cpFaseA: m.cpFaseA,
      cpFaseB: m.cpFaseB,
      cpFaseC: m.cpFaseC,
      tpText: m.tujuanPembelajaran.join('\n'),
    });
    setMapelModalOpen(true);
  };

  const openCreateProgram = (jenis: 'Kokurikuler' | 'Ekstrakurikuler') => {
    const list = jenis === 'Kokurikuler' ? kokurikulerList : ekstrakurikulerList;
    const prefix = jenis === 'Kokurikuler' ? 'KOK' : 'EKS';
    setEditingProgramId(null);
    setProgramForm({
      jenis,
      kode: `${prefix}-0${list.length + 1}`,
      nama: '',
      dimensiUtama: '',
      urutan: list.length + 1,
      cpFaseA: '',
      cpFaseB: '',
      cpFaseC: '',
    });
    setProgramModalOpen(true);
  };

  const openEditProgram = (p: ProgramKurikulum) => {
    setEditingProgramId(p.id);
    setProgramForm({
      jenis: p.jenis,
      kode: p.kode,
      nama: p.nama,
      dimensiUtama: p.dimensiUtama,
      urutan: p.urutan,
      cpFaseA: p.cpFaseA,
      cpFaseB: p.cpFaseB,
      cpFaseC: p.cpFaseC,
    });
    setProgramModalOpen(true);
  };

  const handleSubmitMapel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mapelForm.kode.trim() || !mapelForm.nama.trim()) return;
    setSaving(true);
    try {
      const payload: Omit<MataPelajaran, 'id'> = {
        kode: mapelForm.kode.trim().toUpperCase(),
        nama: mapelForm.nama.trim(),
        kelompok: mapelForm.kelompok,
        kktp: Math.min(100, Math.max(50, Number(mapelForm.kktp) || 75)),
        urutan: Number(mapelForm.urutan) || 1,
        cpFaseA: mapelForm.cpFaseA.trim(),
        cpFaseB: mapelForm.cpFaseB.trim(),
        cpFaseC: mapelForm.cpFaseC.trim(),
        tujuanPembelajaran: mapelForm.tpText
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
      };
      if (editingMapelId !== null) {
        await onUpdate({ id: editingMapelId, ...payload });
      } else {
        await onCreate(payload);
      }
      setMapelModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!programForm.kode.trim() || !programForm.nama.trim()) return;
    setSaving(true);
    try {
      const payload: Omit<ProgramKurikulum, 'id'> = {
        jenis: programForm.jenis,
        kode: programForm.kode.trim().toUpperCase(),
        nama: programForm.nama.trim(),
        dimensiUtama: programForm.dimensiUtama.trim(),
        urutan: Number(programForm.urutan) || 1,
        cpFaseA: programForm.cpFaseA.trim(),
        cpFaseB: programForm.cpFaseB.trim(),
        cpFaseC: programForm.cpFaseC.trim(),
      };
      if (editingProgramId !== null) {
        await onUpdateProgram({ id: editingProgramId, ...payload });
      } else {
        await onCreateProgram(payload);
      }
      setProgramModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const renderCpBlocks = (item: { cpFaseA: string; cpFaseB: string; cpFaseC: string }) => {
    if (faseView === 'ALL') {
      const fases: { key: FaseKurikulum; label: string; text: string }[] = [
        { key: 'Fase A', label: 'CP Fase A (Kls I–II)', text: item.cpFaseA },
        { key: 'Fase B', label: 'CP Fase B (Kls III–IV)', text: item.cpFaseB },
        { key: 'Fase C', label: 'CP Fase C (Kls V–VI)', text: item.cpFaseC },
      ];
      return (
        <div className="mt-2.5 grid grid-cols-1 gap-2.5 lg:grid-cols-3">
          {fases.map((f) => (
            <div
              key={f.key}
              className={`rounded-lg border p-2.5 text-xs ${
                f.key === defaultFase
                  ? 'border-teal-200 bg-teal-50/40'
                  : 'border-slate-200 bg-slate-50/50'
              }`}
            >
              <div className="font-semibold text-slate-800">{f.label}</div>
              <p className="mt-1 leading-relaxed text-slate-600">
                {f.text || 'Belum ada rumusan CP.'}
              </p>
            </div>
          ))}
        </div>
      );
    }

    const cpText = getCpByFase(item, faseView);
    return (
      <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs">
        <span className="font-semibold text-brand">CP {getFaseDetail(faseView)}: </span>
        <span className="leading-relaxed text-slate-700">
          {cpText || 'Belum ada rumusan Capaian Pembelajaran pada fase ini.'}
        </span>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Struktur Kurikulum & CP (Fase A, B, C)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Tersusun sesuai standar baru Kurikulum Merdeka: Intrakurikuler, Kokurikuler (Pembelajaran Mendalam), dan Ekstrakurikuler lengkap dengan CP Fase A, B, dan C.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (activePilar === 'Intrakurikuler') {
              openCreateMapel();
            } else {
              openCreateProgram(activePilar);
            }
          }}
          className="btn-brand inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>
            {activePilar === 'Intrakurikuler'
              ? 'Tambah Mapel Intrakurikuler'
              : activePilar === 'Kokurikuler'
              ? 'Tambah Program Kokurikuler'
              : 'Tambah Ekstrakurikuler'}
          </span>
        </button>
      </div>

      {/* Tab Pilar Standar Baru (A. Intrakurikuler | B. Kokurikuler | C. Ekstrakurikuler) */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
          {(
            [
              { id: 'Intrakurikuler', label: `A. Intrakurikuler (${mapelList.length})` },
              { id: 'Kokurikuler', label: `B. Kokurikuler (${kokurikulerList.length})` },
              { id: 'Ekstrakurikuler', label: `C. Ekstrakurikuler (${ekstrakurikulerList.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActivePilar(tab.id)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                activePilar === tab.id
                  ? 'btn-brand shadow-xs'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Pengalih Tampilan CP Fase A | B | C | Semua */}
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
          {(
            [
              { id: 'Fase A', label: 'CP Fase A (I–II)' },
              { id: 'Fase B', label: 'CP Fase B (III–IV)' },
              { id: 'Fase C', label: 'CP Fase C (V–VI)' },
              { id: 'ALL', label: 'Semua Fase (A·B·C)' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFaseView(f.id)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                faseView === f.id
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* PILAR A: INTRAKURIKULER */}
      {activePilar === 'Intrakurikuler' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
              {(['ALL', 'Wajib', 'Muatan Lokal'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilterKelompok(k)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    filterKelompok === k
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {k === 'ALL' ? `Semua (${mapelList.length})` : k}
                </button>
              ))}
            </div>
            <p className="hidden text-xs text-slate-500 sm:block">
              Fase sekolah aktif: <strong className="text-slate-800">{getFaseDetail(defaultFase)}</strong>
            </p>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white/95 backdrop-blur-xs">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="px-5 py-3 w-20">Kode</th>
                    <th className="px-4 py-3">Mata Pelajaran, CP (Fase A · B · C) & TP</th>
                    <th className="px-4 py-3 w-28">Kelompok</th>
                    <th className="px-4 py-3 text-right w-20">KKTP</th>
                    <th className="px-5 py-3 text-right w-24">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredMapel.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-10 text-center text-sm text-slate-500">
                        Belum ada mata pelajaran pada kategori ini.
                      </td>
                    </tr>
                  ) : (
                    filteredMapel.map((m) => (
                      <tr key={m.id} className="align-top transition-colors hover:bg-slate-50/70">
                        <td className="px-5 py-4 font-mono text-xs font-semibold text-brand">
                          {m.kode}
                        </td>
                        <td className="px-4 py-4">
                          <div className="font-semibold text-slate-900">{m.nama}</div>
                          {renderCpBlocks(m)}
                          {m.tujuanPembelajaran.length > 0 && (
                            <ul className="mt-2 space-y-0.5 text-xs text-slate-600">
                              {m.tujuanPembelajaran.map((tp, idx) => (
                                <li key={idx}>
                                  <span className="font-mono text-slate-400">TP {idx + 1}.</span> {tp}
                                </li>
                              ))}
                            </ul>
                          )}
                        </td>
                        <td className="px-4 py-4 text-xs text-slate-600 whitespace-nowrap">
                          {m.kelompok}
                        </td>
                        <td className="px-4 py-4 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums">
                          {m.kktp}
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditMapel(m)}
                              aria-label={`Ubah ${m.nama}`}
                              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:border-teal-600 hover:text-teal-700"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteMapelTarget(m)}
                              aria-label={`Hapus ${m.nama}`}
                              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:border-rose-600 hover:text-rose-700"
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
        </div>
      )}

      {/* PILAR B (KOKURIKULER) & PILAR C (EKSTRAKURIKULER) */}
      {(activePilar === 'Kokurikuler' || activePilar === 'Ekstrakurikuler') && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white/95 px-5 py-4 text-xs text-slate-600 backdrop-blur-xs">
            {activePilar === 'Kokurikuler' ? (
              <p>
                <strong className="text-slate-900">B. Kokurikuler (Standar Baru):</strong> Kegiatan pembelajaran lintas disiplin berbasis Pembelajaran Mendalam (Deep Learning), 8 Dimensi Profil Lulusan, dan Gerakan 7 Kebiasaan Anak Indonesia Hebat yang terintegrasi di tiap fase A, B, dan C.
              </p>
            ) : (
              <p>
                <strong className="text-slate-900">C. Ekstrakurikuler (Standar Baru):</strong> Program pengembangan minat, bakat, kemandirian, dan karakter peserta didik di luar jam intrakurikuler dengan tahapan capaian Fase A, B, dan C.
              </p>
            )}
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white/95 backdrop-blur-xs">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="px-5 py-3 w-24">Kode</th>
                    <th className="px-4 py-3">
                      {activePilar === 'Kokurikuler'
                        ? 'Program Kokurikuler & Capaian Fase (A · B · C)'
                        : 'Kegiatan Ekstrakurikuler & Capaian Fase (A · B · C)'}
                    </th>
                    <th className="px-4 py-3 w-52">Dimensi Profil Lulusan</th>
                    <th className="px-5 py-3 text-right w-24">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {activePrograms.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-6 py-10 text-center text-sm text-slate-500">
                        Belum ada program {activePilar.toLowerCase()} terdaftar.
                      </td>
                    </tr>
                  ) : (
                    activePrograms.map((p) => (
                      <tr key={p.id} className="align-top transition-colors hover:bg-slate-50/70">
                        <td className="px-5 py-4 font-mono text-xs font-semibold text-brand whitespace-nowrap">
                          {p.kode}
                        </td>
                        <td className="px-4 py-4">
                          <div className="font-semibold text-slate-900">{p.nama}</div>
                          {renderCpBlocks(p)}
                        </td>
                        <td className="px-4 py-4 text-xs text-slate-600">
                          {p.dimensiUtama || '-'}
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditProgram(p)}
                              aria-label={`Ubah ${p.nama}`}
                              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:border-teal-600 hover:text-teal-700"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteProgramTarget(p)}
                              aria-label={`Hapus ${p.nama}`}
                              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:border-rose-600 hover:text-rose-700"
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
        </div>
      )}

      {/* Modal Tambah/Edit Mapel Intrakurikuler & CP Fase A, B, C */}
      {mapelModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                {editingMapelId !== null
                  ? 'Ubah Mata Pelajaran & CP (Fase A, B, C)'
                  : 'Tambah Mata Pelajaran Intrakurikuler'}
              </h2>
              <button
                type="button"
                onClick={() => setMapelModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitMapel} className="space-y-4 p-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Kode Mapel *</label>
                  <input
                    type="text"
                    required
                    value={mapelForm.kode}
                    onChange={(e) => setMapelForm({ ...mapelForm, kode: e.target.value })}
                    placeholder="Contoh: IPAS"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Nama Mata Pelajaran *
                  </label>
                  <input
                    type="text"
                    required
                    value={mapelForm.nama}
                    onChange={(e) => setMapelForm({ ...mapelForm, nama: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Kelompok</label>
                  <select
                    value={mapelForm.kelompok}
                    onChange={(e) =>
                      setMapelForm({
                        ...mapelForm,
                        kelompok: e.target.value === 'Muatan Lokal' ? 'Muatan Lokal' : 'Wajib',
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  >
                    <option value="Wajib">Wajib</option>
                    <option value="Muatan Lokal">Muatan Lokal</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">KKTP (50–100)</label>
                  <input
                    type="number"
                    min={50}
                    max={100}
                    value={mapelForm.kktp}
                    onChange={(e) => setMapelForm({ ...mapelForm, kktp: Number(e.target.value) })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Urutan</label>
                  <input
                    type="number"
                    min={1}
                    value={mapelForm.urutan}
                    onChange={(e) => setMapelForm({ ...mapelForm, urutan: Number(e.target.value) })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-3 border-t border-slate-100 pt-3">
                <div className="text-xs font-bold text-slate-800">
                  Capaian Pembelajaran (CP) Terstruktur Fase A, B, dan C
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    CP Fase A (Kelas I–II)
                  </label>
                  <textarea
                    rows={2}
                    value={mapelForm.cpFaseA}
                    onChange={(e) => setMapelForm({ ...mapelForm, cpFaseA: e.target.value })}
                    placeholder="Rumusan Capaian Pembelajaran Fase A..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    CP Fase B (Kelas III–IV)
                  </label>
                  <textarea
                    rows={2}
                    value={mapelForm.cpFaseB}
                    onChange={(e) => setMapelForm({ ...mapelForm, cpFaseB: e.target.value })}
                    placeholder="Rumusan Capaian Pembelajaran Fase B..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    CP Fase C (Kelas V–VI)
                  </label>
                  <textarea
                    rows={2}
                    value={mapelForm.cpFaseC}
                    onChange={(e) => setMapelForm({ ...mapelForm, cpFaseC: e.target.value })}
                    placeholder="Rumusan Capaian Pembelajaran Fase C..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Tujuan Pembelajaran / TP (1 baris per TP)
                </label>
                <textarea
                  rows={3}
                  value={mapelForm.tpText}
                  onChange={(e) => setMapelForm({ ...mapelForm, tpText: e.target.value })}
                  placeholder="Tulis setiap Tujuan Pembelajaran pada baris baru..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setMapelModalOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="btn-brand rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Mapel & CP'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah/Edit Program Kokurikuler / Ekstrakurikuler */}
      {programModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                {editingProgramId !== null
                  ? `Ubah Program ${programForm.jenis}`
                  : `Tambah Program ${programForm.jenis}`}
              </h2>
              <button
                type="button"
                onClick={() => setProgramModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitProgram} className="space-y-4 p-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Pilar Kurikulum</label>
                  <select
                    value={programForm.jenis}
                    onChange={(e) =>
                      setProgramForm({
                        ...programForm,
                        jenis: e.target.value === 'Ekstrakurikuler' ? 'Ekstrakurikuler' : 'Kokurikuler',
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  >
                    <option value="Kokurikuler">B. Kokurikuler</option>
                    <option value="Ekstrakurikuler">C. Ekstrakurikuler</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Kode *</label>
                  <input
                    type="text"
                    required
                    value={programForm.kode}
                    onChange={(e) => setProgramForm({ ...programForm, kode: e.target.value })}
                    placeholder="KOK-01 / EKS-01"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Urutan</label>
                  <input
                    type="number"
                    min={1}
                    value={programForm.urutan}
                    onChange={(e) => setProgramForm({ ...programForm, urutan: Number(e.target.value) })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Nama Program / Kegiatan *
                  </label>
                  <input
                    type="text"
                    required
                    value={programForm.nama}
                    onChange={(e) => setProgramForm({ ...programForm, nama: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Dimensi Profil Lulusan Utama
                  </label>
                  <input
                    type="text"
                    value={programForm.dimensiUtama}
                    onChange={(e) => setProgramForm({ ...programForm, dimensiUtama: e.target.value })}
                    placeholder="Mis. Kolaborasi, Kemandirian, Kreativitas"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-3 border-t border-slate-100 pt-3">
                <div className="text-xs font-bold text-slate-800">
                  Capaian Pembelajaran / Pembinaan (Fase A, B, dan C)
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    CP Fase A (Kelas I–II)
                  </label>
                  <textarea
                    rows={2}
                    value={programForm.cpFaseA}
                    onChange={(e) => setProgramForm({ ...programForm, cpFaseA: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    CP Fase B (Kelas III–IV)
                  </label>
                  <textarea
                    rows={2}
                    value={programForm.cpFaseB}
                    onChange={(e) => setProgramForm({ ...programForm, cpFaseB: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    CP Fase C (Kelas V–VI)
                  </label>
                  <textarea
                    rows={2}
                    value={programForm.cpFaseC}
                    onChange={(e) => setProgramForm({ ...programForm, cpFaseC: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setProgramModalOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="btn-brand rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Program'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Mapel */}
      {deleteMapelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="text-base font-semibold text-slate-900">Hapus Mata Pelajaran?</h3>
            <p className="mt-2 text-sm text-slate-600">
              Mata pelajaran <strong>{deleteMapelTarget.nama}</strong> dan semua nilai siswa untuk mapel ini
              akan dihapus dari database SQLite lokal.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteMapelTarget(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onDelete(deleteMapelTarget.id);
                  setDeleteMapelTarget(null);
                }}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Program Kokurikuler / Ekstrakurikuler */}
      {deleteProgramTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="text-base font-semibold text-slate-900">
              Hapus Program {deleteProgramTarget.jenis}?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Program <strong>{deleteProgramTarget.nama}</strong> akan dihapus dari daftar referensi kurikulum.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteProgramTarget(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onDeleteProgram(deleteProgramTarget.id);
                  setDeleteProgramTarget(null);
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
