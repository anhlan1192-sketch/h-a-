export type ExamStyle = '2025_competency' | '2020_2024_legacy';

export type TestType =
  | 'chapter'
  | 'topic'
  | 'semester'
  | 'graduation'
  | 'basic'
  | 'advanced';

export type DifficultyLevel =
  | 'Nhận biết'
  | 'Thông hiểu'
  | 'Vận dụng'
  | 'Vận dụng cao';

export type QuestionType = 'multiple_choice' | 'true_false' | 'short_answer';

export interface TrueFalseStatement {
  label: 'a' | 'b' | 'c' | 'd';
  text: string;
  isTrue: boolean;
  explanation: string;
}

export interface ShortAnswerSpec {
  numericValue?: number;
  acceptedAnswers: string[];
  unit?: string;
  tolerance?: number;
  roundingNote?: string;
}

export interface QuestionExplanation {
  relatedKnowledge: string;
  steps: string[];
  equations: string[];
  whyOthersWrong?: string;
  examTip: string;
}

export interface ExamQuestion {
  id: string;
  part: 'I' | 'II' | 'III';
  type: QuestionType;
  chapter: string;
  topic: string;
  difficulty: DifficultyLevel;
  prompt: string;
  contextNote?: string;
  options?: string[];
  correctOptionIndex?: number;
  statements?: TrueFalseStatement[];
  shortAnswer?: ShortAnswerSpec;
  explanation: QuestionExplanation;
}

export interface GeneratedTest {
  id: string;
  title: string;
  coverage: string;
  examStyle: ExamStyle;
  examStyleLabel: string;
  testType: TestType;
  difficultySummary: string;
  durationMinutes: number;
  scoringRules: string;
  disclaimer: string;
  questions: ExamQuestion[];
  createdAt: string;
}

export interface StudentAnswers {
  // For multiple_choice: number (0..3)
  // For true_false: Record<'a'|'b'|'c'|'d', boolean | null>
  // For short_answer: string
  [questionId: string]: number | Record<'a' | 'b' | 'c' | 'd', boolean | null> | string;
}

export interface QuestionGradeResult {
  questionId: string;
  type: QuestionType;
  chapter: string;
  topic: string;
  difficulty: DifficultyLevel;
  earnedPoints: number;
  maxPoints: number;
  status: 'correct' | 'partial' | 'incorrect' | 'unanswered';
  studentDisplay: string;
  correctDisplay: string;
  ambiguityNote?: string;
  statementResults?: Record<'a' | 'b' | 'c' | 'd', {
    student: boolean | null;
    correct: boolean;
    isRight: boolean;
  }>;
}

export interface TopicBreakdown {
  topic: string;
  chapter: string;
  correctCount: number;
  totalCount: number;
  earnedPoints: number;
  maxPoints: number;
}

export interface GradingSummary {
  totalScore: number;
  maxScore: number;
  scale10Score: number;
  correctCount: number;
  partialCount: number;
  incorrectCount: number;
  unansweredCount: number;
  totalQuestions: number;
  timeSpentSeconds: number;
  questionResults: QuestionGradeResult[];
  topicBreakdowns: TopicBreakdown[];
  difficultyBreakdowns: Array<{
    difficulty: DifficultyLevel;
    correct: number;
    total: number;
  }>;
}

export interface CoachingFeedback {
  sectionA_ketQua: string;
  sectionB_diemSo: string;
  sectionC_soCau: string;
  sectionD_daNamVung: string[];
  sectionE_canCaiThien: string[];
  sectionF_goiYOnTap: string;
  recommendedDrill: {
    title: string;
    chapter: string;
    topicFocus: string;
    questionCount: number;
  };
}

export interface LearningHistoryRecord {
  id: string;
  studentName: string;
  testName: string;
  examStyleLabel: string;
  dateTime: string;
  questionCount: number;
  scale10Score: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  weakTopics: string[];
  strongTopics: string[];
  chapterStats: Array<{ chapter: string; accuracyPercent: number }>;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  imagePreviewUrl?: string;
  timestamp: string;
}

export interface LessonComparisonRow {
  criterion: string;
  colA: string;
  colB: string;
}

export interface CurriculumLesson {
  id: string;
  number: string;
  title: string;
  summary: string;
  definitionsAndProperties: string[];
  formulas: Array<{ name: string; formula: string; note: string }>;
  equations: Array<{ name: string; equation: string; condition: string }>;
  comparison?: {
    title: string;
    headers: [string, string, string];
    rows: LessonComparisonRow[];
  };
  reactionDiagram?: string[];
  commonMistakes: string[];
  practicalApplications: string[];
  sampleQuestions: ExamQuestion[];
}

export interface CurriculumChapter {
  id: string;
  order: string;
  title: string;
  shortTitle: string;
  overview: string;
  lessons: CurriculumLesson[];
}

export interface CourseClassPublic {
  id: string;
  name: string;
  courseCohort: string;
  description: string;
  isActive: boolean;
  studentCount: number;
  attemptCount: number;
  createdAt: string;
}

export interface CourseSession {
  token: string;
  role: 'student' | 'teacher';
  displayName: string;
  classId: string | null;
  className: string | null;
  courseCohort: string | null;
}

export interface StudentRosterEntry {
  id: string;
  name: string;
  classId: string;
  className: string;
  joinedAt: string;
  lastActiveAt: string;
  totalAttempts: number;
  averageBestScore: number | null;
  chapterBestScores: Record<string, number | null>;
}

export interface ChapterAttemptRecord {
  id: string;
  chapterId: string;
  chapterTitle: string;
  testTitle: string;
  studentName: string;
  classId: string;
  className: string;
  scale10Score: number;
  totalScore: number;
  maxScore: number;
  correctCount: number;
  totalQuestions: number;
  timeSpentSeconds: number;
  submittedAt: string;
}

export interface LeaderboardEntry {
  rank: number;
  studentName: string;
  classId: string;
  className: string;
  bestScore: number;
  bestTimeSeconds: number;
  attemptCount: number;
  completedChapters?: number;
  lastSubmittedAt: string;
}

