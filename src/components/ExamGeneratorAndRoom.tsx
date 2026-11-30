import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Flag,
  HelpCircle,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
  Target,
  XCircle,
} from 'lucide-react';
import { CURRICULUM_CHAPTERS } from '../data/curriculum';
import { CHAPTER_REVIEW_TESTS, CHAPTER_REVIEW_TEST_LIST } from '../data/chapterTests';
import { PRESET_2020_2024_TEST } from '../data/presetTests';
import {
  CoachingFeedback,
  CourseSession,
  ExamQuestion,
  ExamStyle,
  GeneratedTest,
  GradingSummary,
  LearningHistoryRecord,
  StudentAnswers,
  TestType,
} from '../types/chemistry';
import { gradeTestSubmission } from '../utils/grading';
import { ChapterLeaderboard } from './ChapterLeaderboard';
import { ChemMarkdown } from './ChemMarkdown';
import { ChemText } from './ChemText';

interface ExamGeneratorAndRoomProps {
  courseSession: CourseSession;
  onAuthExpired?: () => void;
  initialChapterFilter?: string | null;
  launchChapterTestId?: string | null;
  onClearLaunchChapterTest?: () => void;
  pendingDrillRequest?: {
    chapter: string;
    topicFocus: string;
    questionCount: number;
  } | null;
  onClearPendingDrill?: () => void;
  historyRecords: LearningHistoryRecord[];
  onRecordCompleted: (record: LearningHistoryRecord) => void;
}

type ExamMode = 'setup' | 'taking' | 'review';

const TEST_TYPE_LABELS: Array<{ id: TestType; label: string; desc: string }> = [
  { id: 'chapter', label: 'Kiểm tra theo chương', desc: 'Tập trung 1 hoặc vài chương đã chọn' },
  { id: 'topic', label: 'Luyện theo chuyên đề', desc: 'Đào sâu dạng bài trọng tâm' },
  { id: 'semester', label: 'Ôn thi học kì', desc: 'Tổng hợp kiến thức theo học kì' },
  { id: 'graduation', label: 'Thi thử Tốt nghiệp THPT', desc: 'Bao phủ toàn diện chương trình 12' },
  { id: 'basic', label: 'Củng cố kiến thức cơ bản', desc: 'Ưu tiên mức Nhận biết – Thông hiểu' },
  { id: 'advanced', label: 'Chinh phục điểm 9–10', desc: 'Tăng cường câu Vận dụng – Vận dụng cao' },
];

