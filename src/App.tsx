import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  FlaskConical,
  History,
  Home,
  LogOut,
  Menu,
  MessageSquareText,
  Play,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AiTutorChat } from './components/AiTutorChat';
import { ChapterLearning } from './components/ChapterLearning';
import { CourseAccessGate } from './components/CourseAccessGate';
import { ExamGeneratorAndRoom } from './components/ExamGeneratorAndRoom';
import { LearningHistoryPanel } from './components/LearningHistoryPanel';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { TeacherClassManager } from './components/TeacherClassManager';
import { CURRICULUM_CHAPTERS } from './data/curriculum';
import { CourseSession, LearningHistoryRecord } from './types/chemistry';

type ActiveSection = 'home' | 'chapters' | 'exam' | 'tutor' | 'history' | 'teacher';

const STORAGE_KEY_HISTORY = 'hh12_lan_anh_learning_history_v1';

export default function App() {
  const [courseSession, setCourseSession] = useState<CourseSession | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<ActiveSection>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Cross-section navigation states
  const [examChapterFilter, setExamChapterFilter] = useState<string | null>(null);
  const [launchChapterTestId, setLaunchChapterTestId] = useState<string | null>(null);
  const [tutorLessonContext, setTutorLessonContext] = useState<string | null>(null);
  const [pendingDrillRequest, setPendingDrillRequest] = useState<{
    chapter: string;
    topicFocus: string;
    questionCount: number;
  } | null>(null);

  const [historyRecords, setHistoryRecords] = useState<LearningHistoryRecord[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_HISTORY);
      return raw ? (JSON.parse(raw) as LearningHistoryRecord[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(historyRecords));
    } catch {
      // Ignore storage quota errors
    }
  }, [historyRecords]);

  const handleLogout = () => {
    setCourseSession(null);
    setActiveSection('home');
    setMobileMenuOpen(false);
    setAuthNotice(null);
  };

  const handleAuthExpired = () => {
    setCourseSession(null);
    setActiveSection('home');
    setMobileMenuOpen(false);
    setAuthNotice('Phiên đăng nhập lớp học đã hết hạn. Em hoặc cô vui lòng đăng nhập lại.');
  };

  const navigateTo = (section: ActiveSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLaunchChapterTest = (chapterId: string) => {
    setLaunchChapterTestId(chapterId);
    navigateTo('exam');
  };

  const handleRecordCompleted = (record: LearningHistoryRecord) => {
    setHistoryRecords((prev) => [record, ...prev]);
  };

  const handleClearHistory = () => {
    setHistoryRecords([]);
    try {
      localStorage.removeItem(STORAGE_KEY_HISTORY);
    } catch {
      // Ignore
    }
  };

  if (!courseSession) {
    return (
      <div>
        {authNotice && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs font-medium text-amber-900">
            {authNotice}
          </div>
        )}
        <CourseAccessGate
          onAuthenticated={(sess) => {
            setCourseSession(sess);
            setAuthNotice(null);
            setActiveSection(sess.role === 'teacher' ? 'teacher' : 'home');
          }}
        />
        <OfflineIndicator />
      </div>
    );
  }

  const navItems: Array<{
    id: ActiveSection;
    label: string;
    shortLabel: string;
    icon: typeof Home;
  }> =
    courseSession.role === 'teacher'
      ? [
          { id: 'teacher', label: 'Quản lí lớp', shortLabel: 'Quản lí', icon: ShieldCheck },
          { id: 'home', label: 'Tổng quan', shortLabel: 'Trang chủ', icon: Home },
          { id: 'chapters', label: 'Học theo chương', shortLabel: 'Bài học', icon: BookOpen },
          { id: 'exam', label: 'Thi & Xếp hạng', shortLabel: 'Làm đề', icon: ClipboardCheck },
          { id: 'tutor', label: 'Gia sư AI', shortLabel: 'Hỏi cô AI', icon: MessageSquareText },
        ]
      : [
          { id: 'home', label: 'Tổng quan', shortLabel: 'Trang chủ', icon: Home },
          { id: 'chapters', label: 'Học theo chương', shortLabel: 'Bài học', icon: BookOpen },
          { id: 'exam', label: 'Thi & Xếp hạng', shortLabel: 'Làm đề', icon: ClipboardCheck },
          { id: 'tutor', label: 'Gia sư AI', shortLabel: 'Hỏi cô AI', icon: MessageSquareText },
          { id: 'history', label: 'Lịch sử', shortLabel: 'Lịch sử', icon: History },
        ];

  const chapterTopAccents = [
    'border-t-blue-600',
    'border-t-teal-600',
    'border-t-indigo-600',
    'border-t-amber-600',
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F9FC] text-slate-900">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-4 py-3.5 sm:px-6">
          {/* Zone 1: Single-line Wordmark */}
          <button
            type="button"
            onClick={() => navigateTo(courseSession.role === 'teacher' ? 'teacher' : 'home')}
            className="font-display text-xl font-extrabold tracking-tight text-blue-950 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            Hóa Học 12
          </button>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-slate-600">
            {navItems.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`whitespace-nowrap shrink-0 transition-colors hover:text-blue-700 ${
                    active ? 'text-blue-700 font-semibold underline underline-offset-8 decoration-2' : ''
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Identity, PWA Install, Exit & Primary CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden md:inline-block max-w-44 truncate text-xs font-medium text-slate-600 whitespace-nowrap">
              {courseSession.displayName}
              {courseSession.className ? ` · ${courseSession.className}` : ''}
            </span>
            <div className="hidden sm:inline-flex">
              <PWAInstallButton compact />
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Thoát khỏi lớp học hiện tại"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5 text-slate-500" />
              <span className="hidden sm:inline">Thoát</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setExamChapterFilter(null);
                navigateTo('exam');
              }}
              className="rounded-lg bg-blue-600 px-3 sm:px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              Làm đề ngay
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 lg:hidden"
              aria-label="Mở menu điều hướng"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2 text-xs text-slate-600">
              <span>
                Đang đăng nhập: <strong className="text-slate-900">{courseSession.displayName}</strong>
                {courseSession.className ? ` · Lớp ${courseSession.className}` : ''}
              </span>
              <PWAInstallButton compact />
            </div>
            <div className="flex flex-col gap-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`rounded-lg px-3 py-2 text-left text-sm font-medium ${
                    activeSection === item.id
                      ? 'bg-blue-50 text-blue-800 font-semibold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-6xl flex-1 overflow-x-hidden px-4 py-6 pb-24 sm:px-6 sm:py-8 lg:py-10 lg:pb-10">
        {activeSection === 'home' && (
          <div className="space-y-12">
            {/* Hero 2-Column Split with Deep Cobalt Academic Contrast */}
            <section className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
              <div className="flex flex-col justify-between rounded-2xl bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 p-7 sm:p-9 text-white lg:col-span-6">
                <div className="space-y-4">
                  <p className="text-xs font-semibold text-teal-300">
                    SGK Kết nối tri thức với cuộc sống · Phát triển bởi cô Lan Anh
                  </p>
                  <h1 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl leading-tight">
                    Hóa Học 12 – Chinh Phục Điểm Cao
                  </h1>
                  <p className="text-sm sm:text-base leading-relaxed text-slate-200">
                    Trợ lý học tập và luyện thi Tốt nghiệp THPT môn Hóa học 12. Trọn bộ kiến thức 4 chuyên đề, 4 đề ôn tập chuẩn 28 câu theo từng chương (có câu Vận dụng cao), chấm điểm tự động và giải thích từng bước.
                  </p>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setExamChapterFilter(null);
                      navigateTo('exam');
                    }}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-400 transition-colors"
                  >
                    Luyện đề 28 câu theo chương
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('chapters')}
                    className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
                  >
                    Học theo từng chương
                  </button>
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 lg:col-span-6">
                <img
                  src="/src/assets/images/hero_chemistry_lab_1795877167046.jpg"
                  alt="Bàn thí nghiệm Hóa học hữu cơ hiện đại với bình chuẩn độ và mô hình phân tử"
                  referrerPolicy="no-referrer"
                  className="h-64 w-full object-cover lg:h-full"
                />
              </div>
            </section>

            {/* Full-Width 4-Chapter Curriculum + Direct 28-Question Review Exam Strip */}
            <section className="space-y-4">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    4 Chương trọng tâm & Đề ôn tập chuẩn 2025 theo từng chương
                  </h2>
                  <p className="text-xs text-slate-600">
                    Mỗi chương có đầy đủ bài giảng lý thuyết và 1 đề ôn tập 28 câu (18 nhiều lựa chọn · 4 Đúng/Sai · 6 trả lời ngắn gồm 2 câu Vận dụng cao).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('chapters')}
                  className="text-xs font-semibold text-blue-700 hover:underline self-start sm:self-auto"
                >
                  Xem toàn bộ 11 bài học →
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {CURRICULUM_CHAPTERS.map((ch, idx) => (
                  <div
                    key={ch.id}
                    className={`flex flex-col justify-between rounded-xl border border-slate-200 border-t-4 ${
                      chapterTopAccents[idx % chapterTopAccents.length]
                    } bg-white p-5 transition-shadow hover:shadow-sm`}
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span className="font-semibold text-blue-700">{ch.order}</span>
                        <span className="tabular-nums">{ch.lessons.length} bài · 1 đề 28 câu</span>
                      </div>
                      <h3 className="mt-2 font-display text-base font-bold text-slate-900">
                        {ch.title}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-slate-600 line-clamp-3">
                        {ch.overview}
                      </p>
                    </div>
                    <div className="mt-5 flex flex-col gap-2 border-t border-slate-100 pt-3.5">
                      <button
                        type="button"
                        onClick={() => handleLaunchChapterTest(ch.id)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
                      >
                        <Play className="h-3.5 w-3.5" />
                        Làm đề ôn tập 28 câu
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateTo('chapters')}
                        className="inline-flex w-full items-center justify-center gap-1 text-xs font-semibold text-slate-700 hover:text-blue-700 py-1"
                      >
                        Học lý thuyết {ch.order} <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Feature Spotlights (2 Columns) */}
            <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white">
                <img
                  src="/src/assets/images/molecular_structure_study_1795877167678.jpg"
                  alt="Mô hình cấu trúc phân tử glucose và nhóm ester"
                  referrerPolicy="no-referrer"
                  className="h-52 w-full object-cover border-b border-slate-200"
                />
                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <p className="text-xs font-semibold text-teal-700">
                      Định hướng năng lực 2025 & Thực nghiệm hóa học
                    </p>
                    <h3 className="mt-1 font-display text-lg font-bold text-slate-900">
                      Phòng thí nghiệm mô phỏng & Tạo đề AI linh hoạt
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      Thực hành quan sát hiện tượng tráng bạc, phản ứng thủy phân ester trong acid/kiềm, cân bằng ion lưỡng cực theo pH và rèn trọn bộ 3 dạng câu hỏi chuẩn kỳ thi Tốt nghiệp THPT mới.
                    </p>
                  </div>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => navigateTo('chapters')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-xs font-semibold text-teal-900 hover:bg-teal-100"
                    >
                      <FlaskConical className="h-3.5 w-3.5 text-teal-700" />
                      Vào phòng thí nghiệm
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('exam')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Mở trình tạo đề
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6">
                <div className="space-y-5">
                  <div className="flex items-center gap-4">
                    <img
                      src="/src/assets/images/teacher_lan_anh_portrait_1795877168836.jpg"
                      alt="Cô Lan Anh - Giáo viên Hóa học 12"
                      referrerPolicy="no-referrer"
                      className="h-20 w-20 rounded-xl object-cover border border-slate-200 shrink-0"
                    />
                    <div>
                      <p className="text-xs font-semibold text-blue-700">Hỏi đáp cùng giáo viên AI</p>
                      <h3 className="mt-0.5 font-display text-lg font-bold text-slate-900">
                        Gia sư Hóa học 12 – Cô Lan Anh
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        Giải thích bản chất khoa học · Nhận diện ảnh đề bài · Gợi ý không lộ đáp án
                      </p>
                    </div>
                  </div>

                  <p className="text-sm leading-relaxed text-slate-600">
                    Khi gặp bài toán hỗn hợp ester khó, phương trình phản ứng hữu cơ hay câu hỏi thực tế chưa rõ bản chất, em có thể gửi câu hỏi hoặc chụp ảnh đề bài để cô phân tích dữ kiện và hướng dẫn từng bước rõ ràng.
                  </p>

                  <div className="rounded-lg border border-blue-100 bg-blue-50/70 p-4 text-xs leading-relaxed text-slate-700">
                    “Điểm cao môn Hóa không đến từ việc học vẹt công thức giải nhanh, mà từ hiểu đúng bản chất phản ứng, cân bằng chính xác tỉ lệ mol và tránh được các bẫy ngôn từ quen thuộc.” — Cô Lan Anh
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setTutorLessonContext(null);
                      navigateTo('tutor');
                    }}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    Hỏi cô Lan Anh ngay
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('history')}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Xem lịch sử ôn tập ({historyRecords.length})
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {activeSection === 'teacher' && courseSession.role === 'teacher' && (
          <TeacherClassManager authToken={courseSession.token} />
        )}

        {activeSection === 'chapters' && (
          <ChapterLearning
            authToken={courseSession.token}
            onAuthExpired={handleAuthExpired}
            onAskTutorAboutLesson={(lessonContext) => {
              setTutorLessonContext(lessonContext);
              navigateTo('tutor');
            }}
            onStartChapterReviewTest={handleLaunchChapterTest}
          />
        )}

        {activeSection === 'exam' && (
          <ExamGeneratorAndRoom
            courseSession={courseSession}
            onAuthExpired={handleAuthExpired}
            initialChapterFilter={examChapterFilter}
            launchChapterTestId={launchChapterTestId}
            onClearLaunchChapterTest={() => setLaunchChapterTestId(null)}
            pendingDrillRequest={pendingDrillRequest}
            onClearPendingDrill={() => setPendingDrillRequest(null)}
            historyRecords={historyRecords}
            onRecordCompleted={handleRecordCompleted}
          />
        )}

        {activeSection === 'tutor' && (
          <AiTutorChat
            authToken={courseSession.token}
            onAuthExpired={handleAuthExpired}
            initialLessonContext={tutorLessonContext}
          />
        )}

        {activeSection === 'history' && (
          <LearningHistoryPanel
            records={historyRecords}
            onClearHistory={handleClearHistory}
            onLaunchRemedialDrill={(chapter, topicFocus) => {
              setPendingDrillRequest({ chapter, topicFocus, questionCount: 5 });
              navigateTo('exam');
            }}
            onGoToExam={() => navigateTo('exam')}
          />
        )}
      </main>

      {/* Clean Editorial Footer */}
      <footer className="border-t border-slate-200 bg-white pb-20 lg:pb-0">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            Hóa Học 12 – Chinh Phục Điểm Cao · Phát triển bởi cô Lan Anh
          </p>
          <p>
            Học trên mọi thiết bị · Không cần tài khoản Google · SGK Kết nối tri thức
          </p>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Điều hướng nhanh trên điện thoại"
        className="fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-sm pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div className="grid grid-cols-5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] transition-colors ${
                  active
                    ? 'font-semibold text-blue-700 bg-blue-50/70'
                    : 'font-medium text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-blue-700' : 'text-slate-500'}`} />
                <span className="truncate max-w-full">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator />
    </div>
  );
}
