import React from 'react';
import type { CertificateFrame } from '../utils/certificateStyles';

interface CertificateFrameSvgProps {
  frame: CertificateFrame;
  primaryColor: string;
  accentColor: string;
  compact?: boolean;
}

const CORNERS_ROTATED: Array<{ x: number; y: number; sx: number; sy: number }> = [
  { x: 0, y: 0, sx: 1, sy: 1 },
  { x: 1000, y: 0, sx: -1, sy: 1 },
  { x: 0, y: 700, sx: 1, sy: -1 },
  { x: 1000, y: 700, sx: -1, sy: -1 },
];

/**
 * Multi-layered blooming rose / rosette at (cx, cy)
 */
const RoseBloom: React.FC<{
  cx: number;
  cy: number;
  r: number;
  primaryColor: string;
  accentColor: string;
  strokeW: number;
}> = ({ cx, cy, r, primaryColor, accentColor, strokeW }) => {
  const outerAngles = [0, 45, 90, 135, 180, 225, 270, 315];
  const innerAngles = [30, 90, 150, 210, 270, 330];

  return (
    <g transform={`translate(${cx}, ${cy})`}>
      {outerAngles.map((deg) => (
        <path
          key={`o-${deg}`}
          transform={`rotate(${deg})`}
          d={`M 0,0 C ${-r * 0.42},${-r * 0.42} ${-r * 0.44},${-r * 0.96} 0,${-r} C ${r * 0.44},${-r * 0.96} ${r * 0.42},${-r * 0.42} 0,0 Z`}
          fill="#FFFFFF"
          stroke={primaryColor}
          strokeWidth={strokeW}
          strokeLinejoin="round"
        />
      ))}
      {outerAngles.map((deg) => (
        <path
          key={`ot-${deg}`}
          transform={`rotate(${deg})`}
          d={`M 0,0 C ${-r * 0.42},${-r * 0.42} ${-r * 0.44},${-r * 0.96} 0,${-r} C ${r * 0.44},${-r * 0.96} ${r * 0.42},${-r * 0.42} 0,0 Z`}
          fill={accentColor}
          fillOpacity={0.18}
        />
      ))}
      {innerAngles.map((deg) => (
        <path
          key={`i-${deg}`}
          transform={`rotate(${deg})`}
          d={`M 0,0 C ${-r * 0.3},${-r * 0.28} ${-r * 0.3},${-r * 0.65} 0,${-r * 0.68} C ${r * 0.3},${-r * 0.65} ${r * 0.3},${-r * 0.28} 0,0 Z`}
          fill="#FFFFFF"
          stroke={accentColor}
          strokeWidth={strokeW * 0.85}
        />
      ))}
      {innerAngles.map((deg) => (
        <path
          key={`it-${deg}`}
          transform={`rotate(${deg})`}
          d={`M 0,0 C ${-r * 0.3},${-r * 0.28} ${-r * 0.3},${-r * 0.65} 0,${-r * 0.68} C ${r * 0.3},${-r * 0.65} ${r * 0.3},${-r * 0.28} 0,0 Z`}
          fill={primaryColor}
          fillOpacity={0.16}
        />
      ))}
      <circle cx={0} cy={0} r={r * 0.24} fill={accentColor} stroke={primaryColor} strokeWidth={strokeW * 0.8} />
      <circle cx={0} cy={0} r={r * 0.1} fill="#FFFFFF" />
    </g>
  );
};

/**
 * 5-petal sakura blossom with notched tips and stamens
 */