export function ExamGeneratorAndRoom({
  courseSession,
  onAuthExpired,
  initialChapterFilter,
  launchChapterTestId,
  onClearLaunchChapterTest,
  pendingDrillRequest,
  onClearPendingDrill,
  historyRecords,
  onRecordCompleted,
}: ExamGeneratorAndRoomProps) {
  const [mode, setMode] = useState<ExamMode>('setup');
  const [leaderboardRefresh, setLeaderboardRefresh] = useState<number>(0);
  const [scoreSyncNote, setScoreSyncNote] = useState<string | null>(null);

  // Configurator state (defaults to full 18 - 4 - 6 structure)
  const [selectedChapters, setSelectedChapters] = useState<string[]>(() =>
    initialChapterFilter ? [initialChapterFilter] : CURRICULUM_CHAPTERS.map((c) => `${c.order}: ${c.title}`)
  );
  const [examStyle, setExamStyle] = useState<ExamStyle>('2025_competency');
  const [testType, setTestType] = useState<TestType>('chapter');
  const [mcCount, setMcCount] = useState<number>(18);
  const [tfCount, setTfCount] = useState<number>(4);
  const [saCount, setSaCount] = useState<number>(6);
  const [customFocus, setCustomFocus] = useState<string>('');
  const [teacherReference, setTeacherReference] = useState<string>('');
  const [showTeacherRef, setShowTeacherRef] = useState<boolean>(false);

  // Active test & grading state
  const [activeTest, setActiveTest] = useState<GeneratedTest | null>(null);
  const [answers, setAnswers] = useState<StudentAnswers>({});
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>({});
  const [currentQIdx, setCurrentQIdx] = useState<number>(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  // AI loading / hints / coaching
  const [isGeneratingTest, setIsGeneratingTest] = useState<boolean>(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [hintsByQ, setHintsByQ] = useState<Record<string, string>>({});
  const [loadingHintId, setLoadingHintId] = useState<string | null>(null);
  const [gradingSummary, setGradingSummary] = useState<GradingSummary | null>(null);
  const [coaching, setCoaching] = useState<CoachingFeedback | null>(null);
  const [isLoadingCoaching, setIsLoadingCoaching] = useState<boolean>(false);

  const startTestSession = (test: GeneratedTest) => {
    setActiveTest(test);
    setAnswers({});
    setFlaggedIds({});
    setHintsByQ({});
    setGradingSummary(null);
    setCoaching(null);
    setCurrentQIdx(0);
    setElapsedSeconds(0);
    setSecondsLeft(test.durationMinutes * 60);
    setMode('taking');
  };

  // Sync external chapter filter
  useEffect(() => {
    if (initialChapterFilter) {
      setSelectedChapters([initialChapterFilter]);
      setTestType('chapter');
      setMode('setup');
    }
  }, [initialChapterFilter]);

  // Launch dedicated 28-question Chapter Review Exam immediately when triggered from Home / Chapters
  useEffect(() => {
    if (launchChapterTestId && CHAPTER_REVIEW_TESTS[launchChapterTestId]) {
      startTestSession(CHAPTER_REVIEW_TESTS[launchChapterTestId]);
      onClearLaunchChapterTest?.();
    }
  }, [launchChapterTestId, onClearLaunchChapterTest]);

  // Handle pending drill request from History or Coaching
  useEffect(() => {
    if (pendingDrillRequest) {
      setSelectedChapters([pendingDrillRequest.chapter]);
      setTestType('topic');
      setExamStyle('2025_competency');
      setMcCount(Math.max(4, Math.min(18, pendingDrillRequest.questionCount)));
      setTfCount(2);
      setSaCount(2);
      setCustomFocus(`Luyện khắc phục lỗ hổng chủ đề: ${pendingDrillRequest.topicFocus}`);
      setMode('setup');
      onClearPendingDrill?.();
    }
  }, [pendingDrillRequest, onClearPendingDrill]);

  // Timer during active test
  useEffect(() => {
    if (mode !== 'taking' || !activeTest) return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [mode, activeTest]);

  const toggleChapter = (label: string) => {
    setSelectedChapters((prev) =>
      prev.includes(label) ? (prev.length > 1 ? prev.filter((x) => x !== label) : prev) : [...prev, label]
    );
  };

  const handleGenerateAiTest = async (overrideParams?: {
    chapters: string[];
    customFocus: string;
    mc: number;
    tf: number;
    sa: number;
  }) => {
    setIsGeneratingTest(true);
    setGenerateError(null);
    try {
      const difficultyProfile =
        testType === 'basic'
          ? 'Cơ bản (ưu tiên Nhận biết và Thông hiểu)'
          : testType === 'advanced'
          ? 'Nâng cao chinh phục điểm 9–10 (ưu tiên Vận dụng và ít nhất 2 câu Vận dụng cao)'
          : 'Cân đối theo ma trận Nhận biết – Thông hiểu – Vận dụng – có ít nhất 2 câu Vận dụng cao ở Phần III';

      const res = await fetch('/api/chemistry/generate-test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${courseSession.token}`,
        },
        body: JSON.stringify({
          chapters: overrideParams?.chapters ?? selectedChapters,
          examStyle,
          testType,
          difficultyProfile,
          questionCounts: {
            mc: overrideParams?.mc ?? mcCount,
            tf: examStyle === '2025_competency' ? (overrideParams?.tf ?? tfCount) : 0,
            sa: examStyle === '2025_competency' ? (overrideParams?.sa ?? saCount) : 0,
          },
          customFocus: overrideParams?.customFocus ?? customFocus,
          teacherReference: teacherReference.trim() || undefined,
        }),
      });
      if (res.status === 401) {
        onAuthExpired?.();
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Không thể tạo đề thi lúc này.');
      }
      if (!data.questions || data.questions.length === 0) {
        throw new Error('Đề thi tạo ra chưa có câu hỏi hợp lệ. Em vui lòng thử lại.');
      }
      startTestSession(data as GeneratedTest);
    } catch (err) {
      setGenerateError(err instanceof Error ? err.message : 'Lỗi kết nối khi tạo đề thi.');
    } finally {
      setIsGeneratingTest(false);
    }
  };

  const handleRequestHint = async (question: ExamQuestion) => {
    setLoadingHintId(question.id);
    try {
      const res = await fetch('/api/chemistry/hint', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${courseSession.token}`,
        },
        body: JSON.stringify({
          question,
          userCurrentAttempt: answers[question.id] ?? null,
        }),
      });
      if (res.status === 401) {
        onAuthExpired?.();
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Không thể lấy gợi ý.');
      }
      setHintsByQ((prev) => ({ ...prev, [question.id]: data.hint }));
    } catch (err) {
      setHintsByQ((prev) => ({
        ...prev,
        [question.id]:
          err instanceof Error ? err.message : 'Hiện chưa thể lấy gợi ý, em thử kiểm tra lại phương trình phản ứng nhé.',
      }));
    } finally {
      setLoadingHintId(null);
    }
  };

  const handleSubmitExam = async () => {
    if (!activeTest) return;
    const summary = gradeTestSubmission(activeTest, answers, elapsedSeconds);
    setGradingSummary(summary);
    setMode('review');

    const weakTopics = summary.topicBreakdowns
      .filter((t) => t.maxPoints > 0 && t.earnedPoints / t.maxPoints < 0.7)
      .map((t) => t.topic);
    const strongTopics = summary.topicBreakdowns
      .filter((t) => t.maxPoints > 0 && t.earnedPoints / t.maxPoints >= 0.7)
      .map((t) => t.topic);

    const chapterMap = new Map<string, { earned: number; max: number }>();
    for (const r of summary.questionResults) {
      const cur = chapterMap.get(r.chapter) ?? { earned: 0, max: 0 };
      cur.earned += r.earnedPoints;
      cur.max += r.maxPoints;
      chapterMap.set(r.chapter, cur);
    }

    const record: LearningHistoryRecord = {
      id: `hist-${Date.now()}`,
      studentName: courseSession.className
        ? `${courseSession.displayName} (Lớp ${courseSession.className})`
        : courseSession.displayName,
      testName: activeTest.title,
      examStyleLabel: activeTest.examStyleLabel,
      dateTime: new Date().toLocaleString('vi-VN'),
      questionCount: summary.totalQuestions,
      scale10Score: summary.scale10Score,
      correctCount: summary.correctCount,
      incorrectCount: summary.incorrectCount + summary.partialCount,
      unansweredCount: summary.unansweredCount,
      weakTopics,
      strongTopics,
      chapterStats: Array.from(chapterMap.entries()).map(([chapter, val]) => ({
        chapter,
        accuracyPercent: val.max > 0 ? Math.round((val.earned / val.max) * 100) : 0,
      })),
    };
    onRecordCompleted(record);
    setScoreSyncNote(null);

    const matchedChapterExam = CHAPTER_REVIEW_TEST_LIST.find(
      (item) => item.test.id === activeTest.id
    );
    if (matchedChapterExam && courseSession.role === 'student') {
      try {
        const saveRes = await fetch('/api/course/chapter-results', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${courseSession.token}`,
          },
          body: JSON.stringify({
            chapterId: matchedChapterExam.chapterId,
            chapterTitle: `${matchedChapterExam.chapterOrder}: ${matchedChapterExam.chapterTitle}`,
            testTitle: activeTest.title,
            scale10Score: summary.scale10Score,
            totalScore: summary.totalScore,
            maxScore: summary.maxScore,
            correctCount: summary.correctCount,
            totalQuestions: summary.totalQuestions,
            timeSpentSeconds: summary.timeSpentSeconds,
          }),
        });
        if (saveRes.status === 401) {
          onAuthExpired?.();
          return;
        }
        if (saveRes.ok) {
          setLeaderboardRefresh((n) => n + 1);
          setScoreSyncNote(
            `Đã ghi nhận điểm ${summary.scale10Score.toFixed(2)} vào bảng xếp hạng lớp ${courseSession.className} và toàn khóa.`
          );
        }
      } catch {
        setScoreSyncNote('Chưa đồng bộ được điểm lên bảng xếp hạng lúc này.');
      }
    }

    setIsLoadingCoaching(true);
    try {
      const res = await fetch('/api/chemistry/evaluate-and-coach', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${courseSession.token}`,
        },
        body: JSON.stringify({
          testTitle: activeTest.title,
          gradingSummary: summary,
          historySummary: historyRecords.slice(0, 5),
        }),
      });
      if (res.status === 401) {
        onAuthExpired?.();
        return;
      }
      if (res.ok) {
        const coachData = (await res.json()) as CoachingFeedback;
        setCoaching(coachData);
      }
    } catch {
      // Grading summary remains complete
    } finally {
      setIsLoadingCoaching(false);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const answeredCount = useMemo(() => {
    if (!activeTest) return 0;
    return activeTest.questions.filter((q) => {
      const val = answers[q.id];
      if (q.type === 'multiple_choice') return typeof val === 'number';
      if (q.type === 'short_answer') return typeof val === 'string' && val.trim().length > 0;
      if (q.type === 'true_false' && val && typeof val === 'object') {
        return Object.values(val).some((v) => v !== null);
      }
      return false;
    }).length;
  }, [activeTest, answers]);

  if (mode === 'setup') {
    const chapterAccents = [
      'border-t-blue-600',
      'border-t-teal-600',
      'border-t-indigo-600',
      'border-t-amber-600',
    ];

    return (
      <div className="space-y-8">
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-blue-700">
              Trình tạo đề thi thông minh · Chuẩn SGK Kết nối tri thức
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Bộ đề ôn tập theo chương & Phòng thi thử 2025
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Mỗi chương đều có sẵn 1 đề ôn tập đầy đủ 28 câu chuẩn cấu trúc 2025 (18 nhiều lựa chọn · 4 Đúng/Sai · 6 trả lời ngắn gồm 2 câu Vận dụng cao), chấm điểm tự động trên thang 10 và giải thích chi tiết từng bước.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs sm:min-w-64">
            <p className="text-slate-500">Thí sinh đang đăng nhập</p>
            <p className="mt-0.5 font-semibold text-slate-900">{courseSession.displayName}</p>
            <p className="text-blue-700 font-medium">
              {courseSession.className
                ? `Lớp ${courseSession.className} · ${courseSession.courseCohort}`
                : courseSession.courseCohort}
            </p>
          </div>
        </div>

        {/* 4 Dedicated Chapter Review Exams (18 MC + 4 TF + 6 SA with 2 VDC) */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900">
                4 Đề ôn tập chuẩn theo từng chương (28 câu · 50 phút · Thang 10,00đ)
              </h3>
              <p className="text-xs text-slate-600">
                Mỗi đề gồm 18 câu trắc nghiệm nhiều lựa chọn (4,5đ) · 4 câu Đúng/Sai (4,0đ) · 6 câu trả lời ngắn (1,5đ, có 2 câu Vận dụng cao).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {CHAPTER_REVIEW_TEST_LIST.map((item, idx) => (
              <div
                key={item.chapterId}
                className={`flex flex-col justify-between rounded-xl border border-slate-200 border-t-4 ${
                  chapterAccents[idx % chapterAccents.length]
                } bg-slate-50/60 p-5`}
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-semibold text-blue-700">{item.chapterOrder}</span>
                    <span className="font-mono tabular-nums">18 MC · 4 Đ/S · 6 TLN (2 VDC)</span>
                  </div>
                  <h4 className="mt-1.5 font-display text-base font-bold text-slate-900">
                    {item.chapterTitle}
                  </h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {item.test.coverage}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-200/80 pt-3.5">
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    28 câu · 50 phút
                  </span>
                  <button
                    type="button"
                    onClick={() => startTestSession(item.test)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Làm đề {item.chapterOrder}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Historical 2020-2024 Reference Exam Strip */}
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Nhóm tham khảo giai đoạn 2020–2024 · 100% Trắc nghiệm 4 lựa chọn
              </p>
              <p className="text-sm font-semibold text-slate-900">{PRESET_2020_2024_TEST.title}</p>
            </div>
            <button
              type="button"
              onClick={() => startTestSession(PRESET_2020_2024_TEST)}
              className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 transition-colors"
            >
              <Play className="h-3.5 w-3.5" />
              Làm đề tham khảo 2020–2024
            </button>
          </div>
        </section>

        {/* Chapter Exam Leaderboard (By Class & Across Course) */}
        <ChapterLeaderboard
          authToken={courseSession.token}
          defaultChapterId="chuong-1"
          defaultClassId={courseSession.classId}
          currentStudentName={courseSession.role === 'student' ? courseSession.displayName : undefined}
          currentClassId={courseSession.classId}
          refreshTrigger={leaderboardRefresh}
        />

        {/* Smart AI Test Generator */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900">
                Tự thiết kế đề thi mới bằng AI của cô Lan Anh
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                AI lập ma trận cân đối, biên soạn câu hỏi mới theo chuẩn Kết nối tri thức và kiểm tra cân bằng phương trình trước khi xuất đề.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setExamStyle('2025_competency');
                  setMcCount(18);
                  setTfCount(4);
                  setSaCount(6);
                }}
                className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 transition-colors"
              >
                Mẫu chuẩn 28 câu (18·4·6)
              </button>
              <button
                type="button"
                onClick={() => {
                  setExamStyle('2025_competency');
                  setMcCount(6);
                  setTfCount(2);
                  setSaCount(2);
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
              >
                Đề nhanh 10 câu
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Config */}
            <div className="space-y-5 lg:col-span-7">
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-2">
                  1. Chọn nhóm định dạng đề thi (Không trộn lẫn định dạng)
                </label>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setExamStyle('2025_competency')}
                    className={`rounded-lg border p-3.5 text-left transition-colors ${
                      examStyle === '2025_competency'
                        ? 'border-blue-600 bg-blue-50'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-xs font-semibold text-slate-900">
                      Cấu trúc 2025 trở đi (Ưu tiên)
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      3 phần: Nhiều lựa chọn + Đúng/Sai 4 ý + Trả lời ngắn gắn bối cảnh thí nghiệm.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setExamStyle('2020_2024_legacy')}
                    className={`rounded-lg border p-3.5 text-left transition-colors ${
                      examStyle === '2020_2024_legacy'
                        ? 'border-blue-600 bg-blue-50'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-xs font-semibold text-slate-900">
                      Tham khảo 2020–2024 (Lịch sử)
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      100% Trắc nghiệm 4 lựa chọn A, B, C, D rèn tốc độ và phản xạ tính nhanh.
                    </p>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-2">
                  2. Chọn mục tiêu & loại đề kiểm tra
                </label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {TEST_TYPE_LABELS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTestType(item.id)}
                      className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                        testType === item.id
                          ? 'border-blue-600 bg-blue-50'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <p className="text-xs font-semibold text-slate-900">{item.label}</p>
                      <p className="text-[11px] text-slate-500">{item.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-2">
                  3. Chọn phạm vi chương kiến thức
                </label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {CURRICULUM_CHAPTERS.map((ch) => {
                    const label = `${ch.order}: ${ch.title}`;
                    const checked = selectedChapters.includes(label);
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => toggleChapter(label)}
                        className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                          checked
                            ? 'border-blue-600 bg-blue-50 text-blue-950'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span className="truncate">{label}</span>
                        <span className="ml-2 font-mono text-xs">{checked ? '✓' : '+'}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Config & Blueprint Preview */}
            <div className="flex flex-col justify-between gap-5 rounded-xl border border-slate-200 bg-slate-50 p-5 lg:col-span-5">
              <div className="space-y-4">
                <h4 className="text-sm font-semibold text-slate-900">
                  4. Số lượng câu hỏi & Trọng tâm bổ sung
                </h4>

                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-700">
                      <span>Phần I – Nhiều lựa chọn</span>
                      <span className="font-mono font-semibold tabular-nums">{mcCount} câu</span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={18}
                      value={mcCount}
                      onChange={(e) => setMcCount(Number(e.target.value))}
                      className="mt-1.5 w-full accent-blue-600"
                    />
                  </div>

                  {examStyle === '2025_competency' && (
                    <>
                      <div>
                        <div className="flex items-center justify-between text-xs text-slate-700">
                          <span>Phần II – Đúng / Sai (4 ý)</span>
                          <span className="font-mono font-semibold tabular-nums">{tfCount} câu</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={4}
                          value={tfCount}
                          onChange={(e) => setTfCount(Number(e.target.value))}
                          className="mt-1.5 w-full accent-blue-600"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs text-slate-700">
                          <span>Phần III – Trả lời ngắn (gồm Vận dụng cao)</span>
                          <span className="font-mono font-semibold tabular-nums">{saCount} câu</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={6}
                          value={saCount}
                          onChange={(e) => setSaCount(Number(e.target.value))}
                          className="mt-1.5 w-full accent-blue-600"
                        />
                      </div>
                    </>
                  )}
                </div>

                <div>
                  <label htmlFor="custom-focus" className="block text-xs font-medium text-slate-700">
                    Chủ đề ưu tiên hoặc yêu cầu riêng (tùy chọn)
                  </label>
                  <input
                    id="custom-focus"
                    type="text"
                    value={customFocus}
                    onChange={(e) => setCustomFocus(e.target.value)}
                    placeholder="Ví dụ: Thủy phân ester trong kiềm, tráng bạc..."
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => setShowTeacherRef((v) => !v)}
                    className="text-xs font-medium text-blue-700 hover:underline"
                  >
                    {showTeacherRef
                      ? '− Ẩn khung nhập tài liệu / ma trận của giáo viên'
                      : '+ Đính kèm tài liệu hoặc ma trận của giáo viên (nếu có)'}
                  </button>
                  {showTeacherRef && (
                    <textarea
                      rows={3}
                      value={teacherReference}
                      onChange={(e) => setTeacherReference(e.target.value)}
                      placeholder="Dán nội dung tài liệu, yêu cầu ma trận hoặc ngân hàng câu hỏi tham khảo của thầy/cô..."
                      className="mt-2 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                    />
                  )}
                </div>

                <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-600 space-y-1">
                  <p className="font-semibold text-slate-900">Thông số đề dự kiến:</p>
                  <p>
                    Tổng số câu:{' '}
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {mcCount + (examStyle === '2025_competency' ? tfCount + saCount : 0)} câu
                    </span>{' '}
                    · Thời gian gợi ý:{' '}
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {Math.max(15, Math.round((mcCount + (examStyle === '2025_competency' ? tfCount + saCount : 0)) * 1.8))} phút
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Lưu ý: Đề do AI biên soạn mới bám sát SGK Kết nối tri thức, không phải đề thi chính thức của Bộ GD&ĐT.
                  </p>
                </div>
              </div>

              {generateError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                  {generateError}
                </div>
              )}

              <button
                type="button"
                onClick={() => handleGenerateAiTest()}
                disabled={isGeneratingTest}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
              >
                {isGeneratingTest ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Cô Lan Anh đang biên soạn và kiểm định đề...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Tạo đề thi AI & Bắt đầu làm bài
                  </>
                )}
              </button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  if (mode === 'taking' && activeTest) {
    const currentQ = activeTest.questions[currentQIdx];
    const labels = ['A', 'B', 'C', 'D'];

    const partGroups: Array<{ part: 'I' | 'II' | 'III'; label: string }> = [
      { part: 'I', label: 'Phần I · Nhiều lựa chọn' },
      { part: 'II', label: 'Phần II · Đúng / Sai' },
      { part: 'III', label: 'Phần III · Trả lời ngắn' },
    ];

    return (
      <div className="space-y-6">
        {/* Top Test Header Bar */}
        <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-semibold text-blue-700">
              {activeTest.examStyleLabel} · {activeTest.coverage}
            </p>
            <h2 className="mt-1 font-display text-lg font-bold text-slate-900">{activeTest.title}</h2>
            <p className="mt-1 text-xs text-slate-500">{activeTest.scoringRules}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-950">
              <Clock className="h-4 w-4 text-blue-600" />
              <span className="font-mono tabular-nums">{formatTimer(secondsLeft)}</span>
            </div>
            <div className="text-xs text-slate-600 tabular-nums">
              Đã làm: <strong>{answeredCount}</strong>/{activeTest.questions.length} câu
            </div>
            <button
              type="button"
              onClick={handleSubmitExam}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
            >
              Nộp bài & Chấm điểm
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Question Navigator Sidebar Grouped by Parts */}
          <aside className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Bảng câu hỏi</h3>
              <button
                type="button"
                onClick={() => setMode('setup')}
                className="text-xs text-slate-500 hover:text-slate-900"
              >
                Thoát đề
              </button>
            </div>

            <div className="space-y-4">
              {partGroups.map((pg) => {
                const items = activeTest.questions
                  .map((q, idx) => ({ q, idx }))
                  .filter(({ q }) => q.part === pg.part);
                if (items.length === 0) return null;

                return (
                  <div key={pg.part} className="space-y-2">
                    <p className="text-xs font-medium text-slate-500">{pg.label}</p>
                    <div className="grid grid-cols-6 gap-1.5">
                      {items.map(({ q, idx }) => {
                        const isCurrent = idx === currentQIdx;
                        const val = answers[q.id];
                        const isAnswered =
                          q.type === 'multiple_choice'
                            ? typeof val === 'number'
                            : q.type === 'short_answer'
                            ? typeof val === 'string' && val.trim().length > 0
                            : Boolean(val && typeof val === 'object' && Object.values(val).some((v) => v !== null));
                        const isFlagged = Boolean(flaggedIds[q.id]);

                        return (
                          <button
                            key={q.id}
                            type="button"
                            onClick={() => setCurrentQIdx(idx)}
                            className={`relative rounded-lg border py-1.5 font-mono text-xs font-semibold tabular-nums transition-colors ${
                              isCurrent
                                ? 'border-blue-600 bg-blue-600 text-white'
                                : isAnswered
                                ? 'border-teal-300 bg-teal-50 text-teal-900'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {idx + 1}
                            {isFlagged && (
                              <span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-amber-500" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-slate-100 pt-3 text-xs text-slate-500 space-y-1">
              <p>• Chế độ thi thử: Đáp án và lời giải chỉ hiển thị sau khi em nộp bài.</p>
              <p>• Nếu bí hướng làm, em có thể bấm "Xin gợi ý cô Lan Anh" ở từng câu.</p>
            </div>
          </aside>

          {/* Active Question Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="text-xs text-slate-500">
                <span className="font-semibold text-slate-900">
                  Câu {currentQIdx + 1} (Phần {currentQ.part})
                </span>{' '}
                · {currentQ.chapter} ·{' '}
                <span
                  className={
                    currentQ.difficulty === 'Vận dụng cao'
                      ? 'font-semibold text-amber-700'
                      : 'text-slate-600'
                  }
                >
                  {currentQ.difficulty}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setFlaggedIds((prev) => ({ ...prev, [currentQ.id]: !prev[currentQ.id] }))
                }
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  flaggedIds[currentQ.id]
                    ? 'border-amber-400 bg-amber-50 text-amber-800'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Flag className="h-3.5 w-3.5" />
                {flaggedIds[currentQ.id] ? 'Đã đánh dấu xem lại' : 'Đánh dấu'}
              </button>
            </div>

            {currentQ.contextNote && (
              <p className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-600">
                <ChemText text={currentQ.contextNote} />
              </p>
            )}

            <div className="text-base font-medium leading-relaxed text-slate-900">
              <ChemMarkdown content={currentQ.prompt} className="text-slate-900" />
            </div>

            {currentQ.type === 'multiple_choice' && currentQ.options && (
              <div className="space-y-2.5">
                {currentQ.options.map((opt, oIdx) => {
                  const isSelected = answers[currentQ.id] === oIdx;
                  return (
                    <button
                      key={oIdx}
                      type="button"
                      onClick={() =>
                        setAnswers((prev) => ({ ...prev, [currentQ.id]: oIdx }))
                      }
                      className={`flex w-full items-start gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50 text-blue-950 font-medium'
                          : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <span className="font-mono font-semibold text-blue-700">{labels[oIdx]}.</span>
                      <span className="flex-1">
                        <ChemText text={opt} />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {currentQ.type === 'true_false' && currentQ.statements && (
              <div className="space-y-3">
                <p className="text-xs text-slate-500">
                  Hãy chọn <strong>Đúng</strong> hoặc <strong>Sai</strong> cho từng phát biểu (a, b, c, d):
                </p>
                {currentQ.statements.map((st) => {
                  const tfObj =
                    (answers[currentQ.id] as Record<'a' | 'b' | 'c' | 'd', boolean | null>) ?? {
                      a: null,
                      b: null,
                      c: null,
                      d: null,
                    };
                  const currentVal = tfObj[st.label];
                  return (
                    <div
                      key={st.label}
                      className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <p className="text-sm text-slate-800">
                        <span className="font-semibold text-slate-900">{st.label}) </span>
                        <ChemText text={st.text} />
                      </p>
                      <div className="flex shrink-0 items-center gap-2">
                        {[
                          { val: true, label: 'Đúng' },
                          { val: false, label: 'Sai' },
                        ].map((opt) => (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() =>
                              setAnswers((prev) => ({
                                ...prev,
                                [currentQ.id]: {
                                  ...tfObj,
                                  [st.label]: opt.val,
                                },
                              }))
                            }
                            className={`rounded-md border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                              currentVal === opt.val
                                ? 'border-blue-600 bg-blue-600 text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {currentQ.type === 'short_answer' && (
              <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-4">
                <label htmlFor={`sa-${currentQ.id}`} className="block text-xs font-semibold text-slate-800">
                  Nhập đáp án số của em{' '}
                  {currentQ.shortAnswer?.unit ? `(đơn vị: ${currentQ.shortAnswer.unit})` : ''}
                </label>
                <div className="flex items-center gap-3">
                  <input
                    id={`sa-${currentQ.id}`}
                    type="text"
                    value={typeof answers[currentQ.id] === 'string' ? (answers[currentQ.id] as string) : ''}
                    onChange={(e) =>
                      setAnswers((prev) => ({ ...prev, [currentQ.id]: e.target.value }))
                    }
                    placeholder="Ví dụ: 16,4 hoặc 16.4"
                    className="w-56 rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                  {currentQ.shortAnswer?.unit && (
                    <span className="text-xs font-medium text-slate-600">{currentQ.shortAnswer.unit}</span>
                  )}
                </div>
                {currentQ.shortAnswer?.roundingNote && (
                  <p className="text-xs text-slate-500">{currentQ.shortAnswer.roundingNote}</p>
                )}
              </div>
            )}

            {/* Hint Box */}
            <div className="border-t border-slate-100 pt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => handleRequestHint(currentQ)}
                  disabled={loadingHintId === currentQ.id}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  {loadingHintId === currentQ.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                  ) : (
                    <HelpCircle className="h-3.5 w-3.5 text-blue-600" />
                  )}
                  Xin gợi ý cô Lan Anh (không lộ đáp án)
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentQIdx === 0}
                    onClick={() => setCurrentQIdx((i) => Math.max(0, i - 1))}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    Câu trước
                  </button>
                  {currentQIdx < activeTest.questions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setCurrentQIdx((i) => Math.min(activeTest.questions.length - 1, i + 1))
                      }
                      className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                    >
                      Câu tiếp theo
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSubmitExam}
                      className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      Hoàn thành & Nộp bài
                    </button>
                  )}
                </div>
              </div>

              {hintsByQ[currentQ.id] && (
                <div className="rounded-lg border border-blue-200 bg-blue-50 p-3.5 text-xs leading-relaxed text-blue-950">
                  <p className="font-semibold mb-1">Gợi ý từ cô Lan Anh:</p>
                  <ChemMarkdown content={hintsByQ[currentQ.id]} className="text-blue-950" />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // REVIEW MODE
  if (mode === 'review' && activeTest && gradingSummary) {
    const matchedChapterExam = CHAPTER_REVIEW_TEST_LIST.find(
      (item) => item.test.id === activeTest.id
    );

    return (
      <div className="space-y-8">
        <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-semibold text-blue-700">Kết quả chấm bài tự động</p>
            <h2 className="mt-1 font-display text-xl font-bold text-slate-900 sm:text-2xl">
              {activeTest.title}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Thí sinh: <strong className="text-slate-700">{courseSession.displayName}</strong>
              {courseSession.className ? ` · Lớp ${courseSession.className}` : ''} · Thời gian hoàn thành:{' '}
              <span className="font-mono">{formatTimer(gradingSummary.timeSpentSeconds)}</span> ·{' '}
              {activeTest.examStyleLabel}
            </p>
            {scoreSyncNote && (
              <p className="mt-1.5 text-xs font-medium text-teal-700">{scoreSyncNote}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="rounded-xl border border-blue-200 bg-blue-50 px-5 py-3 text-center">
              <p className="text-xs font-medium text-blue-800">Điểm quy đổi thang 10</p>
              <p className="mt-0.5 font-mono text-3xl font-bold text-blue-700 tabular-nums">
                {gradingSummary.scale10Score.toFixed(2)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMode('setup')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Chọn / Tạo đề khác
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Điểm gốc theo cấu trúc</p>
            <p className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
              {gradingSummary.totalScore} / {gradingSummary.maxScore}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Đúng hoàn toàn</p>
            <p className="mt-1 font-mono text-xl font-bold text-teal-700 tabular-nums">
              {gradingSummary.correctCount} câu
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Đúng một phần (Đ/S)</p>
            <p className="mt-1 font-mono text-xl font-bold text-amber-700 tabular-nums">
              {gradingSummary.partialCount} câu
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Sai / Bỏ trống</p>
            <p className="mt-1 font-mono text-xl font-bold text-rose-700 tabular-nums">
              {gradingSummary.incorrectCount + gradingSummary.unansweredCount} câu
            </p>
          </div>
        </div>

        {matchedChapterExam && (
          <ChapterLeaderboard
            authToken={courseSession.token}
            defaultChapterId={matchedChapterExam.chapterId}
            defaultClassId={courseSession.classId}
            currentStudentName={courseSession.role === 'student' ? courseSession.displayName : undefined}
            currentClassId={courseSession.classId}
            refreshTrigger={leaderboardRefresh}
          />
        )}

        {/* AI Coaching Feedback */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex flex-col gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Nhận xét & Lộ trình ôn tập từ cô Lan Anh
              </h3>
              <p className="text-xs text-slate-500">
                Đánh giá chi tiết theo 6 tiêu chí sư phạm dựa trên kết quả làm bài thực tế của em.
              </p>
            </div>
            {isLoadingCoaching && (
              <span className="inline-flex items-center gap-1.5 text-xs text-blue-700">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Đang phân tích bài làm...
              </span>
            )}
          </div>

          {coaching ? (
            <div className="space-y-4 text-sm text-slate-700">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-semibold text-slate-900">A. Kết quả bài làm</p>
                  <p className="mt-1.5 text-xs leading-relaxed">{coaching.sectionA_ketQua}</p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-semibold text-slate-900">B. Điểm số</p>
                  <p className="mt-1.5 text-xs leading-relaxed">{coaching.sectionB_diemSo}</p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-semibold text-slate-900">C. Số câu đúng và sai</p>
                  <p className="mt-1.5 text-xs leading-relaxed">{coaching.sectionC_soCau}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-lg border border-teal-200 bg-teal-50/50 p-4">
                  <p className="text-xs font-semibold text-teal-900">
                    D. Các kiến thức đã nắm vững
                  </p>
                  <ul className="mt-2 space-y-1 text-xs leading-relaxed text-slate-700">
                    {coaching.sectionD_daNamVung.map((item, i) => (
                      <li key={i}>• {item}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-4">
                  <p className="text-xs font-semibold text-amber-900">
                    E. Các kiến thức cần cải thiện
                  </p>
                  <ul className="mt-2 space-y-1 text-xs leading-relaxed text-slate-700">
                    {coaching.sectionE_canCaiThien.map((item, i) => (
                      <li key={i}>• {item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex flex-col gap-4 rounded-lg border border-blue-200 bg-blue-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-semibold text-blue-900">F. Gợi ý ôn tập tiếp theo</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700">
                    {coaching.sectionF_goiYOnTap}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleGenerateAiTest({
                      chapters: [coaching.recommendedDrill.chapter],
                      customFocus: coaching.recommendedDrill.topicFocus,
                      mc: Math.max(3, Math.min(5, coaching.recommendedDrill.questionCount)),
                      tf: 1,
                      sa: 1,
                    })
                  }
                  disabled={isGeneratingTest}
                  className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
                >
                  <Target className="h-3.5 w-3.5" />
                  Luyện ngay: {coaching.recommendedDrill.topicFocus}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs text-slate-700">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="font-semibold text-slate-900">Phân tích theo chủ đề</p>
                <div className="mt-2.5 space-y-2">
                  {gradingSummary.topicBreakdowns.map((tb) => {
                    const pct = tb.maxPoints > 0 ? Math.round((tb.earnedPoints / tb.maxPoints) * 100) : 0;
                    return (
                      <div key={`${tb.chapter}-${tb.topic}`}>
                        <div className="flex justify-between">
                          <span>{tb.topic}</span>
                          <span className="font-mono tabular-nums">{pct}%</span>
                        </div>
                        <div className="mt-1 h-1.5 w-full rounded-full bg-slate-200">
                          <div
                            style={{ width: `${pct}%` }}
                            className={`h-1.5 rounded-full ${
                              pct >= 70 ? 'bg-teal-600' : pct >= 40 ? 'bg-amber-500' : 'bg-rose-600'
                            }`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="font-semibold text-slate-900">Phân tích theo mức độ nhận thức</p>
                <div className="mt-2.5 space-y-2">
                  {gradingSummary.difficultyBreakdowns.map((db) => (
                    <div key={db.difficulty} className="flex items-center justify-between">
                      <span>{db.difficulty}</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {db.correct}/{db.total} câu đạt tối đa
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Detailed Question-by-Question Review */}
        <section className="space-y-4">
          <h3 className="font-display text-lg font-bold text-slate-900">
            Đáp án & Lời giải chi tiết từng bước
          </h3>

          {activeTest.questions.map((q, idx) => {
            const res = gradingSummary.questionResults[idx];
            const statusLabel =
              res.status === 'correct'
                ? 'Đúng hoàn toàn'
                : res.status === 'partial'
                ? 'Đúng một phần'
                : res.status === 'unanswered'
                ? 'Chưa trả lời'
                : 'Chưa chính xác';

            const statusColor =
              res.status === 'correct'
                ? 'text-teal-700'
                : res.status === 'partial'
                ? 'text-amber-700'
                : 'text-rose-700';

            return (
              <article key={q.id} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <span className="text-xs text-slate-500">
                    <strong className="text-slate-900">Câu {idx + 1} (Phần {q.part})</strong> · {q.chapter} ·{' '}
                    {q.topic} ·{' '}
                    <span className={q.difficulty === 'Vận dụng cao' ? 'font-semibold text-amber-700' : ''}>
                      {q.difficulty}
                    </span>
                  </span>
                  <div className={`flex items-center gap-1.5 text-xs font-semibold ${statusColor}`}>
                    {res.status === 'correct' ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : res.status === 'partial' ? (
                      <AlertCircle className="h-4 w-4" />
                    ) : (
                      <XCircle className="h-4 w-4" />
                    )}
                    <span>
                      {statusLabel} ({res.earnedPoints}/{res.maxPoints}đ)
                    </span>
                  </div>
                </div>

                <div className="text-sm font-medium leading-relaxed text-slate-900">
                  <ChemMarkdown content={q.prompt} className="text-slate-900" />
                </div>

                <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs sm:grid-cols-2">
                  <div>
                    <span className="text-slate-500">Bài làm của em: </span>
                    <span className="font-semibold text-slate-900">
                      <ChemText text={res.studentDisplay} />
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Đáp án chuẩn: </span>
                    <span className="font-semibold text-teal-700">
                      <ChemText text={res.correctDisplay} />
                    </span>
                  </div>
                </div>

                {res.ambiguityNote && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    <strong>Lưu ý chấm bài:</strong> {res.ambiguityNote}
                  </div>
                )}

                {q.type === 'true_false' && q.statements && (
                  <div className="space-y-2">
                    {q.statements.map((st) => {
                      const stRes = res.statementResults?.[st.label];
                      return (
                        <div
                          key={st.label}
                          className="rounded-lg border border-slate-200 p-3 text-xs space-y-1"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-medium text-slate-900">
                              {st.label}) <ChemText text={st.text} />
                            </span>
                            <span
                              className={`font-semibold ${
                                stRes?.isRight ? 'text-teal-700' : 'text-rose-700'
                              }`}
                            >
                              {stRes?.isRight ? '✓ Đạt' : '✕ Sai'} (Đáp án: {st.isTrue ? 'Đúng' : 'Sai'})
                            </span>
                          </div>
                          <p className="text-slate-600">
                            <ChemText text={st.explanation} />
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-xs leading-relaxed text-slate-700 space-y-2">
                  <p className="font-semibold text-slate-900">
                    Kiến thức Hóa học liên quan: <ChemText text={q.explanation.relatedKnowledge} />
                  </p>
                  <div className="space-y-1">
                    <p className="font-semibold text-slate-800">Các bước giải chi tiết:</p>
                    {q.explanation.steps.map((step, sIdx) => (
                      <p key={sIdx}>
                        {sIdx + 1}. <ChemText text={step} />
                      </p>
                    ))}
                  </div>
                  {q.explanation.equations.length > 0 && (
                    <div className="rounded border border-slate-200 bg-white p-2.5 font-mono text-blue-900">
                      {q.explanation.equations.map((eq, eIdx) => (
                        <div key={eIdx}>
                          <ChemText text={eq} />
                        </div>
                      ))}
                    </div>
                  )}
                  {q.explanation.whyOthersWrong && (
                    <p>
                      <strong>Giải thích phương án nhiễu:</strong>{' '}
                      <ChemText text={q.explanation.whyOthersWrong} />
                    </p>
                  )}
                  <p className="text-amber-900">
                    <strong>Mẹo thi cử:</strong> <ChemText text={q.explanation.examTip} />
                  </p>
                </div>
              </article>
            );
          })}
        </section>
      </div>
    );
  }

  return null;
}
