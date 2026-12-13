import {
  CapaianKompetensiTemplate,
  MataPelajaran,
  NilaiRecord,
  SemesterNumber,
  Siswa,
  formatDeskripsiCapaian,
  hitungNilaiAkhir,
  resolveCapaianTemplate,
} from '../types/raport';

export type GenerateNilaiMode = 'random_range' | 'convert_sem1';

export interface GenerateNilaiItem {
  siswaId: number;
  mapelId: number;
  semester: SemesterNumber;
  sumatifAkhir: number;
  deskripsiCapaian: string;
}

export interface GeneratedDraftCell {
  score: number;
  sem1Score: number | null;
  preservedExisting: boolean;
}

export interface GenerateNilaiMatrixParams {
  mode: GenerateNilaiMode;
  students: Siswa[];
  mapelList: MataPelajaran[];
  existingActiveMap: Map<string, number>;
  sem1ScoreMap: Map<string, number>;
  onlyEmpty: boolean;
  randomMin: number;
  randomMax: number;
  floorAtKktp: boolean;
  deltaMin: number;
  deltaMax: number;
  convMinLimit: number;
  convMaxLimit: number;
  strictUniqueTotals: boolean;
  pinnedRankIds: number[];
}

export interface GenerateNilaiMatrixResult {
  cells: Record<string, GeneratedDraftCell>;
  uniqueTotalsCount: number;
  totalStudents: number;
  hasDuplicateTotals: boolean;
  warningMessage: string | null;
}

export function clampScore(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(100, Math.round(val)));
}

export function clampDelta(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(-100, Math.min(100, Math.round(val)));
}

export function randomInt(min: number, max: number): number {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  return Math.floor(Math.random() * (hi - lo + 1)) + lo;
}

