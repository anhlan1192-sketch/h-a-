import {
  DifficultyLevel,
  GeneratedTest,
  GradingSummary,
  QuestionGradeResult,
  StudentAnswers,
  TopicBreakdown,
} from '../types/chemistry';

function normalizeNumericString(raw: string): string {
  return raw.trim().replace(/\s+/g, '').replace(/,/g, '.');
}

function evaluateShortAnswer(
  rawInput: string,
  spec?: {
    numericValue?: number;
    acceptedAnswers: string[];
    unit?: string;
    tolerance?: number;
  }
): { isCorrect: boolean; ambiguityNote?: string } {
  if (!spec) return { isCorrect: false };
  const trimmed = rawInput.trim();
  if (!trimmed) return { isCorrect: false };

  const normalizedInput = normalizeNumericString(trimmed);

  // Check exact accepted answers (normalized comma/dot)
  const normalizedAccepted = spec.acceptedAnswers.map((a) => normalizeNumericString(a).toLowerCase());
  if (normalizedAccepted.includes(normalizedInput.toLowerCase())) {
    return { isCorrect: true };
  }

  // Check if input contains unit attached (e.g. "4.6gam" or "4,6g") -> flag ambiguity instead of arbitrary full mark if non-standard text, or handle numeric equivalence
  const hasLetters = /[a-zA-ZÀ-ỹ]/.test(trimmed);
  if (hasLetters && spec.numericValue !== undefined) {
    return {
      isCorrect: false,
      ambiguityNote: `Câu trả lời "${trimmed}" có kèm chữ hoặc đơn vị không đúng quy chuẩn nhập số. Cần điền giá trị số chính xác (ví dụ: ${spec.acceptedAnswers[0] ?? spec.numericValue}).`,
    };
  }

  // Check mathematical numeric equivalence (e.g., 4.60 == 4.6)
  if (spec.numericValue !== undefined && /^-?\d+(\.\d+)?$/.test(normalizedInput)) {
    const parsed = Number(normalizedInput);
    const tol = spec.tolerance ?? 0.005;
    if (!Number.isNaN(parsed) && Math.abs(parsed - spec.numericValue) <= tol) {
      return { isCorrect: true };
    }
  }

  return { isCorrect: false };
}

