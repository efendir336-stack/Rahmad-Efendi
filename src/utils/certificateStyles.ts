import { getSoftTintHex, getSoftTintRgba, hexToRgbTuple, normalizeHexColor } from '../types/raport';

export type CertificateTheme =
  | 'gold'
  | 'navy'
  | 'emerald'
  | 'crimson'
  | 'royal-purple'
  | 'bronze'
  | 'obsidian'
  | 'teal-modern'
  | 'batik-coklat'
  | 'garuda-merah'
  | 'sapphire-silver'
  | 'column';

export type CertificateFont =
  | 'classic-serif'
  | 'royal-roman'
  | 'calligraphy-script'
  | 'editorial-literary'
  | 'diplomatic-garamond'
  | 'modern-sans'
  | 'geometric-bold'
  | 'humanist-warm'
  | 'traditional-heritage'
  | 'official-ledger';

export type CertificateFrame =
  | 'taman-bunga'
  | 'sulur-mawar'
  | 'bunga-sakura'
  | 'ukir-teratai'
  | 'karangan-daun'
  | 'mahkota-flora'
  | 'klasik-ganda'
  | 'ukir-batik'
  | 'bingkai-medali'
  | 'sudut-lengkung'
  | 'pita-sudut'
  | 'art-deco'
  | 'garis-tri-lapis'
  | 'minimalis-eksekutif'
  | 'pilar-garuda'
  | 'mozaik-titik';

export type CertificateTitleOption =
  | 'SERTIFIKAT PENGHARGAAN'
  | 'PIAGAM PENGHARGAAN'
  | 'SERTIFIKAT PRESTASI AKADEMIK'
  | 'PIAGAM JUARA KELAS';

export interface CertificateThemeMeta {
  id: CertificateTheme;
  label: string;
  primaryHex: string;
  accentHex: string;
  softHex: string;
}

export const CERTIFICATE_THEME_OPTIONS: CertificateThemeMeta[] = [
  { id: 'gold', label: 'Emas Klasik', primaryHex: '#92400E', accentHex: '#D97706', softHex: '#FEF9EB' },
  { id: 'navy', label: 'Biru Akademik', primaryHex: '#1E3A8A', accentHex: '#2563EB', softHex: '#EFF6FF' },
  { id: 'emerald', label: 'Zamrud Prestasi', primaryHex: '#065F46', accentHex: '#10B981', softHex: '#ECFDF5' },
  { id: 'crimson', label: 'Merah Kehormatan', primaryHex: '#881337', accentHex: '#E11D48', softHex: '#FFF1F2' },
  { id: 'royal-purple', label: 'Ungu Kebangsawanan', primaryHex: '#4C1D95', accentHex: '#7C3AED', softHex: '#F5F3FF' },
  { id: 'bronze', label: 'Perunggu Antik', primaryHex: '#7C2D12', accentHex: '#C2410C', softHex: '#FFF7ED' },
  { id: 'obsidian', label: 'Hitam & Emas VIP', primaryHex: '#0F172A', accentHex: '#CA8A04', softHex: '#FEFCE8' },
  { id: 'teal-modern', label: 'Toska Nusantara', primaryHex: '#115E59', accentHex: '#0D9488', softHex: '#F0FDFA' },
  { id: 'batik-coklat', label: 'Sogan Batik Klasik', primaryHex: '#5C3A21', accentHex: '#A16207', softHex: '#FDF8F0' },
  { id: 'garuda-merah', label: 'Merah Putih', primaryHex: '#991B1B', accentHex: '#DC2626', softHex: '#FEF2F2' },
  { id: 'sapphire-silver', label: 'Safir & Perak', primaryHex: '#1E293B', accentHex: '#64748B', softHex: '#F8FAFC' },
  { id: 'column', label: 'Warna Kolom Raport', primaryHex: '#0F766E', accentHex: '#0F766E', softHex: '#F0FDFA' },
];

export interface CertificateFontMeta {
  id: CertificateFont;
  label: string;
  subtitle: string;
  titleFontFamily: string;
  nameFontFamily: string;
  bodyFontFamily: string;
  titleLetterSpacing: string;
  nameIsScript?: boolean;
  pdfTitleFont: 'times' | 'helvetica' | 'courier';
  pdfTitleStyle: 'bold' | 'bolditalic';
  pdfNameFont: 'times' | 'helvetica' | 'courier';
  pdfNameStyle: 'bold' | 'bolditalic';
  pdfBodyFont: 'times' | 'helvetica' | 'courier';
}

