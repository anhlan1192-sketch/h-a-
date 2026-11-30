import { useMemo, useState } from 'react';
import { FlaskConical, Play, RotateCcw } from 'lucide-react';
import { ChemText } from './ChemText';

type LabTab = 'ester' | 'carbohydrate' | 'amino_acid';

type CarbSample = 'glucose' | 'fructose' | 'saccharose' | 'starch';
type CarbReagent = 'br2' | 'tollens' | 'cuoh2_cold' | 'cuoh2_hot' | 'i2';

const CARB_RESULTS: Record<
  CarbSample,
  Record<
    CarbReagent,
    {
      title: string;
      observation: string;
      liquidColor: string;
      precipitate?: 'silver_mirror' | 'red_cu2o' | 'none';
      hasReaction: boolean;
      equation: string;
      examNote: string;
    }
  >
> = {
  glucose: {
    br2: {
      title: 'Làm mất màu vàng nâu của nước bromine',
      observation: 'Dung dịch vàng nâu của Br2 nhạt dần rồi mất màu hoàn toàn ở nhiệt độ thường.',
      liquidColor: 'bg-sky-50 border-sky-200',
      precipitate: 'none',
      hasReaction: true,
      equation: 'CH2OH[CHOH]4CHO + Br2 + H2O → CH2OH[CHOH]4COOH + 2HBr',
      examNote: 'Phản ứng đặc trưng dùng để phân biệt glucose với fructose.',
    },
    tollens: {
      title: 'Xuất hiện lớp bạc sáng bóng bám trên thành ống nghiệm',
      observation: 'Khi đun nhẹ, phức [Ag(NH3)2]OH oxi hóa nhóm -CHO tạo kết tủa Ag kim loại bám đều thành ống.',
      liquidColor: 'bg-slate-200 border-slate-400',
      precipitate: 'silver_mirror',
      hasReaction: true,
      equation: 'CH2OH[CHOH]4CHO + 2[Ag(NH3)2]OH → CH2OH[CHOH]4COONH4 + 2Ag↓ + 3NH3 + H2O',
      examNote: 'Tỉ lệ mol: 1 mol glucose tạo 2 mol Ag.',
    },
    cuoh2_cold: {
      title: 'Tạo dung dịch phức đồng(II) màu xanh lam',
      observation: 'Kết tủa Cu(OH)2 xanh nhạt tan ra tạo dung dịch đồng nhất màu xanh lam thẫm.',
      liquidColor: 'bg-blue-600/85 border-blue-700 text-white',
      precipitate: 'none',
      hasReaction: true,
      equation: '2C6H12O6 + Cu(OH)2 → (C6H11O6)2Cu + 2H2O',
      examNote: 'Chứng minh phân tử glucose có nhiều nhóm -OH kề nhau (polyalcohol).',
    },
    cuoh2_hot: {
      title: 'Xuất hiện kết tủa đỏ gạch Cu2O',
      observation: 'Ban đầu tạo dung dịch xanh lam, khi đun nóng chuyển sang kết tủa đỏ gạch lắng xuống đáy.',
      liquidColor: 'bg-amber-100 border-amber-300',
      precipitate: 'red_cu2o',
      hasReaction: true,
      equation: 'CH2OH[CHOH]4CHO + 2Cu(OH)2 + NaOH → CH2OH[CHOH]4COONa + Cu2O↓ + 3H2O',
      examNote: 'Chứng minh tính khử của nhóm aldehyde (-CHO).',
    },
    i2: {
      title: 'Không có hiện tượng đổi màu xanh tím',
      observation: 'Dung dịch giữ nguyên màu vàng nâu nhạt của iodine pha loãng.',
      liquidColor: 'bg-amber-200/70 border-amber-300',
      precipitate: 'none',
      hasReaction: false,
      equation: 'Không xảy ra phản ứng hóa học.',
      examNote: 'Chỉ tinh bột (amylose) mới cho màu xanh tím với I2.',
    },
  },
  fructose: {
    br2: {
      title: 'Không làm mất màu nước bromine',
      observation: 'Dung dịch vẫn giữ nguyên màu vàng nâu của nước Br2 ở điều kiện thường.',
      liquidColor: 'bg-amber-300/80 border-amber-400',
      precipitate: 'none',
      hasReaction: false,
      equation: 'Không phản ứng (fructose không có nhóm -CHO và không chuyển hóa sang glucose trong môi trường trung tính/acid).',
      examNote: 'Điểm khác biệt cốt lõi so với glucose.',
    },
    tollens: {
      title: 'Xuất hiện lớp bạc sáng bóng bám thành ống nghiệm',
      observation: 'Trong môi trường kiềm của thuốc thử Tollens, fructose chuyển hóa thành glucose và tạo kết tủa Ag.',
      liquidColor: 'bg-slate-200 border-slate-400',
      precipitate: 'silver_mirror',
      hasReaction: true,
      equation: 'Fructose ⇌ Glucose (OH-) → tạo 2Ag↓ với [Ag(NH3)2]OH',
      examNote: 'Bẫy thi hay gặp: Fructose vẫn tráng bạc tỉ lệ 1:2.',
    },
    cuoh2_cold: {
      title: 'Tạo dung dịch phức màu xanh lam',
      observation: 'Hòa tan kết tủa Cu(OH)2 tạo dung dịch màu xanh lam đặc trưng của polyalcohol.',
      liquidColor: 'bg-blue-600/85 border-blue-700 text-white',
      precipitate: 'none',
      hasReaction: true,
      equation: '2C6H12O6 + Cu(OH)2 → (C6H11O6)2Cu + 2H2O',
      examNote: 'Fructose cũng có 5 nhóm -OH ở mạch hở nên hòa tan Cu(OH)2.',
    },
    cuoh2_hot: {
      title: 'Xuất hiện kết tủa đỏ gạch Cu2O',
      observation: 'Do có kiềm và đun nóng, fructose chuyển hóa thành glucose và khử Cu(OH)2 tạo kết tủa Cu2O đỏ gạch.',
      liquidColor: 'bg-amber-100 border-amber-300',
      precipitate: 'red_cu2o',
      hasReaction: true,
      equation: 'Fructose → Glucose → khử Cu(OH)2 tạo Cu2O↓ đỏ gạch',
      examNote: 'Không dùng Cu(OH)2 đun nóng để phân biệt glucose và fructose.',
    },
    i2: {
      title: 'Không đổi màu xanh tím',
      observation: 'Không xuất hiện phức màu xanh tím.',
      liquidColor: 'bg-amber-200/70 border-amber-300',
      precipitate: 'none',
      hasReaction: false,
      equation: 'Không xảy ra phản ứng.',
      examNote: 'Phân tử nhỏ monosaccharide không hấp phụ I2 như mạch xoắn amylose.',
    },
  },
  saccharose: {
    br2: {
      title: 'Không làm mất màu nước bromine',
      observation: 'Dung dịch vẫn giữ nguyên màu vàng nâu của Br2.',
      liquidColor: 'bg-amber-300/80 border-amber-400',
      precipitate: 'none',
      hasReaction: false,
      equation: 'Không xảy ra phản ứng.',
      examNote: 'Saccharose không còn nhóm -OH hemiacetal nên không mở vòng.',
    },
    tollens: {
      title: 'Không có kết tủa bạc',
      observation: 'Đun nhẹ không thấy lớp bạc kim loại xuất hiện.',
      liquidColor: 'bg-slate-50 border-slate-300',
      precipitate: 'none',
      hasReaction: false,
      equation: 'Không phản ứng trực tiếp với thuốc thử Tollens.',
      examNote: 'Saccharose chỉ tráng bạc SAU KHI thủy phân trong môi trường acid.',
    },
    cuoh2_cold: {
      title: 'Tạo dung dịch màu xanh lam',
      observation: 'Saccharose có nhiều nhóm -OH kề nhau nên hòa tan Cu(OH)2 ở nhiệt độ thường tạo dung dịch xanh lam.',
      liquidColor: 'bg-blue-600/85 border-blue-700 text-white',
      precipitate: 'none',
      hasReaction: true,
      equation: '2C12H22O11 + Cu(OH)2 → (C12H21O11)2Cu + 2H2O',
      examNote: 'Dùng phân biệt saccharose với hồ tinh bột (không hòa tan Cu(OH)2).',
    },
    cuoh2_hot: {
      title: 'Không tạo kết tủa đỏ gạch Cu2O',
      observation: 'Dung dịch vẫn giữ màu xanh lam (hoặc có thể tạo CuO đen nếu đun quá sôi), không có Cu2O đỏ gạch.',
      liquidColor: 'bg-blue-600/80 border-blue-700 text-white',
      precipitate: 'none',
      hasReaction: false,
      equation: 'Không có phản ứng khử Cu(OH)2.',
      examNote: 'Dùng phân biệt glucose và saccharose khi đun nóng với Cu(OH)2/OH-.',
    },
    i2: {
      title: 'Không đổi màu xanh tím',
      observation: 'Không xuất hiện màu xanh tím.',
      liquidColor: 'bg-amber-200/70 border-amber-300',
      precipitate: 'none',
      hasReaction: false,
      equation: 'Không xảy ra phản ứng.',
      examNote: 'Saccharose là disaccharide, không tạo hợp chất bọc với I2.',
    },
  },
  starch: {
    br2: {
      title: 'Không làm mất màu nước bromine',
      observation: 'Hồ tinh bột không phản ứng với nước bromine.',
      liquidColor: 'bg-amber-300/80 border-amber-400',
      precipitate: 'none',
      hasReaction: false,
      equation: 'Không xảy ra phản ứng.',
      examNote: 'Tinh bột cần thủy phân thành glucose mới có tính khử.',
    },
    tollens: {
      title: 'Không xảy ra phản ứng tráng bạc',
      observation: 'Không có kết tủa bạc xuất hiện.',
      liquidColor: 'bg-slate-50 border-slate-300',
      precipitate: 'none',
      hasReaction: false,
      equation: 'Không phản ứng.',
      examNote: 'Phải thủy phân hoàn toàn tinh bột rồi mới tráng bạc.',
    },
    cuoh2_cold: {
      title: 'Không hòa tan Cu(OH)2',
      observation: 'Kết tủa Cu(OH)2 không tan trong hồ tinh bột.',
      liquidColor: 'bg-sky-100 border-sky-300',
      precipitate: 'none',
      hasReaction: false,
      equation: 'Không hòa tan Cu(OH)2 thành phức xanh lam.',
      examNote: 'Khác với glucose, fructose và saccharose.',
    },
    cuoh2_hot: {
      title: 'Không tạo kết tủa Cu2O đỏ gạch',
      observation: 'Không xuất hiện kết tủa đỏ gạch.',
      liquidColor: 'bg-slate-100 border-slate-300',
      precipitate: 'none',
      hasReaction: false,
      equation: 'Không phản ứng.',
      examNote: 'Tinh bột không có tính khử.',
    },
    i2: {
      title: 'Xuất hiện màu xanh tím đặc trưng',
      observation: 'Mạch xoắn amylose hấp phụ phân tử I2 tạo phức màu xanh tím đậm ngay ở nhiệt độ thường.',
      liquidColor: 'bg-indigo-900 border-indigo-950 text-white',
      precipitate: 'none',
      hasReaction: true,
      equation: 'Hồ tinh bột (amylose) + I2 ⇌ Hợp chất màu xanh tím',
      examNote: 'Đun nóng màu xanh tím biến mất, để nguội lại xuất hiện trở lại.',
    },
  },
};

