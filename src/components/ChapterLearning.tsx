import { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  FlaskConical,
  Lightbulb,
  Loader2,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { CURRICULUM_CHAPTERS } from '../data/curriculum';
import { ExamQuestion } from '../types/chemistry';
import { ChemText } from './ChemText';
import { ReactionSimulator } from './ReactionSimulator';

interface ChapterLearningProps {
  authToken: string;
  onAuthExpired?: () => void;
  onAskTutorAboutLesson: (lessonContext: string) => void;
  onStartChapterReviewTest: (chapterId: string) => void;
}

export function ChapterLearning({
  authToken,
  onAuthExpired,
  onAskTutorAboutLesson,
  onStartChapterReviewTest,
}: ChapterLearningProps) {
  const [selectedChapterId, setSelectedChapterId] = useState<string>(CURRICULUM_CHAPTERS[0].id);
  const currentChapter =
    CURRICULUM_CHAPTERS.find((c) => c.id === selectedChapterId) ?? CURRICULUM_CHAPTERS[0];

  const [selectedLessonId, setSelectedLessonId] = useState<string>(currentChapter.lessons[0].id);
  const currentLesson =
    currentChapter.lessons.find((l) => l.id === selectedLessonId) ?? currentChapter.lessons[0];

  // Interactive practice state within lesson
  const [aiQuestions, setAiQuestions] = useState<Record<string, ExamQuestion[]>>({});
  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [practiceAnswers, setPracticeAnswers] = useState<Record<string, number>>({});
  const [saPracticeAnswers, setSaPracticeAnswers] = useState<Record<string, string>>({});
  const [tfPracticeAnswers, setTfPracticeAnswers] = useState<
    Record<string, Record<'a' | 'b' | 'c' | 'd', boolean | null>>
  >({});
  const [revealedQuestions, setRevealedQuestions] = useState<Record<string, boolean>>({});
  const [showLab, setShowLab] = useState<boolean>(false);

  const checkShortAnswerMatch = (q: ExamQuestion, rawInput: string): boolean => {
    if (!q.shortAnswer) return false;
    const trimmed = rawInput.trim().toLowerCase();
    if (!trimmed) return false;
    const normalized = trimmed.replace(',', '.');
    if (
      q.shortAnswer.acceptedAnswers.some(
        (ans) => ans.trim().toLowerCase().replace(',', '.') === normalized
      )
    ) {
      return true;
    }
    if (typeof q.shortAnswer.numericValue === 'number') {
      const parsed = Number(normalized);
      if (!Number.isNaN(parsed)) {
        const tol = q.shortAnswer.tolerance ?? 0.05;
        return Math.abs(parsed - q.shortAnswer.numericValue) <= tol;
      }
    }
    return false;
  };

  const handleSelectChapter = (chapterId: string) => {
    setSelectedChapterId(chapterId);
    const ch = CURRICULUM_CHAPTERS.find((c) => c.id === chapterId);
    if (ch && ch.lessons.length > 0) {
      setSelectedLessonId(ch.lessons[0].id);
    }
    setGenError(null);
  };

  const handleGenerateLessonPractice = async () => {
    setIsGenerating(true);
    setGenError(null);
    try {
      const res = await fetch('/api/chemistry/lesson-practice', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          chapterTitle: `${currentChapter.order}: ${currentChapter.title}`,
          lessonTitle: `${currentLesson.number}: ${currentLesson.title}`,
        }),
      });
      if (res.status === 401) {
        onAuthExpired?.();
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Không thể tạo câu hỏi luyện tập.');
      }
      setAiQuestions((prev) => ({
        ...prev,
        [currentLesson.id]: data.questions ?? [],
      }));
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Có lỗi xảy ra khi tạo câu hỏi.');
    } finally {
      setIsGenerating(false);
    }
  };

  const lessonQuestions = [
    ...currentLesson.sampleQuestions,
    ...(aiQuestions[currentLesson.id] ?? []),
  ];

  return (
    <div className="space-y-8">
      {/* Header + Chapter Tabs */}
      <div className="flex flex-col gap-5 border-b border-slate-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-blue-700">
            SGK Hóa học 12 · Kết nối tri thức với cuộc sống
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Học kiến thức trọng tâm theo từng chương
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Hệ thống hóa định nghĩa, công thức, phương trình phản ứng cân bằng, lỗi sai thường gặp trong đề thi và phòng thí nghiệm mô phỏng trực quan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowLab((v) => !v)}
            className={`inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border px-4 py-2.5 text-xs font-semibold transition-colors ${
              showLab
                ? 'border-teal-600 bg-teal-50 text-teal-900'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <FlaskConical className="h-4 w-4 text-teal-600" />
            {showLab ? 'Ẩn phòng thí nghiệm' : 'Phòng thí nghiệm mô phỏng'}
          </button>
          <button
            type="button"
            onClick={() => onStartChapterReviewTest(currentChapter.id)}
            className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
          >
            Làm đề ôn tập {currentChapter.order} (28 câu)
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Interactive Simulation Sandbox when toggled */}
      {showLab && <ReactionSimulator />}

      {/* Chapter Segmented Selector */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {CURRICULUM_CHAPTERS.map((ch) => {
          const isActive = ch.id === currentChapter.id;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => handleSelectChapter(ch.id)}
              className={`rounded-xl border p-4 text-left transition-colors ${
                isActive
                  ? 'border-sky-600 bg-sky-50/70'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className={isActive ? 'font-semibold text-sky-700' : 'font-medium'}>
                  {ch.order}
                </span>
                <span className="tabular-nums">{ch.lessons.length} bài</span>
              </div>
              <p className="mt-1.5 text-sm font-semibold text-slate-900">{ch.title}</p>
            </button>
          );
        })}
      </div>

      {/* Two-Column Lesson Workspace */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Lesson Navigation */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-semibold text-slate-900">
              {currentChapter.order}: {currentChapter.title}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{currentChapter.overview}</p>

            <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-4">
              {currentChapter.lessons.map((lesson) => {
                const active = lesson.id === currentLesson.id;
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => setSelectedLessonId(lesson.id)}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                      active
                        ? 'bg-sky-600 font-semibold text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="truncate">
                      {lesson.number}. {lesson.title}
                    </span>
                    <ChevronRight className={`h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
                  </button>
                );
              })}
            </div>

            <div className="mt-5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() =>
                  onAskTutorAboutLesson(`${currentChapter.order}: ${currentChapter.title} - ${currentLesson.number}: ${currentLesson.title}`)
                }
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <BookOpen className="h-3.5 w-3.5 text-sky-600" />
                Hỏi cô Lan Anh về bài học này
              </button>
            </div>
          </div>
        </aside>

        {/* Right Lesson Detail */}
        <div className="space-y-6 lg:col-span-8">
          {/* 1. Summary */}
          <article className="rounded-xl border border-slate-200 bg-white p-6 space-y-6">
            <div>
              <p className="text-xs font-medium text-sky-700">
                {currentChapter.order} · {currentLesson.number}
              </p>
              <h3 className="mt-1 text-xl font-bold text-slate-900">{currentLesson.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-700">
                <ChemText text={currentLesson.summary} />
              </p>
            </div>

            {/* 2. Definitions & Properties */}
            <div className="border-t border-slate-100 pt-5">
              <h4 className="text-sm font-semibold text-slate-900">
                1. Định nghĩa và tính chất trọng tâm
              </h4>
              <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-700">
                {currentLesson.definitionsAndProperties.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-600" />
                    <span>
                      <ChemText text={item} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* 3. Formulas */}
            <div className="border-t border-slate-100 pt-5">
              <h4 className="text-sm font-semibold text-slate-900">
                2. Công thức phân tử và công thức cấu tạo cần nhớ
              </h4>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {currentLesson.formulas.map((f, idx) => (
                  <div key={idx} className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                    <p className="text-xs font-semibold text-slate-900">{f.name}</p>
                    <p className="mt-1 font-mono text-sm font-semibold text-sky-800">
                      <ChemText text={f.formula} />
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      <ChemText text={f.note} />
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* 4. Equations */}
            <div className="border-t border-slate-100 pt-5">
              <h4 className="text-sm font-semibold text-slate-900">
                3. Phương trình hóa học thiết yếu
              </h4>
              <div className="mt-3 space-y-2.5">
                {currentLesson.equations.map((eq, idx) => (
                  <div key={idx} className="rounded-lg border border-slate-200 bg-white p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-medium text-slate-800">
                        <ChemText text={eq.name} />
                      </span>
                      <span>
                        Điều kiện: <ChemText text={eq.condition} />
                      </span>
                    </div>
                    <p className="mt-1.5 font-mono text-sm text-slate-900">
                      <ChemText text={eq.equation} />
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* 5. Comparison Table & Reaction Diagram */}
            {currentLesson.comparison && (
              <div className="border-t border-slate-100 pt-5">
                <h4 className="text-sm font-semibold text-slate-900">
                  4. {currentLesson.comparison.title}
                </h4>
                <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-slate-50 text-slate-700">
                      <tr>
                        {currentLesson.comparison.headers.map((h, idx) => (
                          <th key={idx} className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">
                            <ChemText text={h} />
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {currentLesson.comparison.rows.map((row, idx) => (
                        <tr key={idx}>
                          <td className="px-3.5 py-2.5 font-medium text-slate-900">
                            <ChemText text={row.criterion} />
                          </td>
                          <td className="px-3.5 py-2.5">
                            <ChemText text={row.colA} />
                          </td>
                          <td className="px-3.5 py-2.5">
                            <ChemText text={row.colB} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {currentLesson.reactionDiagram && currentLesson.reactionDiagram.length > 0 && (
              <div className="border-t border-slate-100 pt-5">
                <h4 className="text-sm font-semibold text-slate-900">Sơ đồ chuyển hóa tóm tắt</h4>
                <div className="mt-3 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs sm:text-sm text-slate-800">
                  {currentLesson.reactionDiagram.map((line, i) => (
                    <div key={i}>
                      <ChemText text={line} />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 6. Mistakes & Applications */}
            <div className="grid grid-cols-1 gap-5 border-t border-slate-100 pt-5 md:grid-cols-2">
              <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-4">
                <h4 className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  Lỗi sai thường gặp khi làm bài thi
                </h4>
                <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-700">
                  {currentLesson.commonMistakes.map((m, idx) => (
                    <li key={idx}>
                      • <ChemText text={m} />
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-4">
                <h4 className="flex items-center gap-2 text-xs font-semibold text-emerald-900">
                  <Lightbulb className="h-4 w-4 text-emerald-600" />
                  Ứng dụng thực tế
                </h4>
                <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-700">
                  {currentLesson.practicalApplications.map((a, idx) => (
                    <li key={idx}>
                      • <ChemText text={a} />
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </article>

          {/* 7. Quick Practice Section */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h4 className="text-base font-semibold text-slate-900">
                  Câu hỏi luyện tập nhanh: {currentLesson.title} ({lessonQuestions.length} câu)
                </h4>
                <p className="text-xs text-slate-500">
                  Chọn đáp án hoặc nhập số trả lời ngắn để tự kiểm tra kiến thức và xem lời giải chi tiết từng bước.
                </p>
              </div>
              <button
                type="button"
                onClick={handleGenerateLessonPractice}
                disabled={isGenerating}
                className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 transition-colors"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Đang biên soạn thêm...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    Tạo thêm 3 câu hỏi AI bài này
                  </>
                )}
              </button>
            </div>

            {genError && (
              <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
                {genError}
              </div>
            )}

            {lessonQuestions.length === 0 ? (
              <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-5 text-center text-sm text-slate-600">
                Bài học này chưa có câu hỏi mẫu sẵn. Em hãy bấm <strong>Tạo thêm 3 câu hỏi AI bài này</strong> ở trên để luyện tập ngay nhé.
              </div>
            ) : (
              <div className="mt-5 space-y-5">
                {lessonQuestions.map((q, qIdx) => {
                  const isRevealed = Boolean(revealedQuestions[q.id]);
                  const selectedIdx = practiceAnswers[q.id];
                  const saValue = saPracticeAnswers[q.id] ?? '';
                  const isSaCorrect =
                    q.type === 'short_answer' && isRevealed
                      ? checkShortAnswerMatch(q, saValue)
                      : false;
                  const labels = ['A', 'B', 'C', 'D'];

                  return (
                    <div key={q.id} className="rounded-lg border border-slate-200 p-4 space-y-3">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>
                          Câu {qIdx + 1} · {q.difficulty} · {q.topic}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-slate-900 leading-relaxed">
                        <ChemText text={q.prompt} />
                      </p>

                      {q.type === 'multiple_choice' && q.options && (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {q.options.map((opt, oIdx) => {
                            const isPicked = selectedIdx === oIdx;
                            const isRightOpt = q.correctOptionIndex === oIdx;
                            let btnClass =
                              'border-slate-200 bg-white text-slate-800 hover:bg-slate-50';
                            if (isRevealed) {
                              if (isRightOpt) {
                                btnClass = 'border-emerald-500 bg-emerald-50 text-emerald-900 font-medium';
                              } else if (isPicked && !isRightOpt) {
                                btnClass = 'border-rose-400 bg-rose-50 text-rose-900';
                              }
                            } else if (isPicked) {
                              btnClass = 'border-sky-600 bg-sky-50 text-sky-900 font-medium';
                            }

                            return (
                              <button
                                key={oIdx}
                                type="button"
                                onClick={() => {
                                  setPracticeAnswers((prev) => ({ ...prev, [q.id]: oIdx }));
                                  setRevealedQuestions((prev) => ({ ...prev, [q.id]: true }));
                                }}
                                className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs sm:text-sm transition-colors ${btnClass}`}
                              >
                                <span className="font-mono font-semibold">{labels[oIdx]}.</span>
                                <span className="flex-1">
                                  <ChemText text={opt} />
                                </span>
                                {isRevealed && isRightOpt && (
                                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                                )}
                                {isRevealed && isPicked && !isRightOpt && (
                                  <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {q.type === 'true_false' && q.statements && (
                        <div className="space-y-2">
                          {q.statements.map((st) => {
                            const currentVal = tfPracticeAnswers[q.id]?.[st.label] ?? null;
                            return (
                              <div
                                key={st.label}
                                className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3 sm:flex-row sm:items-center sm:justify-between"
                              >
                                <div className="text-xs sm:text-sm text-slate-800">
                                  <span className="font-semibold">{st.label}) </span>
                                  <ChemText text={st.text} />
                                  {isRevealed && (
                                    <p className="mt-1 text-xs text-slate-600">
                                      <strong>Đáp án {st.isTrue ? 'Đúng' : 'Sai'}:</strong>{' '}
                                      <ChemText text={st.explanation} />
                                    </p>
                                  )}
                                </div>
                                <div className="flex shrink-0 items-center gap-1.5">
                                  {[true, false].map((val) => {
                                    const active = currentVal === val;
                                    return (
                                      <button
                                        key={String(val)}
                                        type="button"
                                        onClick={() =>
                                          setTfPracticeAnswers((prev) => ({
                                            ...prev,
                                            [q.id]: {
                                              a: prev[q.id]?.a ?? null,
                                              b: prev[q.id]?.b ?? null,
                                              c: prev[q.id]?.c ?? null,
                                              d: prev[q.id]?.d ?? null,
                                              [st.label]: val,
                                            },
                                          }))
                                        }
                                        className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                                          active
                                            ? 'border-sky-600 bg-sky-600 text-white'
                                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                                        }`}
                                      >
                                        {val ? 'Đúng' : 'Sai'}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedQuestions((prev) => ({ ...prev, [q.id]: true }))
                            }
                            className="text-xs font-semibold text-sky-700 hover:underline"
                          >
                            {isRevealed ? 'Đang hiển thị giải thích' : 'Kiểm tra & xem giải thích'}
                          </button>
                        </div>
                      )}

                      {q.type === 'short_answer' && (
                        <div className="space-y-2.5">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <input
                              type="text"
                              value={saValue}
                              onChange={(e) =>
                                setSaPracticeAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                              }
                              placeholder="Nhập đáp án số..."
                              className="w-40 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs sm:text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                            />
                            {q.shortAnswer?.unit && (
                              <span className="text-xs text-slate-500">{q.shortAnswer.unit}</span>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setRevealedQuestions((prev) => ({ ...prev, [q.id]: true }))
                              }
                              className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
                            >
                              Kiểm tra đáp án
                            </button>
                            {isRevealed && (
                              <button
                                type="button"
                                onClick={() =>
                                  setRevealedQuestions((prev) => ({ ...prev, [q.id]: false }))
                                }
                                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                              >
                                Ẩn lời giải
                              </button>
                            )}
                          </div>
                          {isRevealed && q.shortAnswer && (
                            <div
                              className={`flex items-center gap-2 text-xs font-semibold ${
                                isSaCorrect ? 'text-emerald-700' : 'text-rose-700'
                              }`}
                            >
                              {isSaCorrect ? (
                                <>
                                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                                  <span>
                                    Chính xác! Đáp án: {q.shortAnswer.acceptedAnswers[0]}{' '}
                                    {q.shortAnswer.unit ?? ''}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <XCircle className="h-4 w-4 text-rose-600" />
                                  <span>
                                    Đáp án đúng là: {q.shortAnswer.acceptedAnswers[0]}{' '}
                                    {q.shortAnswer.unit ?? ''}
                                  </span>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {isRevealed && (
                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1.5 text-slate-700">
                          <p className="font-semibold text-slate-900">
                            Kiến thức liên quan: <ChemText text={q.explanation.relatedKnowledge} />
                          </p>
                          {q.explanation.steps.map((s, idx) => (
                            <p key={idx}>
                              • <ChemText text={s} />
                            </p>
                          ))}
                          {q.explanation.equations.length > 0 && (
                            <p className="font-mono text-sky-900">
                              PTHH: <ChemText text={q.explanation.equations.join(' | ')} />
                            </p>
                          )}
                          <p className="text-amber-800">
                            <strong>Mẹo làm bài:</strong> <ChemText text={q.explanation.examTip} />
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
