import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  AGAMA_LIST,
  AgamaOption,
  CpFaseCAgamaMap,
  DEFAULT_CP_FASE_C_AGAMA,
  MataPelajaran,
  PilarKurikulum,
  ProgramKurikulum,
  getCpFaseCForSemester,
  isMapelAgama,
} from '../types/raport';

interface MapelCrudViewProps {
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
  cpFaseCSem1: string;
  cpFaseCSem2: string;
  cpFaseCAgama: CpFaseCAgamaMap;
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
  cpFaseCSem1: string;
  cpFaseCSem2: string;
}

function cloneDefaultCpAgama(source?: CpFaseCAgamaMap): CpFaseCAgamaMap {
  const next: CpFaseCAgamaMap = {};
  AGAMA_LIST.forEach((ag) => {
    next[ag] = {
      sem1: source?.[ag]?.sem1?.trim() || DEFAULT_CP_FASE_C_AGAMA[ag].sem1,
      sem2: source?.[ag]?.sem2?.trim() || DEFAULT_CP_FASE_C_AGAMA[ag].sem2,
    };
  });
  return next;
}

export const MapelCrudView: React.FC<MapelCrudViewProps> = ({
  mapelList,
  programList,
  onCreate,
  onUpdate,
  onDelete,
  onCreateProgram,
  onUpdateProgram,
  onDeleteProgram,
}) => {
  const [activePilar, setActivePilar] = useState<PilarKurikulum>('Intrakurikuler');
  const [filterKelompok, setFilterKelompok] = useState<'ALL' | 'Wajib' | 'Muatan Lokal'>('ALL');

  // Mapel modal state
  const [mapelModalOpen, setMapelModalOpen] = useState(false);
  const [editingMapelId, setEditingMapelId] = useState<number | null>(null);
  const [deleteMapelTarget, setDeleteMapelTarget] = useState<MataPelajaran | null>(null);
  const [saving, setSaving] = useState(false);

  const [selectedAgamaCard, setSelectedAgamaCard] = useState<AgamaOption>('Islam');
  const [selectedAgamaModal, setSelectedAgamaModal] = useState<AgamaOption>('Islam');

  const [mapelForm, setMapelForm] = useState<MapelFormState>({
    kode: '',
    nama: '',
    kelompok: 'Wajib',
    kktp: 75,
    urutan: mapelList.length + 1,
    cpFaseA: '',
    cpFaseB: '',
    cpFaseC: '',
    cpFaseCSem1: '',
    cpFaseCSem2: '',
    cpFaseCAgama: cloneDefaultCpAgama(),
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
    cpFaseCSem1: '',
    cpFaseCSem2: '',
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
    setSelectedAgamaModal('Islam');
    setMapelForm({
      kode: '',
      nama: '',
      kelompok: 'Wajib',
      kktp: 75,
      urutan: mapelList.length + 1,
      cpFaseA: '',
      cpFaseB: '',
      cpFaseC: '',
      cpFaseCSem1: '',
      cpFaseCSem2: '',
      cpFaseCAgama: cloneDefaultCpAgama(),
      tpText: '',
    });
    setMapelModalOpen(true);
  };

  const openEditMapel = (m: MataPelajaran) => {
    setEditingMapelId(m.id);
    setSelectedAgamaModal('Islam');
    const sem1 = m.cpFaseCSem1 || m.cpFaseC || '';
    const sem2 = m.cpFaseCSem2 || '';
    setMapelForm({
      kode: m.kode,
      nama: m.nama,
      kelompok: m.kelompok,
      kktp: m.kktp,
      urutan: m.urutan,
      cpFaseA: m.cpFaseA,
      cpFaseB: m.cpFaseB,
      cpFaseC: sem1,
      cpFaseCSem1: sem1,
      cpFaseCSem2: sem2,
      cpFaseCAgama: cloneDefaultCpAgama(m.cpFaseCAgama),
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
      cpFaseCSem1: '',
      cpFaseCSem2: '',
    });
    setProgramModalOpen(true);
  };

  const openEditProgram = (p: ProgramKurikulum) => {
    setEditingProgramId(p.id);
    const sem1 = p.cpFaseCSem1 || p.cpFaseC || '';
    const sem2 = p.cpFaseCSem2 || '';
    setProgramForm({
      jenis: p.jenis,
      kode: p.kode,
      nama: p.nama,
      dimensiUtama: p.dimensiUtama,
      urutan: p.urutan,
      cpFaseA: p.cpFaseA,
      cpFaseB: p.cpFaseB,
      cpFaseC: sem1,
      cpFaseCSem1: sem1,
      cpFaseCSem2: sem2,
    });
    setProgramModalOpen(true);
  };

  const handleSubmitMapel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mapelForm.kode.trim() || !mapelForm.nama.trim()) return;
    setSaving(true);
    try {
      const cleanKode = mapelForm.kode.trim().toUpperCase();
      const cleanNama = mapelForm.nama.trim();
      const formIsAgama = isMapelAgama({ kode: cleanKode, nama: cleanNama });
      const sem1 = formIsAgama
        ? mapelForm.cpFaseCAgama.Islam?.sem1?.trim() ||
          mapelForm.cpFaseCSem1.trim() ||
          DEFAULT_CP_FASE_C_AGAMA.Islam.sem1
        : mapelForm.cpFaseCSem1.trim() || mapelForm.cpFaseC.trim();
      const sem2 = formIsAgama
        ? mapelForm.cpFaseCAgama.Islam?.sem2?.trim() ||
          mapelForm.cpFaseCSem2.trim() ||
          DEFAULT_CP_FASE_C_AGAMA.Islam.sem2
        : mapelForm.cpFaseCSem2.trim();

      const payload: Omit<MataPelajaran, 'id'> = {
        kode: cleanKode,
        nama: cleanNama,
        kelompok: mapelForm.kelompok,
        kktp: Math.min(100, Math.max(50, Number(mapelForm.kktp) || 75)),
        urutan: Number(mapelForm.urutan) || 1,
        cpFaseA: mapelForm.cpFaseA.trim(),
        cpFaseB: mapelForm.cpFaseB.trim(),
        cpFaseC: sem1 || sem2,
        cpFaseCSem1: sem1,
        cpFaseCSem2: sem2,
        cpFaseCAgama: formIsAgama ? mapelForm.cpFaseCAgama : undefined,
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
      const sem1 = programForm.cpFaseCSem1.trim() || programForm.cpFaseC.trim();
      const sem2 = programForm.cpFaseCSem2.trim();
      const payload: Omit<ProgramKurikulum, 'id'> = {
        jenis: programForm.jenis,
        kode: programForm.kode.trim().toUpperCase(),
        nama: programForm.nama.trim(),
        dimensiUtama: programForm.dimensiUtama.trim(),
        urutan: Number(programForm.urutan) || 1,
        cpFaseA: programForm.cpFaseA.trim(),
        cpFaseB: programForm.cpFaseB.trim(),
        cpFaseC: sem1 || sem2,
        cpFaseCSem1: sem1,
        cpFaseCSem2: sem2,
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

  const renderCpBlocks = (item: {
    kode?: string;
    nama?: string;
    cpFaseC: string;
    cpFaseCSem1?: string;
    cpFaseCSem2?: string;
    cpFaseCAgama?: CpFaseCAgamaMap;
  }) => {
    const isAgama = Boolean(
      item.kode && item.nama && isMapelAgama({ kode: item.kode, nama: item.nama })
    );
    const activeAgama = isAgama ? selectedAgamaCard : undefined;
    const cpSem1 = getCpFaseCForSemester(item, 1, activeAgama);
    const cpSem2 = getCpFaseCForSemester(item, 2, activeAgama);

    return (
      <div className="mt-2 space-y-2">
        {isAgama && (
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-teal-200 bg-teal-50/60 px-2.5 py-1.5">
            <span className="mr-1 text-[11px] font-semibold text-teal-900">
              Agama Siswa (6 Agama):
            </span>
            {AGAMA_LIST.map((ag) => (
              <button
                key={ag}
                type="button"
                onClick={() => setSelectedAgamaCard(ag)}
                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  selectedAgamaCard === ag
                    ? 'btn-brand'
                    : 'border border-slate-200 bg-white text-slate-600 hover:border-teal-500 hover:text-teal-800'
                }`}
              >
                {ag}
              </button>
            ))}
          </div>
        )}
        <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
          <div className="rounded-lg border border-sky-200/80 bg-sky-50/40 px-3 py-2 text-xs">
            <span className="font-semibold text-sky-900">
              CP Fase C · Sem 1 (Ganjil){isAgama ? ` · ${selectedAgamaCard}` : ''}:{' '}
            </span>
            <span className="leading-relaxed text-slate-700">
              {cpSem1 || 'Belum ada rumusan CP Fase C Semester 1.'}
            </span>
          </div>
          <div className="rounded-lg border border-teal-200/80 bg-teal-50/40 px-3 py-2 text-xs">
            <span className="font-semibold text-teal-900">
              CP Fase C · Sem 2 (Genap){isAgama ? ` · ${selectedAgamaCard}` : ''}:{' '}
            </span>
            <span className="leading-relaxed text-slate-700">
              {cpSem2 || 'Belum ada rumusan CP Fase C Semester 2.'}
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Struktur Kurikulum &amp; CP Kelas 5 (Fase C)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Tersusun sesuai Kurikulum Merdeka SD Kelas 5 (Fase C): Intrakurikuler, Kokurikuler (Pembelajaran Mendalam), dan Ekstrakurikuler.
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

        <div className="hidden text-xs font-medium text-slate-500 lg:block">
          Khusus SD Kelas 5 · <strong className="text-slate-800">Fase C</strong>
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
              Capaian Pembelajaran: <strong className="text-slate-800">Fase C (Kelas 5)</strong>
            </p>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white/95 backdrop-blur-xs">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="px-5 py-3 w-20">Kode</th>
                    <th className="px-4 py-3">Mata Pelajaran, CP Fase C (Kelas 5) &amp; TP</th>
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
                <strong className="text-slate-900">B. Kokurikuler (Standar Baru):</strong> Kegiatan pembelajaran lintas disiplin berbasis Pembelajaran Mendalam (Deep Learning), 8 Dimensi Profil Lulusan, dan Gerakan 7 Kebiasaan Anak Indonesia Hebat untuk Kelas 5 (Fase C).
              </p>
            ) : (
              <p>
                <strong className="text-slate-900">C. Ekstrakurikuler (Standar Baru):</strong> Program pengembangan minat, bakat, kemandirian, dan karakter peserta didik Kelas 5 di luar jam intrakurikuler dengan capaian pembinaan Fase C.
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
                        ? 'Program Kokurikuler & Capaian Kelas 5 (Fase C)'
                        : 'Kegiatan Ekstrakurikuler & Capaian Kelas 5 (Fase C)'}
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

      {/* Modal Tambah/Edit Mapel Intrakurikuler & CP Fase C (Kelas 5) */}
      {mapelModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                {editingMapelId !== null
                  ? 'Ubah Mata Pelajaran & CP Kelas 5 (Fase C)'
                  : 'Tambah Mata Pelajaran Kelas 5'}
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
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="block text-xs font-bold text-slate-800">
                    Capaian Pembelajaran (CP) Fase C — Kelas 5 (Sem 1 &amp; Sem 2)
                  </span>
                  {isMapelAgama({ kode: mapelForm.kode, nama: mapelForm.nama }) && (
                    <span className="text-[11px] font-semibold text-teal-700">
                      Otomatis menyesuaikan agama siswa
                    </span>
                  )}
                </div>

                {isMapelAgama({ kode: mapelForm.kode, nama: mapelForm.nama }) ? (
                  <div className="space-y-3 rounded-lg border border-teal-200 bg-teal-50/40 p-3">
                    <div className="flex flex-wrap gap-1.5">
                      {AGAMA_LIST.map((ag) => (
                        <button
                          key={ag}
                          type="button"
                          onClick={() => setSelectedAgamaModal(ag)}
                          className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                            selectedAgamaModal === ag
                              ? 'btn-brand'
                              : 'border border-slate-200 bg-white text-slate-700 hover:border-teal-500'
                          }`}
                        >
                          {ag}
                        </button>
                      ))}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-sky-900">
                        CP Fase C Semester 1 (Ganjil) — {selectedAgamaModal}
                      </label>
                      <textarea
                        rows={2}
                        value={mapelForm.cpFaseCAgama[selectedAgamaModal]?.sem1 ?? ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setMapelForm((prev) => ({
                            ...prev,
                            cpFaseCSem1: selectedAgamaModal === 'Islam' ? val : prev.cpFaseCSem1,
                            cpFaseC: selectedAgamaModal === 'Islam' ? val : prev.cpFaseC,
                            cpFaseCAgama: {
                              ...prev.cpFaseCAgama,
                              [selectedAgamaModal]: {
                                sem1: val,
                                sem2: prev.cpFaseCAgama[selectedAgamaModal]?.sem2 ?? '',
                              },
                            },
                          }));
                        }}
                        placeholder={`Rumusan CP Fase C Semester 1 untuk agama ${selectedAgamaModal}...`}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-teal-900">
                        CP Fase C Semester 2 (Genap) — {selectedAgamaModal}
                      </label>
                      <textarea
                        rows={2}
                        value={mapelForm.cpFaseCAgama[selectedAgamaModal]?.sem2 ?? ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setMapelForm((prev) => ({
                            ...prev,
                            cpFaseCSem2: selectedAgamaModal === 'Islam' ? val : prev.cpFaseCSem2,
                            cpFaseCAgama: {
                              ...prev.cpFaseCAgama,
                              [selectedAgamaModal]: {
                                sem1: prev.cpFaseCAgama[selectedAgamaModal]?.sem1 ?? '',
                                sem2: val,
                              },
                            },
                          }));
                        }}
                        placeholder={`Rumusan CP Fase C Semester 2 untuk agama ${selectedAgamaModal}...`}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-sky-900">
                        CP Fase C — Semester 1 (Ganjil)
                      </label>
                      <textarea
                        rows={2}
                        value={mapelForm.cpFaseCSem1}
                        onChange={(e) =>
                          setMapelForm({
                            ...mapelForm,
                            cpFaseCSem1: e.target.value,
                            cpFaseC: e.target.value,
                          })
                        }
                        placeholder="Rumusan CP Fase C Kelas 5 untuk Semester 1 (Ganjil)..."
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-teal-900">
                        CP Fase C — Semester 2 (Genap)
                      </label>
                      <textarea
                        rows={2}
                        value={mapelForm.cpFaseCSem2}
                        onChange={(e) =>
                          setMapelForm({
                            ...mapelForm,
                            cpFaseCSem2: e.target.value,
                          })
                        }
                        placeholder="Rumusan CP Fase C Kelas 5 untuk Semester 2 (Genap)..."
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                  </div>
                )}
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
                <span className="block text-xs font-bold text-slate-800">
                  Capaian Pembelajaran / Pembinaan Fase C — Kelas 5 (Sem 1 &amp; Sem 2)
                </span>
                <div>
                  <label className="block text-xs font-semibold text-sky-900">
                    CP Fase C — Semester 1 (Ganjil)
                  </label>
                  <textarea
                    rows={2}
                    value={programForm.cpFaseCSem1}
                    onChange={(e) =>
                      setProgramForm({
                        ...programForm,
                        cpFaseCSem1: e.target.value,
                        cpFaseC: e.target.value,
                      })
                    }
                    placeholder="Rumusan capaian pembinaan Fase C Semester 1 (Ganjil)..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-teal-900">
                    CP Fase C — Semester 2 (Genap)
                  </label>
                  <textarea
                    rows={2}
                    value={programForm.cpFaseCSem2}
                    onChange={(e) =>
                      setProgramForm({
                        ...programForm,
                        cpFaseCSem2: e.target.value,
                      })
                    }
                    placeholder="Rumusan capaian pembinaan Fase C Semester 2 (Genap)..."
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