const SakuraFlower: React.FC<{
  cx: number;
  cy: number;
  r: number;
  rotate?: number;
  primaryColor: string;
  accentColor: string;
  strokeW: number;
}> = ({ cx, cy, r, rotate = 0, primaryColor, accentColor, strokeW }) => {
  const petals = [0, 72, 144, 216, 288];
  return (
    <g transform={`translate(${cx}, ${cy}) rotate(${rotate})`}>
      {petals.map((deg) => (
        <g key={deg} transform={`rotate(${deg})`}>
          <path
            d={`M 0,0 C ${-r * 0.34},${-r * 0.36} ${-r * 0.45},${-r * 0.84} ${-r * 0.14},${-r * 0.98} L 0,${-r * 0.84} L ${r * 0.14},${-r * 0.98} C ${r * 0.45},${-r * 0.84} ${r * 0.34},${-r * 0.36} 0,0 Z`}
            fill="#FFFFFF"
            stroke={primaryColor}
            strokeWidth={strokeW * 0.9}
            strokeLinejoin="round"
          />
          <path
            d={`M 0,0 C ${-r * 0.34},${-r * 0.36} ${-r * 0.45},${-r * 0.84} ${-r * 0.14},${-r * 0.98} L 0,${-r * 0.84} L ${r * 0.14},${-r * 0.98} C ${r * 0.45},${-r * 0.84} ${r * 0.34},${-r * 0.36} 0,0 Z`}
            fill={accentColor}
            fillOpacity={0.22}
          />
        </g>
      ))}
      {[18, 90, 162, 234, 306].map((deg) => (
        <g key={`st-${deg}`} transform={`rotate(${deg})`}>
          <line x1={0} y1={0} x2={0} y2={-r * 0.42} stroke={primaryColor} strokeWidth={strokeW * 0.65} />
          <circle cx={0} cy={-r * 0.44} r={r * 0.06} fill={accentColor} />
        </g>
      ))}
      <circle cx={0} cy={0} r={r * 0.16} fill={primaryColor} />
      <circle cx={0} cy={0} r={r * 0.07} fill="#FFFFFF" />
    </g>
  );
};

/**
 * Veined botanical leaf oriented along angle (deg) from base (x, y)
 */
const BotanicalLeaf: React.FC<{
  x: number;
  y: number;
  len: number;
  width: number;
  deg: number;
  primaryColor: string;
  accentColor: string;
  strokeW: number;
}> = ({ x, y, len, width, deg, primaryColor, accentColor, strokeW }) => (
  <g transform={`translate(${x}, ${y}) rotate(${deg})`}>
    <path
      d={`M 0,0 C ${len * 0.32},${-width} ${len * 0.72},${-width * 0.8} ${len},0 C ${len * 0.72},${width * 0.8} ${len * 0.32},${width} 0,0 Z`}
      fill="#FFFFFF"
      stroke={primaryColor}
      strokeWidth={strokeW * 0.85}
      strokeLinejoin="round"
    />
    <path
      d={`M 0,0 C ${len * 0.32},${-width} ${len * 0.72},${-width * 0.8} ${len},0 C ${len * 0.72},${width * 0.8} ${len * 0.32},${width} 0,0 Z`}
      fill={accentColor}
      fillOpacity={0.25}
    />
    <line x1={0} y1={0} x2={len * 0.82} y2={0} stroke={primaryColor} strokeWidth={strokeW * 0.55} />
  </g>
);

/**
 * Symmetrical 7-petal lotus ornament
 */