export const CERTIFICATE_FONT_OPTIONS: CertificateFontMeta[] = [
  {
    id: 'classic-serif',
    label: 'Klasik Resmi',
    subtitle: 'Playfair Display',
    titleFontFamily: '"Playfair Display", Georgia, serif',
    nameFontFamily: '"Playfair Display", Georgia, serif',
    bodyFontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
    titleLetterSpacing: '0.06em',
    pdfTitleFont: 'times',
    pdfTitleStyle: 'bold',
    pdfNameFont: 'times',
    pdfNameStyle: 'bold',
    pdfBodyFont: 'helvetica',
  },
  {
    id: 'royal-roman',
    label: 'Romawi Monumental',
    subtitle: 'Cinzel Engraved',
    titleFontFamily: '"Cinzel", Georgia, serif',
    nameFontFamily: '"Cinzel", Georgia, serif',
    bodyFontFamily: '"Lora", Georgia, serif',
    titleLetterSpacing: '0.11em',
    pdfTitleFont: 'times',
    pdfTitleStyle: 'bold',
    pdfNameFont: 'times',
    pdfNameStyle: 'bold',
    pdfBodyFont: 'times',
  },
  {
    id: 'calligraphy-script',
    label: 'Kaligrafi Elegan',
    subtitle: 'Great Vibes + Serif',
    titleFontFamily: '"Playfair Display", Georgia, serif',
    nameFontFamily: '"Great Vibes", "Cormorant Garamond", cursive',
    bodyFontFamily: '"Lora", Georgia, serif',
    titleLetterSpacing: '0.06em',
    nameIsScript: true,
    pdfTitleFont: 'times',
    pdfTitleStyle: 'bold',
    pdfNameFont: 'times',
    pdfNameStyle: 'bolditalic',
    pdfBodyFont: 'times',
  },
  {
    id: 'editorial-literary',
    label: 'Sastra Akademik',
    subtitle: 'Cormorant Garamond',
    titleFontFamily: '"Cormorant Garamond", Georgia, serif',
    nameFontFamily: '"Cormorant Garamond", Georgia, serif',
    bodyFontFamily: '"Cormorant Garamond", Georgia, serif',
    titleLetterSpacing: '0.09em',
    pdfTitleFont: 'times',
    pdfTitleStyle: 'bolditalic',
    pdfNameFont: 'times',
    pdfNameStyle: 'bolditalic',
    pdfBodyFont: 'times',
  },
  {
    id: 'diplomatic-garamond',
    label: 'Piagam Diplomatik',
    subtitle: 'EB Garamond',
    titleFontFamily: '"EB Garamond", Georgia, serif',
    nameFontFamily: '"EB Garamond", Georgia, serif',
    bodyFontFamily: '"EB Garamond", Georgia, serif',
    titleLetterSpacing: '0.07em',
    pdfTitleFont: 'times',
    pdfTitleStyle: 'bold',
    pdfNameFont: 'times',
    pdfNameStyle: 'bolditalic',
    pdfBodyFont: 'times',
  },
  {
    id: 'modern-sans',
    label: 'Modern Profesional',
    subtitle: 'Plus Jakarta Sans',
    titleFontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
    nameFontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
    bodyFontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
    titleLetterSpacing: '0.05em',
    pdfTitleFont: 'helvetica',
    pdfTitleStyle: 'bold',
    pdfNameFont: 'helvetica',
    pdfNameStyle: 'bold',
    pdfBodyFont: 'helvetica',
  },
  {
    id: 'geometric-bold',
    label: 'Geometris Tegas',
    subtitle: 'Montserrat',
    titleFontFamily: '"Montserrat", system-ui, sans-serif',
    nameFontFamily: '"Montserrat", system-ui, sans-serif',
    bodyFontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
    titleLetterSpacing: '0.1em',
    pdfTitleFont: 'helvetica',
    pdfTitleStyle: 'bold',
    pdfNameFont: 'helvetica',
    pdfNameStyle: 'bold',
    pdfBodyFont: 'helvetica',
  },
  {
    id: 'humanist-warm',
    label: 'Humanis Hangat',
    subtitle: 'Lora Serif',
    titleFontFamily: '"Lora", Georgia, serif',
    nameFontFamily: '"Lora", Georgia, serif',
    bodyFontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
    titleLetterSpacing: '0.05em',
    pdfTitleFont: 'times',
    pdfTitleStyle: 'bold',
    pdfNameFont: 'times',
    pdfNameStyle: 'bold',
    pdfBodyFont: 'helvetica',
  },
  {
    id: 'traditional-heritage',
    label: 'Warisan Klasik',
    subtitle: 'Merriweather',
    titleFontFamily: '"Merriweather", Georgia, serif',
    nameFontFamily: '"Merriweather", Georgia, serif',
    bodyFontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
    titleLetterSpacing: '0.04em',
    pdfTitleFont: 'times',
    pdfTitleStyle: 'bold',
    pdfNameFont: 'times',
    pdfNameStyle: 'bold',
    pdfBodyFont: 'helvetica',
  },
  {
    id: 'official-ledger',
    label: 'Akta Resmi',
    subtitle: 'IBM Plex Serif & Mono',
    titleFontFamily: '"IBM Plex Serif", Georgia, serif',
    nameFontFamily: '"IBM Plex Serif", Georgia, serif',
    bodyFontFamily: '"IBM Plex Mono", monospace',
    titleLetterSpacing: '0.06em',
    pdfTitleFont: 'times',
    pdfTitleStyle: 'bold',
    pdfNameFont: 'courier',
    pdfNameStyle: 'bold',
    pdfBodyFont: 'courier',
  },
];