export function cellKey(siswaId: number, mapelId: number): string {
  return `${siswaId}-${mapelId}`;
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildGeneratedDeskripsi(
  capaianTemplates: CapaianKompetensiTemplate[],
  mapel: MataPelajaran,
  semester: SemesterNumber,
  siswaAgama: string,
  finalScore: number
): string {
  const tpl = resolveCapaianTemplate(capaianTemplates, mapel, semester, siswaAgama);
  if (tpl) {
    return formatDeskripsiCapaian(tpl, finalScore, mapel.kktp, mapel.nama);
  }
  const tp1 = mapel.tujuanPembelajaran[0] || `materi inti ${mapel.nama}`;
  const tp2 = mapel.tujuanPembelajaran[1] || `penerapan konsep ${mapel.nama}`;
  if (semester === 2) {
    if (finalScore >= 88) {
      return `Menunjukkan penguasaan sangat baik pada materi lanjutan ${tp2.toLowerCase()} di semester genap serta mampu mengaplikasikan konsep ${mapel.nama} secara mandiri dan reflektif.`;
    }
    if (finalScore >= mapel.kktp) {
      return `Mencapai ketuntasan belajar pada ${tp2.toLowerCase()}, serta perlu penguatan berkelanjutan dalam menalar soal terapan ${mapel.nama}.`;
    }
    return `Memerlukan pendampingan terarah untuk menuntaskan ${tp2.toLowerCase()} pada pembelajaran ${mapel.nama} semester genap.`;
  }
  if (finalScore >= 88) {
    return `Menunjukkan penguasaan sangat baik pada ${tp1.toLowerCase()} serta konsisten menyelesaikan tugas ${mapel.nama}.`;
  }
  if (finalScore >= mapel.kktp) {
    return `Mencapai ketuntasan belajar pada ${tp1.toLowerCase()}, serta perlu penguatan lanjutan dalam memahami ${tp2.toLowerCase()}.`;
  }
  return `Memerlukan bimbingan terarah pada ${tp1.toLowerCase()} agar mencapai ketuntasan belajar ${mapel.nama}.`;
}

interface CellSpec {
  mapelId: number;
  lo: number;
  hi: number;
  preserved: boolean;
  sem1: number | null;
  anchor: number;
}

function adjustVectorToSum(
  values: number[],
  specs: CellSpec[],
  targetSum: number,
  allowZeroSumPolish = true
): number[] {
  const x = [...values];
  const freeIndices = specs
    .map((sp, idx) => (!sp.preserved ? idx : -1))
    .filter((idx) => idx >= 0);

  if (freeIndices.length === 0) return x;

  let currentSum = x.reduce((acc, v) => acc + v, 0);
  let diff = targetSum - currentSum;

  let safety = 0;
  const maxSteps = Math.abs(diff) + freeIndices.length * 4 + 50;

  while (diff !== 0 && safety < maxSteps) {
    safety += 1;
    if (diff > 0) {
      const candidates = freeIndices.filter((idx) => x[idx] < specs[idx].hi);
      if (candidates.length === 0) break;
      // Prefer values that still have headroom below hi for natural balance
      const midPref = candidates.filter((idx) => x[idx] <= specs[idx].hi - 2);
      const pool = midPref.length > 0 && Math.random() < 0.72 ? midPref : candidates;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      x[pick] += 1;
      diff -= 1;
    } else {
      const candidates = freeIndices.filter((idx) => x[idx] > specs[idx].lo);
      if (candidates.length === 0) break;
      const midPref = candidates.filter((idx) => x[idx] >= specs[idx].lo + 2);
      const pool = midPref.length > 0 && Math.random() < 0.72 ? midPref : candidates;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      x[pick] -= 1;
      diff += 1;
    }
  }

  // Organic zero-sum polish so random-generated scores look naturally input by hand
  if (allowZeroSumPolish && freeIndices.length >= 2) {
    const freeVals = freeIndices.map((idx) => x[idx]);
    const currentRange = Math.max(...freeVals) - Math.min(...freeVals);
    const maxPossibleSpread = Math.max(
      ...freeIndices.map((idx) => specs[idx].hi - specs[idx].lo)
    );
    const targetSpread = Math.min(6, Math.floor(maxPossibleSpread * 0.45));
    const swaps = currentRange < targetSpread ? freeIndices.length * 3 : Math.min(5, freeIndices.length);

    for (let s = 0; s < swaps; s++) {
      const a = freeIndices[Math.floor(Math.random() * freeIndices.length)];
      const b = freeIndices[Math.floor(Math.random() * freeIndices.length)];
      if (a === b) continue;
      if (x[a] + 1 <= specs[a].hi && x[b] - 1 >= specs[b].lo) {
        x[a] += 1;
        x[b] -= 1;
      }
    }
  }

  return x;
}

export function generateNilaiMatrix(
  params: GenerateNilaiMatrixParams
): GenerateNilaiMatrixResult {
  const {
    mode,
    students,
    mapelList,
    existingActiveMap,
    sem1ScoreMap,
    onlyEmpty,
    randomMin,
    randomMax,
    floorAtKktp,
    deltaMin,
    deltaMax,
    convMinLimit,
    convMaxLimit,
    strictUniqueTotals,
    pinnedRankIds,
  } = params;

  const cells: Record<string, GeneratedDraftCell> = {};
  if (students.length === 0 || mapelList.length === 0) {
    return {
      cells,
      uniqueTotalsCount: 0,
      totalStudents: students.length,
      hasDuplicateTotals: false,
      warningMessage: null,
    };
  }

  const rMin = clampScore(randomMin);
  const rMax = clampScore(randomMax);
  const baseLo = Math.min(rMin, rMax);
  const baseHi = Math.max(rMin, rMax);

  const dMin = Math.min(clampDelta(deltaMin), clampDelta(deltaMax));
  const dMax = Math.max(clampDelta(deltaMin), clampDelta(deltaMax));
  const cLo = Math.min(clampScore(convMinLimit), clampScore(convMaxLimit));
  const cHi = Math.max(clampScore(convMinLimit), clampScore(convMaxLimit));

  const M = mapelList.length;
  const N = students.length;

  // Build per-student specs and baseline aptitude
  const studentSpecs = new Map<number, CellSpec[]>();
  const studentMinSum = new Map<number, number>();
  const studentMaxSum = new Map<number, number>();

  // Assign stratified natural aptitude offsets in random_range mode so 26 students don't all cluster at the midpoint
  const shuffledStudentOrder = shuffleArray(students.map((s) => s.id));
  const aptitudeMap = new Map<number, number>();
  const rangeSpan = baseHi - baseLo;
  shuffledStudentOrder.forEach((sid, idx) => {
    const t = N > 1 ? idx / (N - 1) : 0.5;
    // Slight margin from absolute extremes while spanning organically
    const jitter = (Math.random() - 0.5) * Math.max(1.5, rangeSpan * 0.14);
    const ratio = Math.max(0.06, Math.min(0.94, 0.08 + t * 0.84 + jitter / Math.max(1, rangeSpan)));
    aptitudeMap.set(sid, baseLo + ratio * rangeSpan);
  });

  for (const s of students) {
    const specs: CellSpec[] = [];
    let minS = 0;
    let maxS = 0;
    const studentApt = aptitudeMap.get(s.id) ?? (baseLo + baseHi) / 2;

    for (const m of mapelList) {
      const key = cellKey(s.id, m.id);
      const existingVal = existingActiveMap.get(key);
      const sem1Val = sem1ScoreMap.get(key) ?? null;

      if (onlyEmpty && existingVal !== undefined) {
        specs.push({
          mapelId: m.id,
          lo: existingVal,
          hi: existingVal,
          preserved: true,
          sem1: sem1Val,
          anchor: existingVal,
        });
        minS += existingVal;
        maxS += existingVal;
      } else if (mode === 'convert_sem1') {
        const lo = cLo;
        const hi = cHi;
        let anchor: number;
        if (sem1Val !== null) {
          anchor = Math.max(lo, Math.min(hi, clampScore(sem1Val + randomInt(dMin, dMax))));
        } else {
          const fallbackLo = Math.min(hi, Math.max(lo, 75));
          const fallbackHi = Math.max(fallbackLo, Math.min(hi, 92));
          anchor = randomInt(fallbackLo, fallbackHi);
        }
        specs.push({
          mapelId: m.id,
          lo,
          hi,
          preserved: false,
          sem1: sem1Val,
          anchor,
        });
        minS += lo;
        maxS += hi;
      } else {
        const lo = floorAtKktp ? Math.min(baseHi, Math.max(baseLo, m.kktp)) : baseLo;
        const hi = baseHi;
        const spread = Math.min(6, Math.max(2, Math.floor((hi - lo) * 0.32)));
        const raw = Math.round(studentApt + randomInt(-spread, spread));
        const anchor = Math.max(lo, Math.min(hi, raw));
        specs.push({
          mapelId: m.id,
          lo,
          hi,
          preserved: false,
          sem1: sem1Val,
          anchor,
        });
        minS += lo;
        maxS += hi;
      }
    }

    studentSpecs.set(s.id, specs);
    studentMinSum.set(s.id, minS);
    studentMaxSum.set(s.id, maxS);
  }

  // If every single cell is already preserved (onlyEmpty=true and all cells filled),
  // return exact existing values immediately without re-rolling or emitting false warnings.
  const hasAnyFreeCell = students.some((s) =>
    (studentSpecs.get(s.id) ?? []).some((sp) => !sp.preserved)
  );
  if (!hasAnyFreeCell) {
    const totalCountMap = new Map<number, number>();
    for (const s of students) {
      const specs = studentSpecs.get(s.id)!;
      let sum = 0;
      specs.forEach((sp) => {
        sum += sp.anchor;
        cells[cellKey(s.id, sp.mapelId)] = {
          score: sp.anchor,
          sem1Score: sp.sem1,
          preservedExisting: true,
        };
      });
      totalCountMap.set(sum, (totalCountMap.get(sum) ?? 0) + 1);
    }
    const uniqueTotalsCount = Array.from(totalCountMap.values()).filter((c) => c === 1).length;
    return {
      cells,
      uniqueTotalsCount,
      totalStudents: students.length,
      hasDuplicateTotals: totalCountMap.size < students.length,
      warningMessage: null,
    };
  }

  // Deduplicate pinnedRankIds against actual students list
  const studentIdSet = new Set(students.map((s) => s.id));
  const cleanPinnedIds: number[] = [];
  const seenPinned = new Set<number>();
  for (const id of pinnedRankIds) {
    if (studentIdSet.has(id) && !seenPinned.has(id)) {
      seenPinned.add(id);
      cleanPinnedIds.push(id);
    }
  }

  const finalVectors = new Map<number, number[]>();
  let warningMessage: string | null = null;

  if (cleanPinnedIds.length > 0 && N > 1) {
    // Ordered Peringkat Utama mode: pinnedIds occupy ranks 1..K, remaining students occupy ranks K+1..N
    const unpinnedStudents = students.filter((s) => !seenPinned.has(s.id));
    let orderedRest: Siswa[];
    if (mode === 'convert_sem1') {
      // Preserve natural Semester 1 relative standing for unpinned students (with tiny jitter)
      orderedRest = [...unpinnedStudents].sort((a, b) => {
        const aSpecs = studentSpecs.get(a.id) ?? [];
        const bSpecs = studentSpecs.get(b.id) ?? [];
        const aSum = aSpecs.reduce((acc, sp) => acc + sp.anchor, 0);
        const bSum = bSpecs.reduce((acc, sp) => acc + sp.anchor, 0);
        return bSum - aSum;
      });
    } else {
      orderedRest = shuffleArray(unpinnedStudents);
    }

    const orderedStudents = [
      ...cleanPinnedIds.map((id) => students.find((s) => s.id === id)!),
      ...orderedRest,
    ];

    const minArr = orderedStudents.map((s) => studentMinSum.get(s.id) ?? 0);
    const maxArr = orderedStudents.map((s) => studentMaxSum.get(s.id) ?? 0);

    // In convert_sem1 mode, keep ranked totals anchored to the real Sem 1 + point range
    // instead of stretching from 0 up to 1000.
    let effectiveMinArr = minArr;
    let effectiveMaxArr = maxArr;
    if (mode === 'convert_sem1') {
      const anchorSums = orderedStudents.map((s) =>
        (studentSpecs.get(s.id) ?? []).reduce((acc, sp) => acc + sp.anchor, 0)
      );
      let natMin = Math.min(...anchorSums);
      let natMax = Math.max(...anchorSums);
      const natSpan = natMax - natMin;
      if (natSpan < N - 1) {
        const deficit = N - 1 - natSpan;
        natMax = natMax + Math.ceil(deficit / 2);
        natMin = natMin - Math.floor(deficit / 2);
      }
      const candMin = minArr.map((m) => Math.max(m, natMin));
      const candMax = maxArr.map((m) => Math.min(m, natMax));
      // Check feasibility of anchored bounds before adopting
      const testLb = new Array<number>(N).fill(0);
      const testUb = new Array<number>(N).fill(0);
      testLb[N - 1] = candMin[N - 1];
      for (let r = N - 2; r >= 0; r--) {
        testLb[r] = Math.max(candMin[r], testLb[r + 1] + 1);
      }
      testUb[0] = candMax[0];
      for (let r = 1; r < N; r++) {
        testUb[r] = Math.min(candMax[r], testUb[r - 1] - 1);
      }
      if (testLb.every((lb, idx) => lb <= testUb[idx])) {
        effectiveMinArr = candMin;
        effectiveMaxArr = candMax;
      }
    }

    // Feasibility bounds for strictly decreasing totals: T[0] > T[1] > ... > T[N-1]
    const lowerBound = new Array<number>(N).fill(0);
    const upperBound = new Array<number>(N).fill(0);
    lowerBound[N - 1] = effectiveMinArr[N - 1];
    for (let r = N - 2; r >= 0; r--) {
      lowerBound[r] = Math.max(effectiveMinArr[r], lowerBound[r + 1] + 1);
    }
    upperBound[0] = effectiveMaxArr[0];
    for (let r = 1; r < N; r++) {
      upperBound[r] = Math.min(effectiveMaxArr[r], upperBound[r - 1] - 1);
    }

    const isFeasible = lowerBound.every((lb, idx) => lb <= upperBound[idx]);
    const targetTotals = new Array<number>(N).fill(0);

    if (isFeasible) {
      for (let r = 0; r < N; r++) {
        const hiR = r === 0 ? upperBound[0] : Math.min(upperBound[r], targetTotals[r - 1] - 1);
        const loR = lowerBound[r];
        const avail = hiR - loR;

        if (r === 0) {
          // Leave subtle organic headroom below max so Rank 1 isn't pinned to ceiling on every subject
          const maxTopMargin =
            mode === 'convert_sem1'
              ? 0
              : avail > 4 * M
              ? Math.min(Math.max(3, Math.floor(M * 1.6)), Math.floor(avail * 0.15))
              : avail > 2 * M
              ? Math.min(Math.max(2, Math.floor(M * 0.7)), Math.floor(avail * 0.12))
              : 0;
          const topMargin = maxTopMargin > 0 ? randomInt(Math.min(3, maxTopMargin), maxTopMargin) : 0;
          targetTotals[0] = hiR - topMargin;
        } else {
          const remainingAfter = N - 1 - r;
          const avgExtra = avail / (remainingAfter + 1.4);
          const maxStepExtra =
            remainingAfter === 0
              ? Math.min(avail, Math.max(1, Math.floor(avail * 0.4)))
              : Math.min(avail, Math.max(1, Math.round(avgExtra * 1.75)));
          const extraDrop = maxStepExtra > 0 ? randomInt(0, maxStepExtra) : 0;
          targetTotals[r] = hiR - extraDrop;
        }
      }
    } else {
      warningMessage =
        'Rentang batas nilai saat ini terlalu sempit untuk membuat seluruh peringkat berbeda mutlak. Perlebar selisih Batas Terendah dan Maksimal.';
      for (let r = 0; r < N; r++) {
        const prevTarget = r > 0 ? targetTotals[r - 1] - 1 : maxArr[r];
        targetTotals[r] = Math.max(minArr[r], Math.min(maxArr[r], prevTarget));
      }
    }

    for (let r = 0; r < N; r++) {
      const s = orderedStudents[r];
      const specs = studentSpecs.get(s.id)!;
      const targetSum = targetTotals[r];
      const avgTarget = targetSum / M;

      let baseVals: number[];
      if (mode === 'convert_sem1') {
        const anchorSum = specs.reduce((acc, sp) => acc + sp.anchor, 0);
        const freeCount = specs.filter((sp) => !sp.preserved).length || 1;
        const shift = (targetSum - anchorSum) / freeCount;
        baseVals = specs.map((sp) => {
          if (sp.preserved) return sp.anchor;
          const shifted = Math.round(sp.anchor + shift + randomInt(-1, 1));
          return Math.max(sp.lo, Math.min(sp.hi, shifted));
        });
      } else {
        baseVals = specs.map((sp) => {
          if (sp.preserved) return sp.anchor;
          const spread = Math.min(6, Math.max(2, Math.floor((sp.hi - sp.lo) * 0.3)));
          const candidate = Math.round(avgTarget + randomInt(-spread, spread));
          return Math.max(sp.lo, Math.min(sp.hi, candidate));
        });
      }

      finalVectors.set(s.id, adjustVectorToSum(baseVals, specs, targetSum));
    }
  } else {
    // Standard Random Range or Convert Sem 1 mode, with strict unique total & average enforcement
    const order =
      mode === 'convert_sem1' ? students.map((s) => s.id) : shuffledStudentOrder;
    const usedSums = new Set<number>();
    const usedSignatures = new Set<string>();
    let collisionUnresolvable = false;

    // Seed usedSums & signatures with fully-locked (preserved) students first so their grades stay untouched
    // and newly generated students avoid colliding with them.
    const fullyPreservedSet = new Set<number>();
    for (const sid of order) {
      const specs = studentSpecs.get(sid)!;
      if (specs.every((sp) => sp.preserved)) {
        fullyPreservedSet.add(sid);
        const vals = specs.map((sp) => sp.anchor);
        const sum = vals.reduce((acc, v) => acc + v, 0);
        usedSums.add(sum);
        usedSignatures.add(vals.join(','));
        finalVectors.set(sid, vals);
      }
    }

    for (const sid of order) {
      if (fullyPreservedSet.has(sid)) continue;
      const specs = studentSpecs.get(sid)!;
      const minS = studentMinSum.get(sid) ?? 0;
      const maxS = studentMaxSum.get(sid) ?? 0;
      let vals = specs.map((sp) => sp.anchor);
      let currentSum = vals.reduce((acc, v) => acc + v, 0);

      if (strictUniqueTotals) {
        if (usedSums.has(currentSum)) {
          let chosenSum: number | null = null;
          const maxOffset = Math.max(maxS - currentSum, currentSum - minS) + 1;
          for (let offset = 1; offset <= maxOffset; offset++) {
            const up = currentSum + offset;
            const down = currentSum - offset;
            const pickUpFirst = Math.random() < 0.5;
            if (pickUpFirst) {
              if (up <= maxS && !usedSums.has(up)) {
                chosenSum = up;
                break;
              }
              if (down >= minS && !usedSums.has(down)) {
                chosenSum = down;
                break;
              }
            } else {
              if (down >= minS && !usedSums.has(down)) {
                chosenSum = down;
                break;
              }
              if (up <= maxS && !usedSums.has(up)) {
                chosenSum = up;
                break;
              }
            }
          }
          if (chosenSum !== null) {
            currentSum = chosenSum;
          } else {
            collisionUnresolvable = true;
          }
        }
        usedSums.add(currentSum);
      }

      vals = adjustVectorToSum(vals, specs, currentSum, mode !== 'convert_sem1');

      // Extra guard: avoid identical subject vector signatures across students
      let sig = vals.join(',');
      if (usedSignatures.has(sig) && (mode !== 'convert_sem1' || strictUniqueTotals)) {
        const freeIndices = specs
          .map((sp, idx) => (!sp.preserved ? idx : -1))
          .filter((idx) => idx >= 0);
        for (let attempt = 0; attempt < 20 && usedSignatures.has(sig) && freeIndices.length >= 2; attempt++) {
          const a = freeIndices[Math.floor(Math.random() * freeIndices.length)];
          const b = freeIndices[Math.floor(Math.random() * freeIndices.length)];
          if (a !== b && vals[a] + 1 <= specs[a].hi && vals[b] - 1 >= specs[b].lo) {
            vals[a] += 1;
            vals[b] -= 1;
            sig = vals.join(',');
          }
        }
      }
      usedSignatures.add(sig);
      finalVectors.set(sid, vals);
    }

    if (collisionUnresolvable) {
      warningMessage =
        'Rentang nilai terlalu sempit untuk membuat jumlah & rata-rata semua siswa berbeda. Perlebar batas nilai Min–Max.';
    }
  }

  // Write final cells & compute uniqueness stats
  const totalCountMap = new Map<number, number>();
  for (const s of students) {
    const specs = studentSpecs.get(s.id)!;
    const vec = finalVectors.get(s.id) ?? specs.map((sp) => sp.anchor);
    let sum = 0;
    specs.forEach((sp, idx) => {
      const score = vec[idx];
      sum += score;
      cells[cellKey(s.id, sp.mapelId)] = {
        score,
        sem1Score: sp.sem1,
        preservedExisting: sp.preserved,
      };
    });
    totalCountMap.set(sum, (totalCountMap.get(sum) ?? 0) + 1);
  }

  const uniqueTotalsCount = Array.from(totalCountMap.values()).filter((c) => c === 1).length;
  const hasDuplicateTotals = totalCountMap.size < students.length;

  return {
    cells,
    uniqueTotalsCount,
    totalStudents: students.length,
    hasDuplicateTotals,
    warningMessage,
  };
}

export function buildQuickGenerateNilaiBatch(params: {
  mode: GenerateNilaiMode;
  activeSemester: SemesterNumber;
  siswaList: Siswa[];
  mapelList: MataPelajaran[];
  existingNilaiList?: NilaiRecord[];
  allNilaiList?: NilaiRecord[];
  capaianTemplates: CapaianKompetensiTemplate[];
  minScore?: number;
  maxScore?: number;
  deltaMin?: number;
  deltaMax?: number;
  pinnedRankIds?: number[];
  strictUniqueTotals?: boolean;
  onlyEmpty?: boolean;
}): GenerateNilaiItem[] {
  const sem1Map = new Map<string, number>();
  (params.allNilaiList ?? [])
    .filter((n) => n.semester === 1)
    .forEach((n) => sem1Map.set(cellKey(n.siswaId, n.mapelId), n.nilaiAkhir));

  const existingActiveMap = new Map<string, number>();
  (params.existingNilaiList ?? []).forEach((n) =>
    existingActiveMap.set(cellKey(n.siswaId, n.mapelId), n.nilaiAkhir)
  );

  const minScore = clampScore(params.minScore ?? 75);
  const maxScore = clampScore(params.maxScore ?? 94);
  const preserveExisting = params.onlyEmpty ?? true;

  const generated = generateNilaiMatrix({
    mode: params.mode,
    students: params.siswaList,
    mapelList: params.mapelList,
    existingActiveMap,
    sem1ScoreMap: sem1Map,
    onlyEmpty: preserveExisting,
    randomMin: minScore,
    randomMax: maxScore,
    floorAtKktp: false,
    deltaMin: params.deltaMin ?? 2,
    deltaMax: params.deltaMax ?? 2,
    convMinLimit: minScore,
    convMaxLimit: maxScore,
    strictUniqueTotals: params.strictUniqueTotals ?? true,
    pinnedRankIds: params.pinnedRankIds ?? [],
  });

  const items: GenerateNilaiItem[] = [];
  for (const s of params.siswaList) {
    for (const m of params.mapelList) {
      const cell = generated.cells[cellKey(s.id, m.id)];
      if (!cell || cell.preservedExisting) continue;
      const finalScore = hitungNilaiAkhir(cell.score);
      items.push({
        siswaId: s.id,
        mapelId: m.id,
        semester: params.activeSemester,
        sumatifAkhir: finalScore,
        deskripsiCapaian: buildGeneratedDeskripsi(
          params.capaianTemplates,
          m,
          params.activeSemester,
          s.agama,
          finalScore
        ),
      });
    }
  }
  return items;
}