export function gradeTestSubmission(
  test: GeneratedTest,
  answers: StudentAnswers,
  timeSpentSeconds: number
): GradingSummary {
  const is2025 = test.examStyle === '2025_competency';
  const questionResults: QuestionGradeResult[] = [];

  let totalScore = 0;
  let maxScore = 0;
  let correctCount = 0;
  let partialCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;

  const topicMap = new Map<string, TopicBreakdown>();
  const diffOrder: DifficultyLevel[] = ['Nhận biết', 'Thông hiểu', 'Vận dụng', 'Vận dụng cao'];
  const diffMap = new Map<DifficultyLevel, { correct: number; total: number }>();
  diffOrder.forEach((d) => diffMap.set(d, { correct: 0, total: 0 }));

  for (const q of test.questions) {
    const rawAns = answers[q.id];
    const diffEntry = diffMap.get(q.difficulty) ?? { correct: 0, total: 0 };
    diffEntry.total += 1;

    const topicKey = `${q.chapter}::${q.topic}`;
    const topicEntry = topicMap.get(topicKey) ?? {
      topic: q.topic,
      chapter: q.chapter,
      correctCount: 0,
      totalCount: 0,
      earnedPoints: 0,
      maxPoints: 0,
    };
    topicEntry.totalCount += 1;

    if (q.type === 'multiple_choice') {
      const qMax = is2025 ? 0.25 : 1;
      maxScore += qMax;
      topicEntry.maxPoints += qMax;

      const selectedIdx = typeof rawAns === 'number' ? rawAns : -1;
      const correctIdx = q.correctOptionIndex ?? 0;
      const labels = ['A', 'B', 'C', 'D'];
      const correctDisplay = `${labels[correctIdx] ?? 'A'}. ${q.options?.[correctIdx] ?? ''}`;

      if (selectedIdx < 0 || selectedIdx > 3) {
        unansweredCount += 1;
        questionResults.push({
          questionId: q.id,
          type: q.type,
          chapter: q.chapter,
          topic: q.topic,
          difficulty: q.difficulty,
          earnedPoints: 0,
          maxPoints: qMax,
          status: 'unanswered',
          studentDisplay: 'Chưa trả lời',
          correctDisplay,
        });
      } else if (selectedIdx === correctIdx) {
        correctCount += 1;
        totalScore += qMax;
        topicEntry.correctCount += 1;
        topicEntry.earnedPoints += qMax;
        diffEntry.correct += 1;

        questionResults.push({
          questionId: q.id,
          type: q.type,
          chapter: q.chapter,
          topic: q.topic,
          difficulty: q.difficulty,
          earnedPoints: qMax,
          maxPoints: qMax,
          status: 'correct',
          studentDisplay: `${labels[selectedIdx]}. ${q.options?.[selectedIdx] ?? ''}`,
          correctDisplay,
        });
      } else {
        incorrectCount += 1;
        questionResults.push({
          questionId: q.id,
          type: q.type,
          chapter: q.chapter,
          topic: q.topic,
          difficulty: q.difficulty,
          earnedPoints: 0,
          maxPoints: qMax,
          status: 'incorrect',
          studentDisplay: `${labels[selectedIdx]}. ${q.options?.[selectedIdx] ?? ''}`,
          correctDisplay,
        });
      }
    } else if (q.type === 'true_false') {
      const qMax = 1.0;
      maxScore += qMax;
      topicEntry.maxPoints += qMax;

      const tfAns =
        rawAns && typeof rawAns === 'object'
          ? (rawAns as Record<'a' | 'b' | 'c' | 'd', boolean | null>)
          : { a: null, b: null, c: null, d: null };

      const statements = q.statements ?? [];
      let rightCount = 0;
      let answeredAny = false;
      const statementResults = {} as Record<
        'a' | 'b' | 'c' | 'd',
        { student: boolean | null; correct: boolean; isRight: boolean }
      >;

      for (const st of statements) {
        const stuVal = tfAns[st.label] ?? null;
        if (stuVal !== null) answeredAny = true;
        const isRight = stuVal === st.isTrue;
        if (isRight) rightCount += 1;
        statementResults[st.label] = {
          student: stuVal,
          correct: st.isTrue,
          isRight,
        };
      }

      // 2025 official progressive scoring: 1 -> 0.1, 2 -> 0.25, 3 -> 0.5, 4 -> 1.0
      const pointsTable = [0, 0.1, 0.25, 0.5, 1.0];
      const earned = answeredAny ? pointsTable[rightCount] ?? 0 : 0;
      totalScore += earned;
      topicEntry.earnedPoints += earned;

      const correctDisplay = statements
        .map((s) => `${s.label}) ${s.isTrue ? 'Đúng' : 'Sai'}`)
        .join(' · ');
      const studentDisplay = !answeredAny
        ? 'Chưa trả lời'
        : statements
            .map((s) => {
              const val = tfAns[s.label];
              return `${s.label}) ${val === true ? 'Đúng' : val === false ? 'Sai' : 'Trống'}`;
            })
            .join(' · ');

      if (!answeredAny) {
        unansweredCount += 1;
      } else if (rightCount === 4) {
        correctCount += 1;
        topicEntry.correctCount += 1;
        diffEntry.correct += 1;
      } else if (earned > 0) {
        partialCount += 1;
      } else {
        incorrectCount += 1;
      }

      questionResults.push({
        questionId: q.id,
        type: q.type,
        chapter: q.chapter,
        topic: q.topic,
        difficulty: q.difficulty,
        earnedPoints: earned,
        maxPoints: qMax,
        status: !answeredAny
          ? 'unanswered'
          : rightCount === 4
          ? 'correct'
          : earned > 0
          ? 'partial'
          : 'incorrect',
        studentDisplay,
        correctDisplay,
        statementResults,
      });
    } else if (q.type === 'short_answer') {
      const qMax = is2025 ? 0.25 : 1;
      maxScore += qMax;
      topicEntry.maxPoints += qMax;

      const strVal = typeof rawAns === 'string' ? rawAns : '';
      const unitSuffix = q.shortAnswer?.unit ? ` ${q.shortAnswer.unit}` : '';
      const correctDisplay = `${q.shortAnswer?.acceptedAnswers?.[0] ?? q.shortAnswer?.numericValue ?? ''}${unitSuffix}`;

      if (!strVal.trim()) {
        unansweredCount += 1;
        questionResults.push({
          questionId: q.id,
          type: q.type,
          chapter: q.chapter,
          topic: q.topic,
          difficulty: q.difficulty,
          earnedPoints: 0,
          maxPoints: qMax,
          status: 'unanswered',
          studentDisplay: 'Chưa trả lời',
          correctDisplay,
        });
      } else {
        const evalRes = evaluateShortAnswer(strVal, q.shortAnswer);
        if (evalRes.isCorrect) {
          correctCount += 1;
          totalScore += qMax;
          topicEntry.correctCount += 1;
          topicEntry.earnedPoints += qMax;
          diffEntry.correct += 1;

          questionResults.push({
            questionId: q.id,
            type: q.type,
            chapter: q.chapter,
            topic: q.topic,
            difficulty: q.difficulty,
            earnedPoints: qMax,
            maxPoints: qMax,
            status: 'correct',
            studentDisplay: strVal.trim(),
            correctDisplay,
          });
        } else {
          incorrectCount += 1;
          questionResults.push({
            questionId: q.id,
            type: q.type,
            chapter: q.chapter,
            topic: q.topic,
            difficulty: q.difficulty,
            earnedPoints: 0,
            maxPoints: qMax,
            status: 'incorrect',
            studentDisplay: strVal.trim(),
            correctDisplay,
            ambiguityNote: evalRes.ambiguityNote,
          });
        }
      }
    }

    topicMap.set(topicKey, topicEntry);
    diffMap.set(q.difficulty, diffEntry);
  }

  const roundedTotal = Math.round(totalScore * 100) / 100;
  const roundedMax = Math.round(maxScore * 100) / 100;
  const scale10Score =
    maxScore > 0 ? Math.round((totalScore / maxScore) * 10 * 100) / 100 : 0;

  return {
    totalScore: roundedTotal,
    maxScore: roundedMax,
    scale10Score,
    correctCount,
    partialCount,
    incorrectCount,
    unansweredCount,
    totalQuestions: test.questions.length,
    timeSpentSeconds,
    questionResults,
    topicBreakdowns: Array.from(topicMap.values()),
    difficultyBreakdowns: diffOrder
      .map((d) => ({
        difficulty: d,
        correct: diffMap.get(d)?.correct ?? 0,
        total: diffMap.get(d)?.total ?? 0,
      }))
      .filter((x) => x.total > 0),
  };
}