const LotusOrnament: React.FC<{
  cx: number;
  cy: number;
  scale?: number;
  rotate?: number;
  primaryColor: string;
  accentColor: string;
  strokeW: number;
}> = ({ cx, cy, scale = 1, rotate = 0, primaryColor, accentColor, strokeW }) => (
  <g transform={`translate(${cx}, ${cy}) rotate(${rotate}) scale(${scale})`}>
    {[-54, 54].map((deg) => (
      <path
        key={`l3-${deg}`}
        transform={`rotate(${deg})`}
        d="M 0,0 C -8,-14 -6,-28 0,-34 C 6,-28 8,-14 0,0 Z"
        fill="#FFFFFF"
        stroke={primaryColor}
        strokeWidth={strokeW * 0.9}
      />
    ))}
    {[-28, 28].map((deg) => (
      <g key={`l2-${deg}`} transform={`rotate(${deg})`}>
        <path
          d="M 0,0 C -9,-16 -8,-32 0,-40 C 8,-32 9,-16 0,0 Z"
          fill="#FFFFFF"
          stroke={primaryColor}
          strokeWidth={strokeW}
        />
        <path
          d="M 0,0 C -9,-16 -8,-32 0,-40 C 8,-32 9,-16 0,0 Z"
          fill={accentColor}
          fillOpacity={0.28}
        />
      </g>
    ))}
    <path
      d="M 0,2 C -11,-18 -10,-38 0,-48 C 10,-38 11,-18 0,2 Z"
      fill="#FFFFFF"
      stroke={primaryColor}
      strokeWidth={strokeW * 1.1}
    />
    <path
      d="M 0,2 C -11,-18 -10,-38 0,-48 C 10,-38 11,-18 0,2 Z"
      fill={primaryColor}
      fillOpacity={0.18}
    />
    <path
      d="M -22,2 C -14,-5 -6,-2 0,2 C 6,-2 14,-5 22,2"
      fill="none"
      stroke={accentColor}
      strokeWidth={strokeW}
      strokeLinecap="round"
    />
    <circle cx={0} cy={2} r={4} fill={accentColor} stroke={primaryColor} strokeWidth={strokeW * 0.7} />
  </g>
);

