import { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, LogIn, ShieldCheck, Smartphone, Users } from 'lucide-react';
import { CourseClassPublic, CourseSession } from '../types/chemistry';
import { PWAInstallButton } from './PWAInstallButton';

interface CourseAccessGateProps {
  onAuthenticated: (session: CourseSession) => void;
}

type GateTab = 'student' | 'teacher';

export function CourseAccessGate({ onAuthenticated }: CourseAccessGateProps) {
  const [activeTab, setActiveTab] = useState<GateTab>('student');
  const [classes, setClasses] = useState<CourseClassPublic[]>([]);
  const [teacherNeedsSetup, setTeacherNeedsSetup] = useState<boolean>(false);
  const [loadingInfo, setLoadingInfo] = useState<boolean>(true);

  // Student login form state
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [studentName, setStudentName] = useState<string>('');
  const [classPassword, setClassPassword] = useState<string>('');
  const [showStudentPass, setShowStudentPass] = useState<boolean>(false);
  const [studentError, setStudentError] = useState<string | null>(null);
  const [isSubmittingStudent, setIsSubmittingStudent] = useState<boolean>(false);

  // Teacher login / setup form state
  const [teacherPassword, setTeacherPassword] = useState<string>('');
  const [teacherConfirmPassword, setTeacherConfirmPassword] = useState<string>('');
  const [showTeacherPass, setShowTeacherPass] = useState<boolean>(false);
  const [teacherError, setTeacherError] = useState<string | null>(null);
  const [isSubmittingTeacher, setIsSubmittingTeacher] = useState<boolean>(false);

  const loadPublicCourseInfo = async () => {
    setLoadingInfo(true);
    try {
      const res = await fetch('/api/course/public-info');
      const data = await res.json();
      if (res.ok) {
        const list = (data.classes ?? []) as CourseClassPublic[];
        setClasses(list);
        setTeacherNeedsSetup(Boolean(data.teacherNeedsSetup));
        const firstActive = list.find((c) => c.isActive) ?? list[0];
        if (firstActive && !selectedClassId) {
          setSelectedClassId(firstActive.id);
        }
      }
    } catch {
      // Keep graceful empty state
    } finally {
      setLoadingInfo(false);
    }
  };

  useEffect(() => {
    void loadPublicCourseInfo();
  }, []);

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStudentError(null);

    if (!selectedClassId) {
      setStudentError('Vui lòng chọn lớp học của em.');
      return;
    }
    if (studentName.trim().length < 2) {
      setStudentError('Vui lòng nhập đầy đủ họ và tên (từ 2 ký tự trở lên).');
      return;
    }
    if (!classPassword.trim()) {
      setStudentError('Vui lòng nhập mật khẩu lớp do giáo viên cung cấp.');
      return;
    }

    setIsSubmittingStudent(true);
    try {
      const res = await fetch('/api/course/student/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName: studentName.trim(),
          classId: selectedClassId,
          password: classPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.error || 'Sai mật khẩu lớp. Em không thể vào học và dự thi.'
        );
      }
      onAuthenticated({
        token: data.token,
        role: data.session.role,
        displayName: data.session.displayName,
        classId: data.session.classId,
        className: data.session.className,
        courseCohort: data.session.courseCohort,
      });
    } catch (err) {
      setStudentError(
        err instanceof Error ? err.message : 'Không thể xác thực thông tin lớp học.'
      );
    } finally {
      setIsSubmittingStudent(false);
    }
  };

  const handleTeacherSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTeacherError(null);

    if (teacherPassword.trim().length < 4) {
      setTeacherError('Mật khẩu giáo viên cần dài ít nhất 4 ký tự.');
      return;
    }

    if (teacherNeedsSetup && teacherPassword !== teacherConfirmPassword) {
      setTeacherError('Hai lần nhập mật khẩu giáo viên chưa khớp nhau.');
      return;
    }

    setIsSubmittingTeacher(true);
    try {
      const endpoint = teacherNeedsSetup
        ? '/api/course/teacher/setup'
        : '/api/course/teacher/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: teacherPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Mật khẩu giáo viên không chính xác.');
      }
      onAuthenticated({
        token: data.token,
        role: 'teacher',
        displayName: data.session.displayName,
        classId: null,
        className: null,
        courseCohort: data.session.courseCohort,
      });
    } catch (err) {
      setTeacherError(
        err instanceof Error ? err.message : 'Không thể đăng nhập quyền giáo viên.'
      );
    } finally {
      setIsSubmittingTeacher(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F9FC] flex flex-col justify-center px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8 lg:items-stretch">
        {/* Branded Course Welcome (appears below login card on mobile phones) */}
        <section className="order-2 lg:order-1 flex flex-col justify-between rounded-2xl bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 p-6 sm:p-8 text-white lg:col-span-6">
          <div className="space-y-4 sm:space-y-5">
            <p className="text-xs font-semibold text-teal-300">
              SGK Kết nối tri thức với cuộc sống · Khóa học Hóa học 12 của cô Lan Anh
            </p>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-4xl leading-tight">
              Hóa Học 12 – Chinh Phục Điểm Cao
            </h1>
            <p className="text-sm leading-relaxed text-slate-200">
              Toàn bộ khóa học gồm 4 chuyên đề trọng tâm, 11 bài giảng chuẩn công thức cấu tạo, 110 câu hỏi luyện tập nhanh, 4 đề thi cuối chương 28 câu theo chuẩn 2025 và bảng xếp hạng thành tích theo từng lớp và toàn khóa.
            </p>

            <div className="overflow-hidden rounded-xl border border-white/15">
              <img
                src="/src/assets/images/hero_chemistry_lab_1795877167046.jpg"
                alt="Phòng thí nghiệm Hóa học 12"
                referrerPolicy="no-referrer"
                className="h-40 sm:h-44 w-full object-cover"
              />
            </div>
          </div>

          <div className="mt-5 space-y-3">
            <div className="rounded-xl border border-teal-400/30 bg-teal-500/10 p-4 text-xs leading-relaxed text-slate-100">
              <p className="font-semibold text-teal-300 flex items-center gap-1.5">
                <Smartphone className="h-3.5 w-3.5 shrink-0" />
                Học ngay trên điện thoại · Không cần tài khoản Google
              </p>
              <p className="mt-1">
                Học sinh chỉ cần chọn đúng lớp, nhập họ tên và mật khẩu lớp do cô Lan Anh cung cấp là có thể học và làm bài thi trực tiếp trên điện thoại hoặc máy tính.
              </p>
            </div>

            <div className="rounded-xl border border-white/15 bg-white/10 p-4 text-xs leading-relaxed text-slate-100">
              <p className="font-semibold text-teal-300 flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                Quy định vào khóa học & phòng thi
              </p>
              <p className="mt-1">
                Nếu nhập sai mật khẩu lớp sẽ không thể vào học bài giảng và không thể tham gia làm bài thi.
              </p>
            </div>
          </div>
        </section>

        {/* Login / Teacher Gate Card (appears first on mobile phones) */}
        <section className="order-1 lg:order-2 flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 lg:col-span-6">
          <div>
            {/* Mode Switcher */}
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('student');
                  setStudentError(null);
                }}
                className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors ${
                  activeTab === 'student'
                    ? 'bg-white text-blue-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="h-4 w-4 text-blue-600" />
                Học sinh vào lớp
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('teacher');
                  setTeacherError(null);
                }}
                className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors ${
                  activeTab === 'teacher'
                    ? 'bg-white text-blue-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldCheck className="h-4 w-4 text-teal-600" />
                Giáo viên quản lí
              </button>
            </div>

            {activeTab === 'student' && (
              <form onSubmit={handleStudentSubmit} className="mt-5 space-y-4 sm:space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-xl font-bold text-slate-900">
                      Đăng nhập lớp học
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Không cần tài khoản Google · Chỉ cần tên em và mật khẩu lớp.
                    </p>
                  </div>
                </div>

                {loadingInfo ? (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
                    Đang tải danh sách lớp học...
                  </div>
                ) : classes.length === 0 ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950 space-y-3">
                    <p className="font-semibold">
                      Hiện chưa có lớp học nào được mở trong khóa học.
                    </p>
                    <p>
                      Giáo viên vui lòng chuyển sang mục <strong>Giáo viên quản lí</strong> để thiết lập mật khẩu giáo viên và thêm các lớp (kèm mật khẩu lớp) cho học sinh.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('teacher')}
                      className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
                    >
                      Chuyển sang Giáo viên quản lí →
                    </button>
                  </div>
                ) : (
                  <>
                    <div>
                      <label htmlFor="gate-class" className="block text-xs font-semibold text-slate-800">
                        1. Chọn lớp của em
                      </label>
                      <select
                        id="gate-class"
                        value={selectedClassId}
                        onChange={(e) => setSelectedClassId(e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
                      >
                        {classes.map((cls) => (
                          <option key={cls.id} value={cls.id}>
                            Lớp {cls.name} · {cls.courseCohort}
                            {!cls.isActive ? ' (Đang tạm khóa)' : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="gate-student-name" className="block text-xs font-semibold text-slate-800">
                        2. Họ và tên học sinh
                      </label>
                      <input
                        id="gate-student-name"
                        type="text"
                        autoComplete="name"
                        value={studentName}
                        onChange={(e) => setStudentName(e.target.value)}
                        placeholder="Ví dụ: Nguyễn Minh Anh"
                        className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="gate-class-pass" className="block text-xs font-semibold text-slate-800">
                        3. Mật khẩu lớp
                      </label>
                      <div className="relative mt-1.5">
                        <input
                          id="gate-class-pass"
                          type={showStudentPass ? 'text' : 'password'}
                          value={classPassword}
                          onChange={(e) => setClassPassword(e.target.value)}
                          placeholder="Nhập mật khẩu lớp do cô Lan Anh cấp"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowStudentPass((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                          aria-label={showStudentPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                        >
                          {showStudentPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    {studentError && (
                      <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                        {studentError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isSubmittingStudent}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
                    >
                      <LogIn className="h-4 w-4" />
                      {isSubmittingStudent ? 'Đang kiểm tra mật khẩu lớp...' : 'Vào học & Làm bài thi'}
                    </button>
                  </>
                )}
              </form>
            )}

            {activeTab === 'teacher' && (
              <form onSubmit={handleTeacherSubmit} className="mt-6 space-y-5">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    {teacherNeedsSetup
                      ? 'Thiết lập mật khẩu giáo viên lần đầu'
                      : 'Đăng nhập Giáo viên (Cô Lan Anh)'}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {teacherNeedsSetup
                      ? 'Chưa phát hiện mật khẩu giáo viên. Hãy tạo mật khẩu quản lí lần đầu để thêm các lớp học và theo dõi bảng điểm học sinh.'
                      : 'Đăng nhập để thêm lớp vào khóa học, cấp hoặc đổi mật khẩu lớp và xem bảng xếp hạng học sinh.'}
                  </p>
                </div>

                <div>
                  <label htmlFor="gate-teacher-pass" className="block text-xs font-semibold text-slate-800">
                    {teacherNeedsSetup ? 'Tạo mật khẩu giáo viên mới' : 'Mật khẩu giáo viên'}
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="gate-teacher-pass"
                      type={showTeacherPass ? 'text' : 'password'}
                      value={teacherPassword}
                      onChange={(e) => setTeacherPassword(e.target.value)}
                      placeholder="Nhập mật khẩu (tối thiểu 4 ký tự)"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowTeacherPass((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      aria-label={showTeacherPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    >
                      {showTeacherPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {teacherNeedsSetup && (
                  <div>
                    <label htmlFor="gate-teacher-confirm" className="block text-xs font-semibold text-slate-800">
                      Xác nhận lại mật khẩu giáo viên
                    </label>
                    <input
                      id="gate-teacher-confirm"
                      type={showTeacherPass ? 'text' : 'password'}
                      value={teacherConfirmPassword}
                      onChange={(e) => setTeacherConfirmPassword(e.target.value)}
                      placeholder="Nhập lại mật khẩu giống ở trên"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                )}

                {teacherError && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                    {teacherError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmittingTeacher}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 transition-colors"
                >
                  <KeyRound className="h-4 w-4" />
                  {isSubmittingTeacher
                    ? 'Đang xác thực...'
                    : teacherNeedsSetup
                    ? 'Lưu mật khẩu & Vào trang quản lí lớp'
                    : 'Đăng nhập trang quản lí lớp'}
                </button>
              </form>
            )}
          </div>

          <div className="mt-6 flex flex-col gap-3 border-t border-slate-100 pt-4 text-xs text-slate-500">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-slate-700">
                Dùng trên điện thoại như ứng dụng riêng:
              </span>
              <PWAInstallButton />
            </div>
            <p>
              Thông tin lớp và mật khẩu được xác thực an toàn trên máy chủ. Liên hệ cô Lan Anh nếu em quên mật khẩu lớp.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
