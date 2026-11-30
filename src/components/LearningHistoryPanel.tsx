import { useMemo } from 'react';
import { BookCheck, Info, Target, Trash2 } from 'lucide-react';
import { LearningHistoryRecord } from '../types/chemistry';

interface LearningHistoryPanelProps {
  records: LearningHistoryRecord[];
  onClearHistory: () => void;
  onLaunchRemedialDrill: (chapter: string, topicFocus: string) => void;
  onGoToExam: () => void;
}

export function LearningHistoryPanel({
  records,
  onClearHistory,
  onLaunchRemedialDrill,
  onGoToExam,
}: LearningHistoryPanelProps) {
  const analytics = useMemo(() => {
    if (records.length === 0) return null;

    const avgScore =
      Math.round(
        (records.reduce((sum, r) => sum + r.scale10Score, 0) / records.length) * 100
      ) / 100;

    const chapterAgg = new Map<string, { total: number; count: number }>();
    const weakTopicFreq = new Map<string, number>();

    for (const r of records) {
      for (const cs of r.chapterStats) {
        const cur = chapterAgg.get(cs.chapter) ?? { total: 0, count: 0 };
        cur.total += cs.accuracyPercent;
        cur.count += 1;
        chapterAgg.set(cs.chapter, cur);
      }
      for (const wt of r.weakTopics) {
        weakTopicFreq.set(wt, (weakTopicFreq.get(wt) ?? 0) + 1);
      }
    }

    const chapterSummaries = Array.from(chapterAgg.entries()).map(([chapter, val]) => ({
      chapter,
      avgAccuracy: Math.round(val.total / val.count),
      attempts: val.count,
    }));

    const topWeakTopics = Array.from(weakTopicFreq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);

    const weakestChapter =
      chapterSummaries.slice().sort((a, b) => a.avgAccuracy - b.avgAccuracy)[0]?.chapter ??
      'Chương 1: Ester – Lipid';

    return { avgScore, chapterSummaries, topWeakTopics, weakestChapter };
  }, [records]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-sky-700">
            Theo dõi tiến độ & Cá nhân hóa ôn tập
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Lịch sử học tập và phân tích lỗ hổng kiến thức
          </h2>
        </div>

        {records.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Xóa lịch sử hiện tại
          </button>
        )}
      </div>

      {/* Honest Storage Limitation Notice (Feature 7 requirement) */}
      <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
        <p>
          <strong>Lưu ý về lưu trữ dữ liệu:</strong> Lịch sử làm bài hiện được lưu trong phiên làm việc và bộ nhớ trình duyệt cục bộ trên thiết bị này (chưa kết nối cơ sở dữ liệu đồng bộ liên thiết bị). Khi em làm bài thi thử mới, hệ thống sẽ tự động cập nhật bảng thống kê bên dưới.
        </p>
      </div>

      {records.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center space-y-4">
          <BookCheck className="mx-auto h-10 w-10 text-slate-400" />
          <div className="mx-auto max-w-md space-y-1.5">
            <h3 className="text-base font-semibold text-slate-900">
              Chưa có dữ liệu bài làm nào trong phiên này
            </h3>
            <p className="text-sm text-slate-600">
              Em hãy hoàn thành ít nhất một đề luyện tập hoặc đề mẫu để cô Lan Anh tổng hợp điểm mạnh, điểm yếu và đề xuất bài ôn tập cá nhân hóa nhé.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToExam}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
          >
            Vào phòng tạo đề & thi thử ngay
          </button>
        </div>
      ) : (
        <>
          {/* Analytics Summary */}
          {analytics && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4 space-y-4">
                <h3 className="text-sm font-semibold text-slate-900">Tổng quan năng lực</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                    <p className="text-xs text-slate-500">Số đề đã làm</p>
                    <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                      {records.length}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                    <p className="text-xs text-slate-500">Điểm trung bình</p>
                    <p className="mt-1 font-mono text-2xl font-bold text-sky-700 tabular-nums">
                      {analytics.avgScore.toFixed(2)}
                    </p>
                  </div>
                </div>

                {analytics.topWeakTopics.length > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-4 space-y-2">
                    <p className="text-xs font-semibold text-amber-900">
                      Chủ đề hay sai cần ưu tiên củng cố:
                    </p>
                    <ul className="space-y-1 text-xs text-slate-700">
                      {analytics.topWeakTopics.map(([topic, count]) => (
                        <li key={topic} className="flex justify-between">
                          <span>• {topic}</span>
                          <span className="font-mono text-amber-800 tabular-nums">{count} lần</span>
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      onClick={() =>
                        onLaunchRemedialDrill(
                          analytics.weakestChapter,
                          analytics.topWeakTopics[0][0]
                        )
                      }
                      className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-700"
                    >
                      <Target className="h-3.5 w-3.5" />
                      Luyện thêm 5 câu: {analytics.topWeakTopics[0][0]}
                    </button>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8 space-y-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  Mức độ làm chủ kiến thức theo từng chương
                </h3>
                <div className="space-y-3.5">
                  {analytics.chapterSummaries.map((cs) => (
                    <div key={cs.chapter} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-800">{cs.chapter}</span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {cs.avgAccuracy}% ({cs.attempts} lượt đánh giá)
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100">
                        <div
                          style={{ width: `${cs.avgAccuracy}%` }}
                          className={`h-2 rounded-full transition-all ${
                            cs.avgAccuracy >= 75
                              ? 'bg-emerald-600'
                              : cs.avgAccuracy >= 50
                              ? 'bg-amber-500'
                              : 'bg-rose-600'
                          }`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Tabular History Log */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Nhật ký các bài kiểm tra đã hoàn thành
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="border-b border-slate-200 px-4 py-3 font-semibold">Học sinh</th>
                    <th className="border-b border-slate-200 px-4 py-3 font-semibold">Tên bài thi</th>
                    <th className="border-b border-slate-200 px-4 py-3 font-semibold">Thời gian</th>
                    <th className="border-b border-slate-200 px-4 py-3 font-semibold">Số câu</th>
                    <th className="border-b border-slate-200 px-4 py-3 font-semibold">Điểm (10)</th>
                    <th className="border-b border-slate-200 px-4 py-3 font-semibold">Đúng / Sai</th>
                    <th className="border-b border-slate-200 px-4 py-3 font-semibold">Cần cải thiện</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {records.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                        {rec.studentName}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{rec.testName}</p>
                        <p className="text-xs text-slate-500">{rec.examStyleLabel}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                        {rec.dateTime}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums">{rec.questionCount}</td>
                      <td className="px-4 py-3 font-mono font-bold text-sky-700 tabular-nums">
                        {rec.scale10Score.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap">
                        <span className="text-emerald-700">{rec.correctCount} đúng</span>
                        {' / '}
                        <span className="text-rose-700">{rec.incorrectCount} sai</span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {rec.weakTopics.length > 0 ? rec.weakTopics.join(', ') : 'Đã nắm vững'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