export const CertificateFrameSvg: React.FC<CertificateFrameSvgProps> = ({
  frame,
  primaryColor,
  accentColor,
  compact = false,
}) => {
  const swOuter = compact ? 10 : 4.2;
  const swInner = compact ? 5 : 1.8;
  const swFlora = compact ? 4.5 : 1.65;

  return (
    <svg
      viewBox="0 0 1000 700"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    >
      {/* 1. TAMAN BUNGA KLASIK — Tucked cleanly to outer corners & perimeter */}
      {frame === 'taman-bunga' && (
        <>
          <rect x="14" y="14" width="972" height="672" rx="10" fill="none" stroke={primaryColor} strokeWidth={swOuter} />
          <rect x="24" y="24" width="952" height="652" rx="6" fill="none" stroke={accentColor} strokeWidth={swInner} />
          <rect x="31" y="31" width="938" height="638" rx="4" fill="none" stroke={primaryColor} strokeOpacity={0.35} strokeWidth={swInner * 0.7} />

          {CORNERS_ROTATED.map(({ x, y, sx, sy }, idx) => (
            <g key={idx} transform={`translate(${x}, ${y}) scale(${sx}, ${sy})`}>
              <path
                d="M 32,32 C 62,21 92,20 124,23 M 32,32 C 21,62 20,92 23,124"
                fill="none"
                stroke={primaryColor}
                strokeWidth={swFlora}
                strokeLinecap="round"
              />
              <BotanicalLeaf x={64} y={24} len={22} width={6} deg={-14} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <BotanicalLeaf x={94} y={23} len={18} width={5.2} deg={12} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <BotanicalLeaf x={24} y={64} len={22} width={6} deg={104} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <BotanicalLeaf x={23} y={94} len={18} width={5.2} deg={78} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <BotanicalLeaf x={44} y={44} len={18} width={6} deg={45} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />

              <SakuraFlower cx={78} cy={25} r={9.5} rotate={15} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <SakuraFlower cx={25} cy={78} r={9.5} rotate={45} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <RoseBloom cx={29} cy={29} r={19} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
            </g>
          ))}

          {[22, 678].map((cy, idx) => (
            <g key={`crest-${idx}`}>
              <BotanicalLeaf x={480} y={cy} len={24} width={5.5} deg={180} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <BotanicalLeaf x={520} y={cy} len={24} width={5.5} deg={0} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <SakuraFlower cx={500} cy={cy} r={11} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
            </g>
          ))}
        </>
      )}

      {/* 2. SULUR MAWAR ELEGAN — Graceful S-scroll Vines hugging outer corners */}
      {frame === 'sulur-mawar' && (
        <>
          <rect x="16" y="16" width="968" height="668" fill="none" stroke={primaryColor} strokeWidth={swOuter * 0.95} />
          <rect x="26" y="26" width="948" height="648" fill="none" stroke={accentColor} strokeWidth={swInner} />

          {[16, 984].map((xPos, i) => (
            <RoseBloom key={`side-${i}`} cx={xPos} cy={350} r={11} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora * 0.8} />
          ))}

          {CORNERS_ROTATED.map(({ x, y, sx, sy }, idx) => (
            <g key={idx} transform={`translate(${x}, ${y}) scale(${sx}, ${sy})`}>
              <path
                d="M 24,24 C 56,16 86,36 118,22 C 128,18 134,27 123,31"
                fill="none"
                stroke={primaryColor}
                strokeWidth={swFlora * 1.05}
                strokeLinecap="round"
              />
              <path
                d="M 24,24 C 16,56 36,86 22,118 C 18,128 27,134 31,123"
                fill="none"
                stroke={primaryColor}
                strokeWidth={swFlora * 1.05}
                strokeLinecap="round"
              />
              <BotanicalLeaf x={62} y={24} len={19} width={5.5} deg={-22} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <BotanicalLeaf x={92} y={27} len={17} width={5} deg={14} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <BotanicalLeaf x={24} y={62} len={19} width={5.5} deg={112} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <BotanicalLeaf x={27} y={92} len={17} width={5} deg={76} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />

              <RoseBloom cx={32} cy={32} r={18} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <SakuraFlower cx={82} cy={26} r={9} rotate={20} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <SakuraFlower cx={26} cy={82} r={9} rotate={50} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
            </g>
          ))}
        </>
      )}

      {/* 3. KELOPAK BUNGA SAKURA — Branching Blossoms hugging outer border */}
      {frame === 'bunga-sakura' && (
        <>
          <rect x="18" y="18" width="964" height="664" rx="16" fill="none" stroke={primaryColor} strokeWidth={swInner * 1.4} />
          <rect x="27" y="27" width="946" height="646" rx="11" fill="none" stroke={accentColor} strokeWidth={swInner * 0.9} strokeDasharray="6 4" />

          {CORNERS_ROTATED.map(({ x, y, sx, sy }, idx) => (
            <g key={idx} transform={`translate(${x}, ${y}) scale(${sx}, ${sy})`}>
              <path
                d="M 22,22 Q 66,20 116,28 M 22,22 Q 20,66 28,116"
                fill="none"
                stroke={primaryColor}
                strokeWidth={swFlora * 1.1}
                strokeLinecap="round"
              />
              <BotanicalLeaf x={58} y={24} len={18} width={5} deg={-14} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <BotanicalLeaf x={24} y={58} len={18} width={5} deg={104} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />

              <SakuraFlower cx={30} cy={30} r={18} rotate={12} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <SakuraFlower cx={72} cy={25} r={11.5} rotate={36} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <SakuraFlower cx={25} cy={72} r={11.5} rotate={52} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <SakuraFlower cx={106} cy={27} r={8} rotate={18} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <SakuraFlower cx={27} cy={106} r={8} rotate={65} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
            </g>
          ))}

          {[20, 680].map((cy, i) => (
            <g key={`sb-${i}`}>
              <SakuraFlower cx={472} cy={cy} r={7.5} rotate={20} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <SakuraFlower cx={500} cy={cy} r={11} rotate={0} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <SakuraFlower cx={528} cy={cy} r={7.5} rotate={40} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
            </g>
          ))}
        </>
      )}

      {/* 4. BUNGA TERATAI KERAJAAN — Symmetrical Lotus Crests along perimeter */}
      {frame === 'ukir-teratai' && (
        <>
          <rect x="14" y="14" width="972" height="672" fill="none" stroke={primaryColor} strokeWidth={swOuter} />
          <rect x="25" y="25" width="950" height="650" fill="none" stroke={accentColor} strokeWidth={swInner} />
          <rect x="33" y="33" width="934" height="634" fill="none" stroke={primaryColor} strokeWidth={swInner * 0.75} />

          {[
            { cx: 34, cy: 34, rot: 135 },
            { cx: 966, cy: 34, rot: 225 },
            { cx: 34, cy: 666, rot: 45 },
            { cx: 966, cy: 666, rot: 315 },
          ].map(({ cx, cy, rot }, i) => (
            <g key={i}>
              <circle cx={cx} cy={cy} r={12} fill="#FFFFFF" stroke={accentColor} strokeWidth={swInner} />
              <LotusOrnament cx={cx} cy={cy} scale={0.76} rotate={rot} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
            </g>
          ))}

          <LotusOrnament cx={500} cy={26} scale={0.65} rotate={180} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
          <LotusOrnament cx={500} cy={674} scale={0.65} rotate={0} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
          <LotusOrnament cx={26} cy={350} scale={0.56} rotate={90} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
          <LotusOrnament cx={974} cy={350} scale={0.56} rotate={270} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
        </>
      )}

      {/* 5. KARANGAN BUNGA & DAUN — Compact Laurel Wreath Garlands in corners */}
      {frame === 'karangan-daun' && (
        <>
          <rect x="16" y="16" width="968" height="668" rx="12" fill="none" stroke={primaryColor} strokeWidth={swOuter * 0.9} />
          <rect x="26" y="26" width="948" height="648" rx="8" fill="none" stroke={accentColor} strokeWidth={swInner} />

          {CORNERS_ROTATED.map(({ x, y, sx, sy }, idx) => (
            <g key={idx} transform={`translate(${x}, ${y}) scale(${sx}, ${sy})`}>
              <path d="M 28,28 Q 78,21 128,24 M 28,28 Q 21,78 24,128" fill="none" stroke={primaryColor} strokeWidth={swFlora} />
              {[48, 70, 92, 112].map((d, k) => (
                <React.Fragment key={`lh-${k}`}>
                  <BotanicalLeaf x={d} y={23} len={16} width={4.6} deg={-30} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
                  <BotanicalLeaf x={d} y={25} len={15} width={4.4} deg={26} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
                  <BotanicalLeaf x={23} y={d} len={16} width={4.6} deg={120} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
                  <BotanicalLeaf x={25} y={d} len={15} width={4.4} deg={64} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
                </React.Fragment>
              ))}
              <RoseBloom cx={29} cy={29} r={17} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
            </g>
          ))}

          <g transform="translate(500, 676)">
            {[-1, 1].map((dir) => (
              <g key={dir} transform={`scale(${dir}, 1)`}>
                <path d="M 12,0 Q 40,-3 68,-10" fill="none" stroke={primaryColor} strokeWidth={swFlora} />
                <BotanicalLeaf x={22} y={-2} len={15} width={4.5} deg={-36} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
                <BotanicalLeaf x={40} y={-5} len={14} width={4.2} deg={-34} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              </g>
            ))}
            <SakuraFlower cx={0} cy={-2} r={10} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
          </g>
        </>
      )}

      {/* 6. MAHKOTA FLORA PRESTASI — Floral Arch + Pearl Border + Corner Bouquets */}
      {frame === 'mahkota-flora' && (
        <>
          <rect x="13" y="13" width="974" height="674" rx="14" fill="none" stroke={primaryColor} strokeWidth={swOuter} />
          <rect x="23" y="23" width="954" height="654" rx="10" fill="none" stroke={accentColor} strokeWidth={swInner * 1.3} strokeDasharray={compact ? '6 10' : '2 8'} strokeLinecap="round" />
          <rect x="32" y="32" width="936" height="636" rx="6" fill="none" stroke={primaryColor} strokeWidth={swInner * 0.8} />

          {CORNERS_ROTATED.map(({ x, y, sx, sy }, idx) => (
            <g key={idx} transform={`translate(${x}, ${y}) scale(${sx}, ${sy})`}>
              <BotanicalLeaf x={46} y={27} len={22} width={6} deg={-12} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <BotanicalLeaf x={27} y={46} len={22} width={6} deg={102} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <BotanicalLeaf x={38} y={38} len={19} width={5.8} deg={45} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <RoseBloom cx={29} cy={29} r={18.5} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <circle cx={75} cy={24} r={3.5} fill={accentColor} />
              <circle cx={24} cy={75} r={3.5} fill={accentColor} />
            </g>
          ))}

          <g transform="translate(500, 23)">
            <path d="M -82,3 Q -40,-13 0,-9 Q 40,-13 82,3" fill="none" stroke={primaryColor} strokeWidth={swFlora} />
            <BotanicalLeaf x={-28} y={-6} len={20} width={5} deg={170} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
            <BotanicalLeaf x={28} y={-6} len={20} width={5} deg={10} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
            <SakuraFlower cx={-42} cy={-3} r={8.5} rotate={-15} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
            <SakuraFlower cx={42} cy={-3} r={8.5} rotate={15} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
            <RoseBloom cx={0} cy={-6} r={13} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
          </g>
        </>
      )}

      {/* 7. SULUR & ROSET KLASIK */}
      {frame === 'klasik-ganda' && (
        <>
          <rect x="15" y="15" width="970" height="670" fill="none" stroke={primaryColor} strokeWidth={swOuter} />
          <rect x="27" y="27" width="946" height="646" fill="none" stroke={accentColor} strokeWidth={swInner} />
          {CORNERS_ROTATED.map(({ x, y, sx, sy }, idx) => (
            <g key={idx} transform={`translate(${x}, ${y}) scale(${sx}, ${sy})`}>
              <path
                d="M 38,76 C 38,42 42,38 76,38 C 58,38 48,48 48,66"
                fill="none"
                stroke={primaryColor}
                strokeWidth={swFlora * 1.1}
              />
              <SakuraFlower cx={31} cy={31} r={12.5} rotate={45} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
            </g>
          ))}
        </>
      )}

      {/* 8. BATIK KAWUNG & BUNGA */}
      {frame === 'ukir-batik' && (
        <>
          <rect x="16" y="16" width="968" height="668" fill="none" stroke={primaryColor} strokeWidth={swOuter} />
          <rect x="28" y="28" width="944" height="644" fill="none" stroke={accentColor} strokeWidth={swInner} strokeDasharray="10 4" />
          <rect x="36" y="36" width="928" height="628" fill="none" stroke={primaryColor} strokeWidth={swInner * 0.85} />
          {[
            [28, 28],
            [972, 28],
            [28, 672],
            [972, 672],
          ].map(([cx, cy], i) => (
            <g key={i} transform={`translate(${cx}, ${cy})`}>
              {[0, 90, 180, 270].map((deg) => (
                <ellipse
                  key={deg}
                  transform={`rotate(${deg})`}
                  cx={0}
                  cy={-9.5}
                  rx={4.8}
                  ry={9.5}
                  fill="#FFFFFF"
                  stroke={primaryColor}
                  strokeWidth={swFlora}
                />
              ))}
              {[0, 90, 180, 270].map((deg) => (
                <ellipse
                  key={`t-${deg}`}
                  transform={`rotate(${deg})`}
                  cx={0}
                  cy={-9.5}
                  rx={4.8}
                  ry={9.5}
                  fill={accentColor}
                  fillOpacity={0.28}
                />
              ))}
              <circle cx={0} cy={0} r={4} fill={accentColor} stroke={primaryColor} strokeWidth={swFlora * 0.7} />
            </g>
          ))}
          <LotusOrnament cx={500} cy={24} scale={0.55} rotate={180} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
          <LotusOrnament cx={500} cy={676} scale={0.55} rotate={0} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
        </>
      )}

      {/* 9. LENCANA & BUNGA EMAS */}
      {frame === 'bingkai-medali' && (
        <>
          <rect x="16" y="16" width="968" height="668" fill="none" stroke={primaryColor} strokeWidth={swOuter} />
          <rect x="28" y="28" width="944" height="644" fill="none" stroke={accentColor} strokeWidth={swInner} />
          {CORNERS_ROTATED.map(({ x, y, sx, sy }, idx) => (
            <g key={idx} transform={`translate(${x}, ${y}) scale(${sx}, ${sy})`}>
              <BotanicalLeaf x={44} y={28} len={20} width={5.5} deg={-12} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <BotanicalLeaf x={28} y={44} len={20} width={5.5} deg={102} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <circle cx={28} cy={28} r={compact ? 20 : 14} fill="#FFFFFF" stroke={primaryColor} strokeWidth={swFlora} />
              <SakuraFlower cx={28} cy={28} r={10.5} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora * 0.85} />
            </g>
          ))}
          <RoseBloom cx={500} cy={20} r={12} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
        </>
      )}

      {/* 10. FILIGREE LENGKUNG FLORA */}
      {frame === 'sudut-lengkung' && (
        <>
          <rect x="16" y="16" width="968" height="668" rx="28" ry="28" fill="none" stroke={primaryColor} strokeWidth={swOuter} />
          <rect x="28" y="28" width="944" height="644" rx="20" ry="20" fill="none" stroke={accentColor} strokeWidth={swInner} />
          {CORNERS_ROTATED.map(({ x, y, sx, sy }, idx) => (
            <g key={idx} transform={`translate(${x}, ${y}) scale(${sx}, ${sy})`}>
              <path d="M 28,74 A 46,46 0 0,0 74,28" fill="none" stroke={primaryColor} strokeWidth={swFlora} />
              <BotanicalLeaf x={54} y={35} len={16} width={4.6} deg={-15} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <BotanicalLeaf x={35} y={54} len={16} width={4.6} deg={105} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
              <SakuraFlower cx={42} cy={42} r={10.5} rotate={45} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
            </g>
          ))}
        </>
      )}

      {/* 11. PITA & BUKET SUDUT */}
      {frame === 'pita-sudut' && (
        <>
          <rect x="15" y="15" width="970" height="670" fill="none" stroke={primaryColor} strokeWidth={swInner * 1.4} />
          <rect x="26" y="26" width="948" height="648" fill="none" stroke={accentColor} strokeWidth={swInner} />
          <polygon points="15,15 84,15 15,84" fill={primaryColor} />
          <polygon points="15,15 58,15 15,58" fill={accentColor} />
          <polygon points="985,685 916,685 985,616" fill={primaryColor} />
          <polygon points="985,685 942,685 985,642" fill={accentColor} />
          <polygon points="985,15 924,15 985,76" fill={accentColor} fillOpacity={0.85} />
          <polygon points="15,685 76,685 15,624" fill={accentColor} fillOpacity={0.85} />
          <RoseBloom cx={38} cy={38} r={11} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
          <RoseBloom cx={962} cy={662} r={11} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
          <SakuraFlower cx={962} cy={38} r={9.5} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
          <SakuraFlower cx={38} cy={662} r={9.5} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
        </>
      )}

      {/* 12. ART DECO & KIPAS TERATAI */}
      {frame === 'art-deco' && (
        <>
          <rect x="15" y="15" width="970" height="670" fill="none" stroke={primaryColor} strokeWidth={swOuter * 0.9} />
          <rect x="25" y="25" width="950" height="650" fill="none" stroke={accentColor} strokeWidth={swInner} />
          <rect x="34" y="34" width="932" height="632" fill="none" stroke={primaryColor} strokeWidth={swInner * 0.9} />
          {[
            { cx: 33, cy: 33, rot: 135 },
            { cx: 967, cy: 33, rot: 225 },
            { cx: 33, cy: 667, rot: 45 },
            { cx: 967, cy: 667, rot: 315 },
          ].map(({ cx, cy, rot }, i) => (
            <LotusOrnament key={i} cx={cx} cy={cy} scale={0.62} rotate={rot} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
          ))}
        </>
      )}

      {/* 13. TIGA LAPIS & KUNTUM */}
      {frame === 'garis-tri-lapis' && (
        <>
          <rect x="14" y="14" width="972" height="672" fill="none" stroke={primaryColor} strokeWidth={swOuter} />
          <rect x="24" y="24" width="952" height="652" fill="none" stroke={accentColor} strokeWidth={swInner * 1.1} />
          <rect x="33" y="33" width="934" height="634" fill="none" stroke={primaryColor} strokeWidth={swInner * 0.75} />
          {[
            [33, 33],
            [967, 33],
            [33, 667],
            [967, 667],
          ].map(([cx, cy], i) => (
            <SakuraFlower key={i} cx={cx} cy={cy} r={10.5} rotate={i * 15} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
          ))}
        </>
      )}

      {/* 14. EKSEKUTIF & FLORA HALUS */}
      {frame === 'minimalis-eksekutif' && (
        <>
          <rect x="18" y="18" width="964" height="664" fill="none" stroke={accentColor} strokeWidth={swInner * 0.85} />
          <rect x="18" y="14" width="964" height={compact ? 20 : 9} fill={primaryColor} />
          <rect x="18" y={compact ? 666 : 677} width="964" height={compact ? 20 : 9} fill={primaryColor} />
          <line x1="40" y1="32" x2="960" y2="32" stroke={accentColor} strokeWidth={swInner} />
          <line x1="40" y1="668" x2="960" y2="668" stroke={accentColor} strokeWidth={swInner} />
          <SakuraFlower cx={500} cy={32} r={9} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
          <SakuraFlower cx={500} cy={668} r={9} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
        </>
      )}

      {/* 15. PILAR UKIR & BUNGA */}
      {frame === 'pilar-garuda' && (
        <>
          <rect x="15" y="15" width="970" height="670" fill="none" stroke={primaryColor} strokeWidth={swInner * 1.3} />
          <rect x="15" y="15" width={compact ? 30 : 14} height="670" fill={primaryColor} />
          <rect x={compact ? 955 : 971} y="15" width={compact ? 30 : 14} height="670" fill={primaryColor} />
          <line x1={compact ? 56 : 36} y1="24" x2={compact ? 56 : 36} y2="676" stroke={accentColor} strokeWidth={swInner} />
          <line x1={compact ? 944 : 964} y1="24" x2={compact ? 944 : 964} y2="676" stroke={accentColor} strokeWidth={swInner} />
          <line x1="36" y1="26" x2="964" y2="26" stroke={accentColor} strokeWidth={swInner} />
          <line x1="36" y1="674" x2="964" y2="674" stroke={accentColor} strokeWidth={swInner} />
          <LotusOrnament cx={500} cy={26} scale={0.55} rotate={180} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
          <LotusOrnament cx={500} cy={674} scale={0.55} rotate={0} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
        </>
      )}

      {/* 16. RENDA MUTIARA & BUNGA */}
      {frame === 'mozaik-titik' && (
        <>
          <rect x="15" y="15" width="970" height="670" fill="none" stroke={primaryColor} strokeWidth={swOuter * 0.9} />
          <rect
            x="25"
            y="25"
            width="950"
            height="650"
            fill="none"
            stroke={accentColor}
            strokeWidth={swFlora * 1.2}
            strokeDasharray={compact ? '10 12' : '3 9'}
            strokeLinecap="round"
          />
          <rect x="34" y="34" width="932" height="632" fill="none" stroke={primaryColor} strokeWidth={swInner} />
          {[
            [34, 34],
            [966, 34],
            [34, 666],
            [966, 666],
          ].map(([cx, cy], i) => (
            <RoseBloom key={i} cx={cx} cy={cy} r={12} primaryColor={primaryColor} accentColor={accentColor} strokeW={swFlora} />
          ))}
        </>
      )}
    </svg>
  );
};
