import { useEffect, useState } from 'react';
import { Award, Clock, RefreshCw, Trophy, Users } from 'lucide-react';
import { CourseClassPublic, LeaderboardEntry } from '../types/chemistry';

interface ChapterLeaderboardProps {
  authToken: string;
  defaultChapterId?: string;
  defaultClassId?: string | null;
  currentStudentName?: string;
  currentClassId?: string | null;
  refreshTrigger?: number;
}

const CHAPTER_TABS = [
  { id: 'chuong-1', label: 'Chương 1 · Ester – Lipid' },
  { id: 'chuong-2', label: 'Chương 2 · Carbohydrate' },
  { id: 'chuong-3', label: 'Chương 3 · Hợp chất chứa N' },
  { id: 'chuong-4', label: 'Chương 4 · Polymer' },
  { id: 'all', label: 'Tổng hợp toàn khóa' },
];

export function ChapterLeaderboard({
  authToken,
  defaultChapterId = 'chuong-1',
  defaultClassId = null,
  currentStudentName,
  currentClassId,
  refreshTrigger = 0,
}: ChapterLeaderboardProps) {
  const [chapterId, setChapterId] = useState<string>(defaultChapterId);
  const [scope, setScope] = useState<'class' | 'course'>('class');
  const [selectedClassId, setSelectedClassId] = useState<string>(defaultClassId ?? '');
  const [classes, setClasses] = useState<CourseClassPublic[]>([]);
  const [classRows, setClassRows] = useState<LeaderboardEntry[]>([]);
  const [courseRows, setCourseRows] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (defaultChapterId) setChapterId(defaultChapterId);
  }, [defaultChapterId]);

  useEffect(() => {
    if (defaultClassId) setSelectedClassId(defaultClassId);
  }, [defaultClassId]);

  const fetchLeaderboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      qs.set('chapterId', chapterId);
      if (selectedClassId) qs.set('classId', selectedClassId);

      const res = await fetch(`/api/course/leaderboard?${qs.toString()}`, {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Không thể tải bảng xếp hạng.');
      }
      setClasses(data.classes ?? []);
      if (!selectedClassId && data.classId) {
        setSelectedClassId(data.classId);
      }
      setClassRows(data.classLeaderboard ?? []);
      setCourseRows(data.courseLeaderboard ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi tải bảng xếp hạng.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchLeaderboard();
  }, [chapterId, selectedClassId, refreshTrigger]);

  const rows = scope === 'class' ? classRows : courseRows;
  const activeClassObj = classes.find((c) => c.id === selectedClassId);

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const normalizeName = (s?: string) => (s ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
      <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs font-semibold text-blue-700 flex items-center gap-1.5">
            <Trophy className="h-3.5 w-3.5 text-amber-600" />
            Bảng xếp hạng Bài thi cuối chương
          </p>
          <h3 className="mt-1 font-display text-lg font-bold text-slate-900">
            {scope === 'class'
              ? `Xếp hạng theo lớp${activeClassObj ? `: ${activeClassObj.name}` : ''}`
              : 'Xếp hạng toàn khóa học (tất cả các lớp)'}
          </h3>
          <p className="text-xs text-slate-500">
            Tính theo điểm cao nhất của mỗi học sinh ở bài thi cuối chương; nếu bằng điểm, ưu tiên thời gian hoàn thành nhanh hơn.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setScope('class')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                scope === 'class'
                  ? 'bg-white text-blue-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Theo lớp
            </button>
            <button
              type="button"
              onClick={() => setScope('course')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                scope === 'course'
                  ? 'bg-white text-blue-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Theo khóa
            </button>
          </div>

          {scope === 'class' && classes.length > 0 && (
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              aria-label="Chọn lớp xem xếp hạng"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  Lớp {c.name}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => void fetchLeaderboard()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Làm mới
          </button>
        </div>
      </div>

      {/* Chapter Filter Strip */}
      <div className="flex flex-wrap gap-2">
        {CHAPTER_TABS.map((tab) => {
          const active = chapterId === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setChapterId(tab.id)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'border-blue-600 bg-blue-50 text-blue-900 font-semibold'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
          Đang cập nhật bảng xếp hạng...
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600">
          {scope === 'class'
            ? 'Chưa có bài nộp nào cho đề thi này trong lớp được chọn.'
            : 'Chưa có bài nộp nào cho đề thi này trong toàn khóa học.'}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold w-16">Hạng</th>
                <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Học sinh</th>
                <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Lớp</th>
                <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold text-right">
                  {chapterId === 'all' ? 'ĐTB cao nhất' : 'Điểm cao nhất'}
                </th>
                <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold text-right">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    Thời gian
                  </span>
                </th>
                <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold text-right">
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" />
                    {chapterId === 'all' ? 'Số chương' : 'Số lượt'}
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((entry) => {
                const isMe =
                  Boolean(currentStudentName) &&
                  normalizeName(entry.studentName) === normalizeName(currentStudentName) &&
                  (!currentClassId || entry.classId === currentClassId);

                return (
                  <tr
                    key={`${entry.classId}-${entry.studentName}-${entry.rank}`}
                    className={isMe ? 'bg-blue-50/70' : 'bg-white'}
                  >
                    <td className="px-3.5 py-2.5 font-mono font-bold tabular-nums">
                      {entry.rank <= 3 ? (
                        <span
                          className={`inline-flex items-center gap-1 ${
                            entry.rank === 1
                              ? 'text-amber-600'
                              : entry.rank === 2
                              ? 'text-slate-600'
                              : 'text-orange-700'
                          }`}
                        >
                          <Award className="h-4 w-4" />#{entry.rank}
                        </span>
                      ) : (
                        <span className="text-slate-500">#{entry.rank}</span>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 font-medium text-slate-900">
                      {entry.studentName}
                      {isMe && (
                        <span className="ml-2 text-xs font-semibold text-blue-700">(Bạn)</span>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600">{entry.className}</td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-bold text-blue-700 tabular-nums">
                      {entry.bestScore.toFixed(2)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono text-slate-600 tabular-nums">
                      {formatDuration(entry.bestTimeSeconds)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono text-slate-600 tabular-nums">
                      {chapterId === 'all'
                        ? `${entry.completedChapters ?? 1}/4`
                        : entry.attemptCount}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