export function ReactionSimulator() {
  const [activeTab, setActiveTab] = useState<LabTab>('ester');

  // Ester hydrolysis simulator state
  const [medium, setMedium] = useState<'acid' | 'base'>('base');
  const [temperature, setTemperature] = useState<number>(65);
  const [reagentRatio, setReagentRatio] = useState<number>(1.2);

  // Carbohydrate test tube simulator state
  const [carbSample, setCarbSample] = useState<CarbSample>('glucose');
  const [carbReagent, setCarbReagent] = useState<CarbReagent>('tollens');
  const [hasTestedTube, setHasTestedTube] = useState<boolean>(true);

  // Amino acid pH simulator state
  const [phValue, setPhValue] = useState<number>(6.0);

  // Compute ester yield curve
  const esterMetrics = useMemo(() => {
    const tempFactor = Math.min(1, Math.max(0.35, (temperature - 20) / 70));
    const maxYield =
      medium === 'base'
        ? Math.min(100, Math.round(Math.min(reagentRatio, 1) * 100 * (0.75 + 0.25 * tempFactor)))
        : Math.min(72, Math.round((38 + reagentRatio * 12) * (0.7 + 0.3 * tempFactor)));

    const points = Array.from({ length: 7 }, (_, idx) => {
      const t = idx * 10; // minutes
      const k = medium === 'base' ? 0.08 * tempFactor + 0.03 : 0.045 * tempFactor + 0.015;
      const y = maxYield * (1 - Math.exp(-k * t));
      return { t, y: Math.round(y * 10) / 10 };
    });

    return { maxYield, points };
  }, [medium, temperature, reagentRatio]);

  // Compute glycine species percentages vs pH (pKa1 ≈ 2.34, pKa2 ≈ 9.60, pI ≈ 5.97)
  const glycineDistribution = useMemo(() => {
    const pKa1 = 2.34;
    const pKa2 = 9.60;
    const h = Math.pow(10, -phValue);
    const k1 = Math.pow(10, -pKa1);
    const k2 = Math.pow(10, -pKa2);
    const denom = h * h + k1 * h + k1 * k2;
    const cation = Math.round(((h * h) / denom) * 1000) / 10;
    const zwitter = Math.round(((k1 * h) / denom) * 1000) / 10;
    const anion = Math.round(((k1 * k2) / denom) * 1000) / 10;

    let dominant: 'cation' | 'zwitterion' | 'anion' = 'zwitterion';
    if (cation >= zwitter && cation >= anion) dominant = 'cation';
    else if (anion >= zwitter && anion >= cation) dominant = 'anion';

    return { cation, zwitter, anion, dominant };
  }, [phValue]);

  const carbOutcome = CARB_RESULTS[carbSample][carbReagent];

  const resetAll = () => {
    if (activeTab === 'ester') {
      setMedium('base');
      setTemperature(65);
      setReagentRatio(1.2);
    } else if (activeTab === 'carbohydrate') {
      setCarbSample('glucose');
      setCarbReagent('tollens');
      setHasTestedTube(true);
    } else {
      setPhValue(6.0);
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs font-medium text-sky-700">Phòng thí nghiệm tương tác Hóa học 12</p>
          <h3 className="mt-1 text-xl font-semibold text-slate-900">
            Mô phỏng phản ứng & hiện tượng thí nghiệm trọng tâm
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('ester')}
            className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === 'ester'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Thủy phân Ester
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('carbohydrate')}
            className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === 'carbohydrate'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Nhận biết Carbohydrate
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('amino_acid')}
            className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === 'amino_acid'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Cân bằng pH Glycine
          </button>
        </div>
      </div>

      {activeTab === 'ester' && (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Interactive Stage (Left 7 cols) */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">
                Phân tử phản ứng: Ethyl acetate (<ChemText text="CH3-COO-C2H5" />)
              </span>
              <span
                className={`text-xs font-semibold ${
                  medium === 'base' ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {medium === 'base' ? 'Phản ứng một chiều (Hoàn toàn)' : 'Phản ứng thuận nghịch (Cân bằng)'}
              </span>
            </div>

            {/* Molecular bond cleavage SVG */}
            <div className="mt-4 rounded-lg border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Vị trí cắt liên kết C–O khi thủy phân</p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 font-mono text-sm sm:text-base">
                <span className="rounded bg-sky-50 px-2.5 py-1.5 font-semibold text-sky-900 border border-sky-200">
                  <ChemText text="CH3-C(=O)" />
                </span>
                <span className="text-rose-600 font-bold" title="Liên kết ester bị phân cắt">
                  ┆ C–O ┆
                </span>
                <span className="rounded bg-emerald-50 px-2.5 py-1.5 font-semibold text-emerald-900 border border-emerald-200">
                  <ChemText text="O-C2H5" />
                </span>
                <span className="text-slate-500 mx-1">{medium === 'base' ? '→' : '⇌'}</span>
                <span className="rounded bg-sky-100 px-2.5 py-1.5 font-semibold text-sky-900">
                  <ChemText text={medium === 'base' ? 'CH3COONa' : 'CH3COOH'} />
                </span>
                <span className="text-slate-500">+</span>
                <span className="rounded bg-emerald-100 px-2.5 py-1.5 font-semibold text-emerald-900">
                  <ChemText text="C2H5OH" />
                </span>
              </div>
            </div>

            {/* SVG Conversion Yield Curve */}
            <div className="mt-4 rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600">
                  Đường cong hiệu suất chuyển hóa ester theo thời gian (%)
                </span>
                <span className="font-mono text-sm font-semibold text-sky-700 tabular-nums">
                  Đạt cực đại: {esterMetrics.maxYield}%
                </span>
              </div>

              <svg viewBox="0 0 420 175" className="mt-3 w-full h-44" role="img" aria-label="Biểu đồ hiệu suất thủy phân ester">
                {/* Grid lines */}
                {[0, 25, 50, 75, 100].map((val) => {
                  const y = 145 - (val / 100) * 120;
                  return (
                    <g key={val}>
                      <line x1="42" y1={y} x2="395" y2={y} stroke="#e2e8f0" strokeWidth="1" />
                      <text x="34" y={y + 4} textAnchor="end" className="fill-slate-500 text-[10px] font-mono">
                        {val}%
                      </text>
                    </g>
                  );
                })}
                {/* Axes */}
                <line x1="42" y1="20" x2="42" y2="145" stroke="#64748b" strokeWidth="1.5" />
                <line x1="42" y1="145" x2="395" y2="145" stroke="#64748b" strokeWidth="1.5" />

                {/* Curve */}
                <polyline
                  fill="none"
                  stroke={medium === 'base' ? '#0284c7' : '#d97706'}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={esterMetrics.points
                    .map((pt, i) => {
                      const x = 42 + (i / 6) * 340;
                      const y = 145 - (pt.y / 100) * 120;
                      return `${x},${y}`;
                    })
                    .join(' ')}
                />
                {esterMetrics.points.map((pt, i) => {
                  const x = 42 + (i / 6) * 340;
                  const y = 145 - (pt.y / 100) * 120;
                  return (
                    <g key={pt.t}>
                      <circle
                        cx={x}
                        cy={y}
                        r="3.5"
                        fill={medium === 'base' ? '#0284c7' : '#d97706'}
                      />
                      <text x={x} y="162" textAnchor="middle" className="fill-slate-500 text-[10px] font-mono">
                        {pt.t}p
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Controls & Concept Deck (Right 5 cols) */}
          <div className="flex flex-col justify-between gap-5 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5">
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-2">
                  Chọn môi trường thủy phân
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setMedium('base')}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                      medium === 'base'
                        ? 'border-sky-600 bg-sky-50 text-sky-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Kiềm (NaOH)
                  </button>
                  <button
                    type="button"
                    onClick={() => setMedium('acid')}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                      medium === 'acid'
                        ? 'border-amber-600 bg-amber-50 text-amber-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Acid (<ChemText text="H2SO4" /> loãng)
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                  <label htmlFor="sim-temp">Nhiệt độ đun cách thủy</label>
                  <span className="font-mono text-slate-900 tabular-nums">{temperature} °C</span>
                </div>
                <input
                  id="sim-temp"
                  type="range"
                  min={25}
                  max={95}
                  step={5}
                  value={temperature}
                  onChange={(e) => setTemperature(Number(e.target.value))}
                  className="mt-2 w-full accent-sky-600"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                  <label htmlFor="sim-ratio">
                    Tỉ lệ mol <ChemText text={medium === 'base' ? 'NaOH / Ester' : 'H2O / Ester'} />
                  </label>
                  <span className="font-mono text-slate-900 tabular-nums">{reagentRatio.toFixed(1)} : 1</span>
                </div>
                <input
                  id="sim-ratio"
                  type="range"
                  min={0.5}
                  max={2.5}
                  step={0.1}
                  value={reagentRatio}
                  onChange={(e) => setReagentRatio(Number(e.target.value))}
                  className="mt-2 w-full accent-sky-600"
                />
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700">
                <p className="font-semibold text-slate-900">Phân tích sư phạm:</p>
                {medium === 'base' ? (
                  <p className="mt-1">
                    Ion <span className="font-mono"><ChemText text="OH-" /></span> chuyển hóa acid tạo thành muối{' '}
                    <span className="font-mono"><ChemText text="CH3COONa" /></span> không quay ngược phản ứng ester hóa được,
                    vì vậy phản ứng xảy ra một chiều. Nếu dùng dư NaOH (tỉ lệ ≥ 1:1) và đun nóng, hiệu suất tiến tới 100%.
                  </p>
                ) : (
                  <p className="mt-1">
                    Trong môi trường acid <span className="font-mono"><ChemText text="H+" /></span>, phản ứng luôn đạt trạng thái cân bằng
                    thuận nghịch (hỗn hợp sau phản ứng vẫn còn ester dư tách lớp). Tăng lượng nước giúp chuyển dịch cân bằng theo chiều thuận.
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Đặt lại thông số thí nghiệm
            </button>
          </div>
        </div>
      )}

      {activeTab === 'carbohydrate' && (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Test Tube Stage (Left 6 cols) */}
          <div className="flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-6 lg:col-span-6">
            <div className="flex items-center gap-8">
              {/* Visual Test Tube */}
              <div className="relative flex flex-col items-center">
                <div className="h-3 w-20 rounded-t-full border-2 border-b-0 border-slate-400 bg-white/60" />
                <div className="relative flex h-56 w-16 flex-col justify-end overflow-hidden rounded-b-full border-2 border-slate-400 bg-white shadow-inner">
                  {hasTestedTube ? (
                    <div
                      className={`relative h-36 w-full border-t transition-colors duration-300 ${carbOutcome.liquidColor}`}
                    >
                      {carbOutcome.precipitate === 'silver_mirror' && (
                        <div className="absolute inset-0 bg-gradient-to-r from-slate-400/70 via-white/80 to-slate-400/70 opacity-90" />
                      )}
                      {carbOutcome.precipitate === 'red_cu2o' && (
                        <div className="absolute bottom-0 left-0 right-0 h-6 bg-red-600 rounded-b-full" />
                      )}
                    </div>
                  ) : (
                    <div className="h-24 w-full bg-slate-100 border-t border-slate-200" />
                  )}
                </div>
                <span className="mt-3 text-xs font-medium text-slate-600">
                  {carbSample === 'glucose'
                    ? 'Dung dịch Glucose'
                    : carbSample === 'fructose'
                    ? 'Dung dịch Fructose'
                    : carbSample === 'saccharose'
                    ? 'Dung dịch Saccharose'
                    : 'Hồ tinh bột'}
                </span>
              </div>

              {/* Outcome Readout */}
              <div className="max-w-xs space-y-2.5">
                <div className="text-xs font-semibold text-slate-900">
                  {carbOutcome.hasReaction ? '✓ Có phản ứng hóa học' : '— Không có phản ứng'}
                </div>
                <h4 className="text-base font-semibold text-slate-900">
                  <ChemText text={carbOutcome.title} />
                </h4>
                <p className="text-xs leading-relaxed text-slate-600">
                  <ChemText text={carbOutcome.observation} />
                </p>
                <div className="rounded border border-slate-200 bg-white p-2.5 font-mono text-xs text-slate-800">
                  <ChemText text={carbOutcome.equation} />
                </div>
                <p className="text-xs text-sky-800 font-medium">
                  <ChemText text={carbOutcome.examNote} />
                </p>
              </div>
            </div>
          </div>

          {/* Controls (Right 6 cols) */}
          <div className="flex flex-col justify-between gap-5 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-6">
            <div className="space-y-4">
              <div>
                <p className="text-xs font-medium text-slate-700 mb-2">1. Chọn mẫu carbohydrate trong ống nghiệm</p>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'glucose', label: 'Glucose (C6H12O6)' },
                      { id: 'fructose', label: 'Fructose (C6H12O6)' },
                      { id: 'saccharose', label: 'Saccharose (C12H22O11)' },
                      { id: 'starch', label: 'Hồ tinh bột' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setCarbSample(item.id);
                        setHasTestedTube(true);
                      }}
                      className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                        carbSample === item.id
                          ? 'border-sky-600 bg-sky-50 text-sky-900'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <ChemText text={item.label} />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-700 mb-2">2. Chọn thuốc thử thêm vào</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {(
                    [
                      { id: 'br2', label: 'Nước bromine (Br2)' },
                      { id: 'tollens', label: 'Thuốc thử Tollens (đun nhẹ)' },
                      { id: 'cuoh2_cold', label: 'Cu(OH)2 ở nhiệt độ thường' },
                      { id: 'cuoh2_hot', label: 'Cu(OH)2/OH- đun nóng' },
                      { id: 'i2', label: 'Dung dịch iodine (I2)' },
                    ] as const
                  ).map((reag) => (
                    <button
                      key={reag.id}
                      type="button"
                      onClick={() => {
                        setCarbReagent(reag.id);
                        setHasTestedTube(true);
                      }}
                      className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                        carbReagent === reag.id
                          ? 'border-sky-600 bg-sky-50 text-sky-900'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <ChemText text={reag.label} />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setHasTestedTube(true)}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 transition-colors"
              >
                <Play className="h-3.5 w-3.5" />
                Quan sát hiện tượng
              </button>
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Đặt lại
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'amino_acid' && (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Stage */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-5 lg:col-span-7">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-600">
                Trạng thái tồn tại chủ yếu của Glycine (pI ≈ 5,97)
              </span>
              <span className="font-mono text-sm font-semibold text-sky-700 tabular-nums">
                pH = {phValue.toFixed(1)}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div
                className={`rounded-lg border p-3.5 transition-colors ${
                  glycineDistribution.dominant === 'cation'
                    ? 'border-rose-300 bg-rose-50'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <p className="text-xs font-medium text-slate-500">Môi trường acid mạnh</p>
                <p className="mt-1 font-mono text-xs font-semibold text-slate-900">
                  <ChemText text="+H3N-CH2-COOH" />
                </p>
                <p className="mt-2 font-mono text-lg font-semibold text-rose-700 tabular-nums">
                  {glycineDistribution.cation}%
                </p>
                <p className="text-xs text-slate-600">Dạng cation (di chuyển về cực âm)</p>
              </div>

              <div
                className={`rounded-lg border p-3.5 transition-colors ${
                  glycineDistribution.dominant === 'zwitterion'
                    ? 'border-sky-300 bg-sky-50'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <p className="text-xs font-medium text-slate-500">Quanh điểm đẳng điện</p>
                <p className="mt-1 font-mono text-xs font-semibold text-slate-900">
                  <ChemText text="+H3N-CH2-COO-" />
                </p>
                <p className="mt-2 font-mono text-lg font-semibold text-sky-700 tabular-nums">
                  {glycineDistribution.zwitter}%
                </p>
                <p className="text-xs text-slate-600">Ion lưỡng cực (trung hòa điện)</p>
              </div>

              <div
                className={`rounded-lg border p-3.5 transition-colors ${
                  glycineDistribution.dominant === 'anion'
                    ? 'border-emerald-300 bg-emerald-50'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <p className="text-xs font-medium text-slate-500">Môi trường kiềm mạnh</p>
                <p className="mt-1 font-mono text-xs font-semibold text-slate-900">
                  <ChemText text="H2N-CH2-COO-" />
                </p>
                <p className="mt-2 font-mono text-lg font-semibold text-emerald-700 tabular-nums">
                  {glycineDistribution.anion}%
                </p>
                <p className="text-xs text-slate-600">Dạng anion (di chuyển về cực dương)</p>
              </div>
            </div>

            {/* Proportion Bar */}
            <div className="mt-5">
              <div className="flex h-4 w-full overflow-hidden rounded-md border border-slate-200 bg-white">
                <div
                  style={{ width: `${glycineDistribution.cation}%` }}
                  className="bg-rose-500 transition-all duration-200"
                  title={`Cation: ${glycineDistribution.cation}%`}
                />
                <div
                  style={{ width: `${glycineDistribution.zwitter}%` }}
                  className="bg-sky-500 transition-all duration-200"
                  title={`Ion lưỡng cực: ${glycineDistribution.zwitter}%`}
                />
                <div
                  style={{ width: `${glycineDistribution.anion}%` }}
                  className="bg-emerald-500 transition-all duration-200"
                  title={`Anion: ${glycineDistribution.anion}%`}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-slate-500 font-mono">
                <span>pH 1 (Acid)</span>
                <span>pI = 5,97</span>
                <span>pH 13 (Kiềm)</span>
              </div>
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-col justify-between gap-5 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5">
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                  <label htmlFor="sim-ph">Điều chỉnh độ pH dung dịch</label>
                  <span className="font-mono text-slate-900 tabular-nums">pH {phValue.toFixed(1)}</span>
                </div>
                <input
                  id="sim-ph"
                  type="range"
                  min={1}
                  max={13}
                  step={0.2}
                  value={phValue}
                  onChange={(e) => setPhValue(Number(e.target.value))}
                  className="mt-2 w-full accent-sky-600"
                />
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700 space-y-2">
                <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                  <FlaskConical className="h-3.5 w-3.5 text-sky-600" />
                  Phương trình thể hiện tính lưỡng tính
                </p>
                <p className="font-mono text-slate-800">
                  <ChemText text="H2N-CH2-COOH + HCl → ClH3N-CH2-COOH" />
                </p>
                <p className="font-mono text-slate-800">
                  <ChemText text="H2N-CH2-COOH + NaOH → H2N-CH2-COONa + H2O" />
                </p>
                <p className="text-slate-600">
                  Ở dạng điện di: Tại pH &lt; pI (môi trường acid), amino acid tích điện dương nên di chuyển về cực âm (cathode); tại pH &gt; pI (môi trường kiềm), tích điện âm nên di chuyển về cực dương (anode).
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Đưa về điểm đẳng điện (pH 6,0)
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