export interface CertificateFrameMeta {
  id: CertificateFrame;
  label: string;
  desc: string;
}

export const CERTIFICATE_FRAME_OPTIONS: CertificateFrameMeta[] = [
  { id: 'taman-bunga', label: 'Taman Bunga Klasik', desc: 'Buket mawar sudut & sulur daun' },
  { id: 'sulur-mawar', label: 'Sulur Mawar Elegan', desc: 'Sulur melengkung & bunga mekar' },
  { id: 'bunga-sakura', label: 'Kelopak Bunga Sakura', desc: 'Ranting bunga 5 kelopak halus' },
  { id: 'ukir-teratai', label: 'Bunga Teratai Kerajaan', desc: 'Teratai simetris & mahkota ukir' },
  { id: 'karangan-daun', label: 'Karangan Bunga & Daun', desc: 'Untaian daun laurel & bunga sudut' },
  { id: 'mahkota-flora', label: 'Mahkota Flora Prestasi', desc: 'Lengkungan bunga atas & mutiara' },
  { id: 'klasik-ganda', label: 'Sulur & Roset Klasik', desc: 'Garis ganda dengan ukiran sulur' },
  { id: 'ukir-batik', label: 'Batik Kawung & Bunga', desc: 'Motif bunga kawung nusantara' },
  { id: 'bingkai-medali', label: 'Lencana & Bunga Emas', desc: 'Medali sudut berlapis daun laurel' },
  { id: 'sudut-lengkung', label: 'Filigree Lengkung Flora', desc: 'Lengkung baroque & kuncup bunga' },
  { id: 'pita-sudut', label: 'Pita & Buket Sudut', desc: 'Pita diagonal dengan aksen bunga' },
  { id: 'art-deco', label: 'Art Deco & Kipas Teratai', desc: 'Geometris berjenjang & kipas flora' },
  { id: 'garis-tri-lapis', label: 'Tiga Lapis & Kuntum', desc: '3 garis presisi & bunga sudut' },
  { id: 'minimalis-eksekutif', label: 'Eksekutif & Flora Halus', desc: 'Balok tegas dengan lambang bunga' },
  { id: 'pilar-garuda', label: 'Pilar Ukir & Bunga', desc: 'Pilar simetris dengan ukiran flora' },
  { id: 'mozaik-titik', label: 'Renda Mutiara & Bunga', desc: 'Bingkai titik mutiara & roset' },
];

export const CERTIFICATE_TITLE_OPTIONS: CertificateTitleOption[] = [
  'SERTIFIKAT PENGHARGAAN',
  'PIAGAM PENGHARGAAN',
  'SERTIFIKAT PRESTASI AKADEMIK',
  'PIAGAM JUARA KELAS',
];

export function resolveCertificateThemeColors(
  theme: CertificateTheme,
  columnColorHex?: string
): {
  primaryHex: string;
  accentHex: string;
  softHex: string;
  softCss: string;
  primaryRgb: [number, number, number];
  accentRgb: [number, number, number];
  softRgb: [number, number, number];
} {
  if (theme === 'column') {
    const clean = normalizeHexColor(columnColorHex, '#0F766E');
    const softHex = getSoftTintHex(clean, 0.1);
    return {
      primaryHex: clean,
      accentHex: clean,
      softHex,
      softCss: getSoftTintRgba(clean, 0.09),
      primaryRgb: hexToRgbTuple(clean),
      accentRgb: hexToRgbTuple(clean),
      softRgb: hexToRgbTuple(softHex),
    };
  }

  const found =
    CERTIFICATE_THEME_OPTIONS.find((t) => t.id === theme) ?? CERTIFICATE_THEME_OPTIONS[0];
  return {
    primaryHex: found.primaryHex,
    accentHex: found.accentHex,
    softHex: found.softHex,
    softCss: found.softHex,
    primaryRgb: hexToRgbTuple(found.primaryHex),
    accentRgb: hexToRgbTuple(found.accentHex),
    softRgb: hexToRgbTuple(found.softHex),
  };
}

export function resolveCertificateFontMeta(fontId?: CertificateFont): CertificateFontMeta {
  return (
    CERTIFICATE_FONT_OPTIONS.find((f) => f.id === fontId) ?? CERTIFICATE_FONT_OPTIONS[0]
  );
}
