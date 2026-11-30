import { useEffect, useState } from 'react';
import {
  Check,
  KeyRound,
  Lock,
  Plus,
  Search,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react';
import {
  ChapterAttemptRecord,
  CourseClassPublic,
  StudentRosterEntry,
} from '../types/chemistry';
import { ChapterLeaderboard } from './ChapterLeaderboard';

interface TeacherClassManagerProps {
  authToken: string;
  onClassesChanged?: () => void;
}

export function TeacherClassManager({
  authToken,
  onClassesChanged,
}: TeacherClassManagerProps) {
  const [classes, setClasses] = useState<CourseClassPublic[]>([]);
  const [students, setStudents] = useState<StudentRosterEntry[]>([]);
  const [recentAttempts, setRecentAttempts] = useState<ChapterAttemptRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Create class form
  const [newClassName, setNewClassName] = useState<string>('');
  const [newCohort, setNewCohort] = useState<string>('Khóa 2025–2026');
  const [newDescription, setNewDescription] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [isCreating, setIsCreating] = useState<boolean>(false);

  // Inline password reset & delete confirmation
  const [editingPassClassId, setEditingPassClassId] = useState<string | null>(null);
  const [replacementPassword, setReplacementPassword] = useState<string>('');
  const [confirmDeleteClassId, setConfirmDeleteClassId] = useState<string | null>(null);
  const [confirmDeleteStudentId, setConfirmDeleteStudentId] = useState<string | null>(null);

  // Roster filters
  const [filterClassId, setFilterClassId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [leaderboardRefresh, setLeaderboardRefresh] = useState<number>(0);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/course/teacher/dashboard', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Không thể tải dữ liệu quản lí lớp.');
      }
      setClasses(data.classes ?? []);
      setStudents(data.studentRoster ?? []);
      setRecentAttempts(data.recentAttempts ?? []);
      setLeaderboardRefresh((n) => n + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi tải dữ liệu giáo viên.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard();
  }, []);

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);
    setIsCreating(true);
    try {
      const res = await fetch('/api/course/teacher/classes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          name: newClassName,
          courseCohort: newCohort,
          description: newDescription,
          password: newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Không thể tạo lớp mới.');
      }
      setStatusMessage(`Đã thêm lớp "${data.courseClass.name}" vào khóa học.`);
      setNewClassName('');
      setNewDescription('');
      setNewPassword('');
      await loadDashboard();
      onClassesChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi tạo lớp mới.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleToggleActive = async (cls: CourseClassPublic) => {
    setError(null);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/course/teacher/classes/${cls.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ isActive: !cls.isActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể cập nhật trạng thái lớp.');
      setStatusMessage(
        !cls.isActive ? `Đã mở khóa truy cập lớp ${cls.name}.` : `Đã tạm khóa lớp ${cls.name}.`
      );
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi cập nhật lớp.');
    }
  };

  const handleSaveNewPassword = async (classId: string) => {
    setError(null);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/course/teacher/classes/${classId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ password: replacementPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể đổi mật khẩu lớp.');
      setEditingPassClassId(null);
      setReplacementPassword('');
      setStatusMessage('Đã cập nhật mật khẩu lớp thành công.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi đổi mật khẩu.');
    }
  };

  const handleDeleteClass = async (classId: string) => {
    setError(null);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/course/teacher/classes/${classId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể xóa lớp.');
      setConfirmDeleteClassId(null);
      setStatusMessage('Đã xóa lớp học và dữ liệu học sinh của lớp đó.');
      await loadDashboard();
      onClassesChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi xóa lớp.');
    }
  };

  const handleDeleteStudent = async (studentId: string) => {
    setError(null);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/course/teacher/students/${studentId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể xóa học sinh.');
      setConfirmDeleteStudentId(null);
      setStatusMessage('Đã xóa học sinh khỏi danh sách lớp.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi xóa học sinh.');
    }
  };

  const filteredStudents = students.filter((s) => {
    if (filterClassId !== 'all' && s.classId !== filterClassId) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      return (
        s.name.toLowerCase().includes(q) || s.className.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-teal-700">
            Không gian quản lí giáo viên · Cô Lan Anh
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Quản lí lớp học, mật khẩu vào lớp & Thành tích học sinh
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Thêm các lớp mới vào khóa học, cấp hoặc đổi mật khẩu lớp và theo dõi kết quả bài thi cuối chương của từng học sinh.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5">
            <p className="text-[11px] text-slate-500">Số lớp</p>
            <p className="font-mono text-lg font-bold text-slate-900 tabular-nums">{classes.length}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5">
            <p className="text-[11px] text-slate-500">Học sinh</p>
            <p className="font-mono text-lg font-bold text-blue-700 tabular-nums">{students.length}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5">
            <p className="text-[11px] text-slate-500">Lượt thi chương</p>
            <p className="font-mono text-lg font-bold text-teal-700 tabular-nums">{recentAttempts.length}</p>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {error}
        </div>
      )}
      {statusMessage && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {statusMessage}
        </div>
      )}

      {/* Top Grid: Create Class + Class List */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleCreateClass}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 lg:col-span-5"
        >
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
              <Plus className="h-4 w-4 text-blue-600" />
              Thêm lớp mới vào khóa học
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Học sinh thuộc lớp này sẽ dùng đúng tên lớp và mật khẩu này để vào học và thi.
            </p>
          </div>

          <div>
            <label htmlFor="new-cls-name" className="block text-xs font-semibold text-slate-800">
              Tên lớp (VD: 12A1, 12 Hóa Chuyên)
            </label>
            <input
              id="new-cls-name"
              type="text"
              required
              value={newClassName}
              onChange={(e) => setNewClassName(e.target.value)}
              placeholder="Ví dụ: 12A1"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="new-cls-cohort" className="block text-xs font-semibold text-slate-800">
              Khóa học / Niên khóa
            </label>
            <input
              id="new-cls-cohort"
              type="text"
              value={newCohort}
              onChange={(e) => setNewCohort(e.target.value)}
              placeholder="Khóa 2025–2026"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="new-cls-pass" className="block text-xs font-semibold text-slate-800">
              Mật khẩu vào lớp (tối thiểu 4 ký tự)
            </label>
            <input
              id="new-cls-pass"
              type="text"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Ví dụ: hoa12a1"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="new-cls-desc" className="block text-xs font-semibold text-slate-800">
              Ghi chú lớp (tùy chọn)
            </label>
            <input
              id="new-cls-desc"
              type="text"
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="Ví dụ: Nhóm ôn thi mục tiêu 9+ điểm"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={isCreating}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
          >
            <Plus className="h-4 w-4" />
            {isCreating ? 'Đang thêm lớp...' : 'Thêm lớp vào khóa học'}
          </button>
        </form>

        {/* Existing Classes Panel */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-900">
              Danh sách các lớp trong khóa học ({classes.length})
            </h3>
          </div>

          {loading ? (
            <p className="text-xs text-slate-500">Đang tải danh sách lớp...</p>
          ) : classes.length === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600">
              Chưa có lớp nào. Cô Lan Anh hãy điền form bên trái để mở lớp đầu tiên cho học sinh nhé.
            </div>
          ) : (
            <div className="space-y-3">
              {classes.map((cls) => (
                <div
                  key={cls.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-display text-base font-bold text-slate-900">
                          Lớp {cls.name}
                        </span>
                        <span>· {cls.courseCohort}</span>
                        <span
                          className={`font-semibold ${
                            cls.isActive ? 'text-teal-700' : 'text-rose-700'
                          }`}
                        >
                          · {cls.isActive ? 'Đang mở' : 'Đã tạm khóa'}
                        </span>
                      </div>
                      {cls.description && (
                        <p className="mt-0.5 text-xs text-slate-600">{cls.description}</p>
                      )}
                      <p className="mt-1 text-xs text-slate-500 tabular-nums">
                        Sĩ số đã vào học: <strong>{cls.studentCount}</strong> học sinh · Lượt thi chương:{' '}
                        <strong>{cls.attemptCount}</strong>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPassClassId(editingPassClassId === cls.id ? null : cls.id);
                          setReplacementPassword('');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <KeyRound className="h-3.5 w-3.5 text-blue-600" />
                        Đổi mật khẩu
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleActive(cls)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        {cls.isActive ? (
                          <>
                            <Lock className="h-3.5 w-3.5 text-amber-600" />
                            Tạm khóa
                          </>
                        ) : (
                          <>
                            <Unlock className="h-3.5 w-3.5 text-teal-600" />
                            Mở lớp
                          </>
                        )}
                      </button>

                      {confirmDeleteClassId === cls.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleDeleteClass(cls.id)}
                            className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                          >
                            Xác nhận xóa
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteClassId(null)}
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-600"
                          >
                            Hủy
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteClassId(cls.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Xóa
                        </button>
                      )}
                    </div>
                  </div>

                  {editingPassClassId === cls.id && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
                      <input
                        type="text"
                        value={replacementPassword}
                        onChange={(e) => setReplacementPassword(e.target.value)}
                        placeholder="Nhập mật khẩu lớp mới (≥ 4 ký tự)"
                        className="flex-1 min-w-44 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSaveNewPassword(cls.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Lưu mật khẩu mới
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Student Roster & Chapter Exam Performance */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
              <Users className="h-4 w-4 text-blue-600" />
              Danh sách học sinh & Điểm thi cuối chương ({filteredStudents.length})
            </h3>
            <p className="text-xs text-slate-500">
              Theo dõi học sinh đã đăng nhập vào lớp và điểm cao nhất của từng bài thi cuối chương.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterClassId}
              onChange={(e) => setFilterClassId(e.target.value)}
              aria-label="Lọc học sinh theo lớp"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              <option value="all">Tất cả các lớp</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  Lớp {c.name}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên học sinh..."
                className="rounded-lg border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {filteredStudents.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600">
            Chưa có học sinh nào phù hợp với bộ lọc hiện tại.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="border-b border-slate-200 px-3 py-2.5 font-semibold">Học sinh</th>
                  <th className="border-b border-slate-200 px-3 py-2.5 font-semibold">Lớp</th>
                  <th className="border-b border-slate-200 px-3 py-2.5 font-semibold text-right">Ch.1</th>
                  <th className="border-b border-slate-200 px-3 py-2.5 font-semibold text-right">Ch.2</th>
                  <th className="border-b border-slate-200 px-3 py-2.5 font-semibold text-right">Ch.3</th>
                  <th className="border-b border-slate-200 px-3 py-2.5 font-semibold text-right">Ch.4</th>
                  <th className="border-b border-slate-200 px-3 py-2.5 font-semibold text-right">ĐTB</th>
                  <th className="border-b border-slate-200 px-3 py-2.5 font-semibold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredStudents.map((stu) => (
                  <tr key={stu.id} className="bg-white">
                    <td className="px-3 py-2.5 font-medium text-slate-900">{stu.name}</td>
                    <td className="px-3 py-2.5">{stu.className}</td>
                    {(['chuong-1', 'chuong-2', 'chuong-3', 'chuong-4'] as const).map((chKey) => (
                      <td key={chKey} className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {stu.chapterBestScores[chKey] !== null &&
                        stu.chapterBestScores[chKey] !== undefined
                          ? stu.chapterBestScores[chKey]!.toFixed(2)
                          : '—'}
                      </td>
                    ))}
                    <td className="px-3 py-2.5 text-right font-mono font-bold text-blue-700 tabular-nums">
                      {stu.averageBestScore !== null ? stu.averageBestScore.toFixed(2) : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {confirmDeleteStudentId === stu.id ? (
                        <span className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleDeleteStudent(stu.id)}
                            className="rounded bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white"
                          >
                            Xóa
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteStudentId(null)}
                            className="rounded border border-slate-200 px-2 py-1 text-[11px] text-slate-600"
                          >
                            Hủy
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteStudentId(stu.id)}
                          className="text-xs text-rose-700 hover:underline"
                        >
                          Gỡ tên
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Embedded Class & Course Leaderboard */}
      <ChapterLeaderboard
        authToken={authToken}
        defaultChapterId="chuong-1"
        defaultClassId={classes[0]?.id ?? null}
        refreshTrigger={leaderboardRefresh}
      />
    </div>
  );
}
