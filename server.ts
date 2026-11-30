import express from 'express';
import dotenv from 'dotenv';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import {
  authenticateStudent,
  authenticateTeacher,
  createCourseClass,
  deleteCourseClass,
  deleteStudentMember,
  getLeaderboardData,
  getPublicCourseInfo,
  getTeacherDashboardData,
  recordChapterExamAttempt,
  SessionPayload,
  setupInitialTeacherPasscode,
  updateCourseClass,
  verifySessionToken,
} from './server/courseStore.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '15mb' }));

interface AuthenticatedRequest extends express.Request {
  courseSession?: SessionPayload;
}

function extractBearerToken(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

function requireCourseAuth(
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction
) {
  const token = extractBearerToken(req);
  const session = verifySessionToken(token);
  if (!session) {
    return res.status(401).json({
      error: 'Phiên đăng nhập lớp học đã hết hạn hoặc chưa hợp lệ. Em vui lòng đăng nhập lại bằng tên và mật khẩu lớp.',
    });
  }
  req.courseSession = session;
  return next();
}

function requireTeacherAuth(
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction
) {
  const token = extractBearerToken(req);
  const session = verifySessionToken(token);
  if (!session || session.role !== 'teacher') {
    return res.status(403).json({
      error: 'Chỉ giáo viên mới có quyền thực hiện thao tác quản lí lớp học này.',
    });
  }
  req.courseSession = session;
  return next();
}

// --- Course Gate, Teacher Management & Leaderboard Routes ---

app.get('/api/course/public-info', (_req, res) => {
  return res.json(getPublicCourseInfo());
});

app.post('/api/course/teacher/setup', (req, res) => {
  const { password } = req.body ?? {};
  if (typeof password !== 'string') {
    return res.status(400).json({ error: 'Vui lòng nhập mật khẩu giáo viên hợp lệ.' });
  }
  const setupRes = setupInitialTeacherPasscode(password);
  if (!setupRes.ok) {
    return res.status(409).json({ error: setupRes.error });
  }
  const loginRes = authenticateTeacher(password);
  if (!loginRes.ok || !loginRes.token) {
    return res.status(500).json({ error: 'Không thể khởi tạo phiên giáo viên.' });
  }
  return res.json({
    token: loginRes.token,
    session: {
      role: 'teacher',
      displayName: 'Cô Lan Anh (Giáo viên)',
      classId: null,
      className: null,
      courseCohort: 'Toàn khóa Hóa học 12',
    },
  });
});

app.post('/api/course/teacher/login', (req, res) => {
  const { password } = req.body ?? {};
  if (typeof password !== 'string') {
    return res.status(400).json({ error: 'Vui lòng nhập mật khẩu giáo viên.' });
  }
  const result = authenticateTeacher(password);
  if (!result.ok || !result.token) {
    return res.status(401).json({ error: result.error || 'Đăng nhập thất bại.' });
  }
  return res.json({
    token: result.token,
    session: {
      role: 'teacher',
      displayName: 'Cô Lan Anh (Giáo viên)',
      classId: null,
      className: null,
      courseCohort: 'Toàn khóa Hóa học 12',
    },
  });
});

app.post('/api/course/student/login', (req, res) => {
  const { studentName, classId, password } = req.body ?? {};
  if (
    typeof studentName !== 'string' ||
    typeof classId !== 'string' ||
    typeof password !== 'string'
  ) {
    return res.status(400).json({ error: 'Vui lòng nhập đầy đủ họ tên, lớp và mật khẩu lớp.' });
  }
  const result = authenticateStudent({ studentName, classId, password });
  if (!result.ok || !result.token || !result.session) {
    return res.status(401).json({ error: result.error || 'Sai thông tin đăng nhập lớp.' });
  }
  return res.json({
    token: result.token,
    session: result.session,
  });
});

app.get('/api/course/session', requireCourseAuth, (req: AuthenticatedRequest, res) => {
  return res.json({ session: req.courseSession });
});

app.post('/api/course/chapter-results', requireCourseAuth, (req: AuthenticatedRequest, res) => {
  if (!req.courseSession) {
    return res.status(401).json({ error: 'Chưa xác thực phiên học.' });
  }
  const result = recordChapterExamAttempt(req.courseSession, req.body ?? {});
  if (!result.ok) {
    return res.status(400).json({ error: result.error });
  }
  return res.json(result);
});

app.get('/api/course/leaderboard', requireCourseAuth, (req: AuthenticatedRequest, res) => {
  const chapterId = typeof req.query.chapterId === 'string' ? req.query.chapterId : 'all';
  const requestedClassId =
    typeof req.query.classId === 'string' && req.query.classId
      ? req.query.classId
      : req.courseSession?.classId ?? '';
  return res.json(getLeaderboardData({ chapterId, classId: requestedClassId }));
});

app.get('/api/course/teacher/dashboard', requireTeacherAuth, (_req, res) => {
  return res.json(getTeacherDashboardData());
});

app.post('/api/course/teacher/classes', requireTeacherAuth, (req, res) => {
  const { name, courseCohort = 'Khóa 2025–2026', description = '', password } = req.body ?? {};
  if (typeof name !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Thiếu tên lớp hoặc mật khẩu lớp.' });
  }
  const result = createCourseClass({
    name,
    courseCohort: typeof courseCohort === 'string' ? courseCohort : 'Khóa 2025–2026',
    description: typeof description === 'string' ? description : '',
    password,
  });
  if (!result.ok) {
    return res.status(400).json({ error: result.error });
  }
  return res.status(201).json(result);
});

app.patch('/api/course/teacher/classes/:classId', requireTeacherAuth, (req, res) => {
  const { classId } = req.params;
  if (!classId || typeof classId !== 'string') {
    return res.status(400).json({ error: 'Mã lớp không hợp lệ.' });
  }
  const result = updateCourseClass(classId, req.body ?? {});
  if (!result.ok) {
    return res.status(400).json({ error: result.error });
  }
  return res.json(result);
});

app.delete('/api/course/teacher/classes/:classId', requireTeacherAuth, (req, res) => {
  const { classId } = req.params;
  const result = deleteCourseClass(classId);
  if (!result.ok) {
    return res.status(404).json({ error: result.error });
  }
  return res.json(result);
});

app.delete('/api/course/teacher/students/:studentId', requireTeacherAuth, (req, res) => {
  const { studentId } = req.params;
  const result = deleteStudentMember(studentId);
  if (!result.ok) {
    return res.status(404).json({ error: result.error });
  }
  return res.json(result);
});

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('MISSING_GEMINI_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const SYSTEM_IDENTITY = `Bạn là "HÓA HỌC 12 – CHINH PHỤC ĐIỂM CAO", trợ lý AI dạy học và luyện thi Tốt nghiệp THPT môn Hóa học lớp 12 do cô Lan Anh phát triển.
QUY TẮC BẮT BUỘC:
1. Toàn bộ nội dung trả lời cho học sinh PHẢI bằng tiếng Việt chuẩn mực, sử dụng danh pháp và thuật ngữ Hóa học theo chương trình GDPT 2018 – SGK "Kết nối tri thức với cuộc sống" (ester, lipid, carbohydrate, glucose, fructose, saccharose, maltose, tinh bột, cellulose, amine, amino acid, peptide, protein, polymer, acid, base...).
2. Phạm vi kiến thức trọng tâm gồm 4 chương:
   - Chương 1: Ester – Lipid (Ester – Lipid, Xà phòng và chất giặt rửa).
   - Chương 2: Carbohydrate (Glucose và fructose, Saccharose và maltose, Tinh bột và cellulose).
   - Chương 3: Hợp chất chứa nitrogen (Amine, Amino acid và peptide, Protein và enzyme).
   - Chương 4: Polymer (Đại cương về polymer, Chất dẻo và vật liệu composite, Tơ – Cao su – Keo dán tổng hợp).
3. Không bịa đặt nội dung không có trong SGK Kết nối tri thức. Không mạo nhận câu hỏi tự tạo là đề thi chính thức của Bộ GD&ĐT.
4. Luôn kiểm tra cân bằng phương trình hóa học, tính đúng đắn hóa học, đơn vị đo lường và sự nhất quán tuyệt đối của đáp án.
5. Xưng hô thân thiện là "cô" hoặc "cô Lan Anh" và gọi học sinh là "em", giọng văn sư phạm, kiên nhẫn, khích lệ nhưng chính xác khoa học.`;

function handleApiError(res: express.Response, err: unknown) {
  console.error('Gemini API error:', err);
  const message = err instanceof Error ? err.message : String(err);

  if (message === 'MISSING_GEMINI_API_KEY') {
    return res.status(500).json({
      error: 'Chưa tìm thấy khóa GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra mục Settings > Secrets.',
    });
  }
  if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
    return res.status(403).json({
      error: 'Khóa API Gemini không hợp lệ hoặc chưa đủ quyền. Vui lòng kiểm tra trong Settings > Secrets.',
    });
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    return res.status(429).json({
      error: 'Hệ thống đang tạm quá tải lượt gọi AI. Em vui lòng thử lại sau ít phút nhé.',
    });
  }
  return res.status(500).json({
    error: `Không thể xử lý yêu cầu AI lúc này: ${message}`,
  });
}

// 1. Generate Smart Examination / Practice Test
app.post('/api/chemistry/generate-test', requireCourseAuth, async (req, res) => {
  try {
    const ai = getGeminiClient();
    const {
      chapters = ['Chương 1: Ester – Lipid', 'Chương 2: Carbohydrate'],
      examStyle = '2025_competency',
      testType = 'chapter',
      difficultyProfile = 'balanced',
      questionCounts = { mc: 4, tf: 2, sa: 2 },
      customFocus = '',
      teacherReference = '',
    } = req.body ?? {};

    const is2025 = examStyle === '2025_competency';
    const mcCount = Math.max(0, Math.min(18, Number(questionCounts?.mc ?? 18)));
    const tfCount = is2025 ? Math.max(0, Math.min(4, Number(questionCounts?.tf ?? 4))) : 0;
    const saCount = is2025 ? Math.max(0, Math.min(6, Number(questionCounts?.sa ?? 6))) : 0;
    const totalRequested = mcCount + tfCount + saCount;

    if (totalRequested === 0) {
      return res.status(400).json({ error: 'Vui lòng chọn ít nhất 1 câu hỏi để tạo đề.' });
    }

    const styleInstruction = is2025
      ? `NHÓM ĐỀ: Theo định hướng năng lực & cấu trúc thi Tốt nghiệp THPT từ 2025 trở đi (3 phần riêng biệt):
- Phần I (${mcCount} câu, type = "multiple_choice", part = "I"): Trắc nghiệm nhiều phương án lựa chọn (4 lựa chọn A, B, C, D, chỉ có DUY NHẤT 1 phương án đúng).
- Phần II (${tfCount} câu, type = "true_false", part = "II"): Trắc nghiệm Đúng/Sai. Mỗi câu có 4 phát biểu độc lập a, b, c, d. Phải có giải thích riêng cho từng phát biểu trong mảng statements.
- Phần III (${saCount} câu, type = "short_answer", part = "III"): Trắc nghiệm trả lời ngắn (tính toán số học rõ ràng, ghi rõ đơn vị cần điền và quy tắc làm tròn trong đề bài; điền numericValue, acceptedAnswers, unit, roundingNote). Nếu số câu Phần III >= 4, PHẢI có ít nhất 2 câu mức độ "Vận dụng cao".
Tích hợp các câu hỏi gắn với thí nghiệm hóa học, số liệu thực tế, hiện tượng đời sống.`
      : `NHÓM ĐỀ: Tham khảo phong cách đề thi giai đoạn 2020–2024 (Luyện tập lịch sử):
- Chỉ gồm Phần I (${mcCount} câu, type = "multiple_choice", part = "I"): Trắc nghiệm 4 lựa chọn A, B, C, D, duy nhất 1 phương án đúng. KHÔNG tạo câu true_false hay short_answer.`;

    const promptText = `Hãy đóng vai chuyên gia ra đề Hóa học 12 của cô Lan Anh, thiết kế một đề luyện tập hoàn chỉnh bằng tiếng Việt.

THÔNG SỐ ĐỀ THI:
- Phạm vi kiến thức: ${Array.isArray(chapters) ? chapters.join('; ') : String(chapters)}
- Loại đề: ${testType}
- Định hướng phân bố độ khó: ${difficultyProfile} (sử dụng các mức: "Nhận biết", "Thông hiểu", "Vận dụng", "Vận dụng cao"; đảm bảo bao quát kiến thức, không lặp lại cùng một ý hỏi).
${customFocus ? `- Trọng tâm bổ sung của học sinh: ${customFocus}` : ''}
${teacherReference ? `- Tài liệu / Ghi chú ưu tiên từ giáo viên:\n${teacherReference}` : ''}

${styleInstruction}

KIỂM SOÁT CHẤT LƯỢNG BẮT BUỘC TRƯỚC KHI XUẤT JSON:
1. Kiểm tra lại toàn bộ phép tính hóa học (số mol, khối lượng mol: Gly=75, Ala=89, Val=117, Lys=146, Glu=147, Glucose/Fructose=180, Saccharose/Maltose=342, Triolein=884, Tristearin=890, Tripalmitin=806, Glycerol=92...).
2. Với câu trắc nghiệm 4 lựa chọn: CHỈ 1 đáp án đúng tuyệt đối, 3 phương án nhiễu hợp lí và có giải thích vì sao sai. Các chuỗi trong mảng options không viết tiền tố "A. ", "B. " vì giao diện tự đánh nhãn A/B/C/D.
3. Với câu trả lời ngắn: kết quả số phải đẹp hoặc ghi rõ làm tròn (ví dụ: "Làm tròn kết quả đến hàng phần mười"), acceptedAnswers liệt kê cả dạng dấu phẩy và dấu chấm (ví dụ ["4.6", "4,6"]).
4. Mọi giải thích phải trình bày từng bước logic, viết phương trình cân bằng rõ ràng, có mẹo thi cử hữu ích.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: promptText,
      config: {
        systemInstruction: SYSTEM_IDENTITY,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            coverage: { type: Type.STRING },
            difficultySummary: { type: Type.STRING },
            durationMinutes: { type: Type.INTEGER },
            scoringRules: { type: Type.STRING },
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  part: { type: Type.STRING, enum: ['I', 'II', 'III'] },
                  type: { type: Type.STRING, enum: ['multiple_choice', 'true_false', 'short_answer'] },
                  chapter: { type: Type.STRING },
                  topic: { type: Type.STRING },
                  difficulty: {
                    type: Type.STRING,
                    enum: ['Nhận biết', 'Thông hiểu', 'Vận dụng', 'Vận dụng cao'],
                  },
                  prompt: { type: Type.STRING },
                  contextNote: { type: Type.STRING },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  correctOptionIndex: { type: Type.INTEGER },
                  statements: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        label: { type: Type.STRING, enum: ['a', 'b', 'c', 'd'] },
                        text: { type: Type.STRING },
                        isTrue: { type: Type.BOOLEAN },
                        explanation: { type: Type.STRING },
                      },
                      required: ['label', 'text', 'isTrue', 'explanation'],
                    },
                  },
                  shortAnswer: {
                    type: Type.OBJECT,
                    properties: {
                      numericValue: { type: Type.NUMBER },
                      acceptedAnswers: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                      unit: { type: Type.STRING },
                      tolerance: { type: Type.NUMBER },
                      roundingNote: { type: Type.STRING },
                    },
                    required: ['acceptedAnswers'],
                  },
                  explanation: {
                    type: Type.OBJECT,
                    properties: {
                      relatedKnowledge: { type: Type.STRING },
                      steps: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                      equations: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                      whyOthersWrong: { type: Type.STRING },
                      examTip: { type: Type.STRING },
                    },
                    required: ['relatedKnowledge', 'steps', 'equations', 'examTip'],
                  },
                },
                required: ['id', 'part', 'type', 'chapter', 'topic', 'difficulty', 'prompt', 'explanation'],
              },
            },
          },
          required: ['title', 'coverage', 'difficultySummary', 'durationMinutes', 'scoringRules', 'questions'],
        },
      },
    });

    const rawText = (response.text ?? '{}').trim();
    const parsed = JSON.parse(rawText);

    const testPayload = {
      id: `test-${Date.now()}`,
      title: parsed.title || 'Đề luyện tập Hóa học 12',
      coverage: parsed.coverage || (Array.isArray(chapters) ? chapters.join(', ') : 'Hóa học 12'),
      examStyle,
      examStyleLabel: is2025
        ? 'Cấu trúc định hướng năng lực (2025 trở đi)'
        : 'Tham khảo trắc nghiệm 4 lựa chọn (2020–2024)',
      testType,
      difficultySummary: parsed.difficultySummary || difficultyProfile,
      durationMinutes: parsed.durationMinutes || Math.max(15, Math.round(totalRequested * 1.8)),
      scoringRules:
        parsed.scoringRules ||
        (is2025
          ? 'Phần I: 0,25đ/câu; Phần II: 1 ý 0,1đ, 2 ý 0,25đ, 3 ý 0,5đ, 4 ý 1,0đ; Phần III: 0,25đ/câu (18 MC + 4 Đ/S + 6 TLN = 10,00 điểm).'
          : 'Mỗi câu trắc nghiệm đúng được tính bằng nhau và quy đổi về thang điểm 10.'),
      disclaimer:
        'Các câu hỏi được AI của cô Lan Anh biên soạn mới theo yêu cầu cần đạt SGK Kết nối tri thức với cuộc sống, không phải đề thi chính thức của Bộ GD&ĐT.',
      questions: Array.isArray(parsed.questions) ? parsed.questions : [],
      createdAt: new Date().toISOString(),
    };

    return res.json(testPayload);
  } catch (err) {
    return handleApiError(res, err);
  }
});

// 2. Pedagogical Hint (never gives away final answer)
app.post('/api/chemistry/hint', requireCourseAuth, async (req, res) => {
  try {
    const ai = getGeminiClient();
    const { question, userCurrentAttempt } = req.body ?? {};
    if (!question?.prompt) {
      return res.status(400).json({ error: 'Thiếu nội dung câu hỏi để tạo gợi ý.' });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Học sinh đang làm bài thi và xin gợi ý cho câu hỏi sau.
QUY TẮC TUYỆT ĐỐI: KHÔNG tiết lộ đáp án đúng cuối cùng (không nói chọn A/B/C/D nào, không nói ý nào đúng/sai, không đưa ra con số đáp án cuối cùng). Chỉ gợi ý hướng tư duy, công thức hóa học cần dùng, hoặc bước đầu tiên để học sinh tự tính/suy luận.

Câu hỏi: ${question.prompt}
Chủ đề: ${question.topic} (${question.chapter})
${userCurrentAttempt ? `Thao tác hiện tại của học sinh: ${JSON.stringify(userCurrentAttempt)}` : ''}

Hãy viết một gợi ý ngắn gọn (3-4 câu), ấm áp, khuyến khích học sinh tự hoàn thành bài.`,
      config: {
        systemInstruction: SYSTEM_IDENTITY,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    return res.json({ hint: response.text ?? 'Em hãy xác định dữ kiện đề bài và viết phương trình phản ứng trước nhé.' });
  } catch (err) {
    return handleApiError(res, err);
  }
});

// 3. Evaluate Performance & Personalized Coaching (Sections A-F)
app.post('/api/chemistry/evaluate-and-coach', requireCourseAuth, async (req, res) => {
  try {
    const ai = getGeminiClient();
    const { testTitle, gradingSummary, historySummary } = req.body ?? {};

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Hãy phân tích kết quả làm bài của học sinh và lập phản hồi sư phạm cá nhân hóa theo đúng cấu trúc 6 mục (A đến F).

Tên đề thi: ${testTitle}
Điểm quy đổi thang 10: ${gradingSummary?.scale10Score}/10 (Tổng điểm gốc: ${gradingSummary?.totalScore}/${gradingSummary?.maxScore})
Số câu đúng hoàn toàn: ${gradingSummary?.correctCount}, Đúng một phần: ${gradingSummary?.partialCount}, Sai: ${gradingSummary?.incorrectCount}, Bỏ trống: ${gradingSummary?.unansweredCount}
Phân tích theo chủ đề: ${JSON.stringify(gradingSummary?.topicBreakdowns ?? [])}
Phân tích theo độ khó: ${JSON.stringify(gradingSummary?.difficultyBreakdowns ?? [])}
Lịch sử các lần làm bài trước trong phiên (nếu có): ${JSON.stringify(historySummary ?? [])}

YÊU CẦU:
- Viết khích lệ, chỉ ra chính xác điểm mạnh và lỗ hổng kiến thức từ số liệu thật ở trên (không bịa số liệu).
- Gợi ý 1 bộ bài luyện tập tiếp theo (recommendedDrill) tập trung vào chủ đề yếu nhất.`,
      config: {
        systemInstruction: SYSTEM_IDENTITY,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            sectionA_ketQua: { type: Type.STRING },
            sectionB_diemSo: { type: Type.STRING },
            sectionC_soCau: { type: Type.STRING },
            sectionD_daNamVung: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            sectionE_canCaiThien: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            sectionF_goiYOnTap: { type: Type.STRING },
            recommendedDrill: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                chapter: { type: Type.STRING },
                topicFocus: { type: Type.STRING },
                questionCount: { type: Type.INTEGER },
              },
              required: ['title', 'chapter', 'topicFocus', 'questionCount'],
            },
          },
          required: [
            'sectionA_ketQua',
            'sectionB_diemSo',
            'sectionC_soCau',
            'sectionD_daNamVung',
            'sectionE_canCaiThien',
            'sectionF_goiYOnTap',
            'recommendedDrill',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json(parsed);
  } catch (err) {
    return handleApiError(res, err);
  }
});

// 4. Generate Practice Questions for a Specific Lesson
app.post('/api/chemistry/lesson-practice', requireCourseAuth, async (req, res) => {
  try {
    const ai = getGeminiClient();
    const { chapterTitle, lessonTitle, level = 'Cân đối từ cơ bản đến nâng cao' } = req.body ?? {};

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Tạo 3 câu hỏi luyện tập nhanh (2 câu trắc nghiệm 4 lựa chọn và 1 câu Đúng/Sai 4 ý) cho bài học "${lessonTitle}" thuộc "${chapterTitle}" (SGK Kết nối tri thức Hóa học 12).
Mức độ: ${level}.
Đảm bảo không lặp lại ví dụ cơ bản quá hiển nhiên, lời giải chi tiết từng bước và chuẩn xác hóa học.`,
      config: {
        systemInstruction: SYSTEM_IDENTITY,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  part: { type: Type.STRING, enum: ['I', 'II'] },
                  type: { type: Type.STRING, enum: ['multiple_choice', 'true_false'] },
                  chapter: { type: Type.STRING },
                  topic: { type: Type.STRING },
                  difficulty: {
                    type: Type.STRING,
                    enum: ['Nhận biết', 'Thông hiểu', 'Vận dụng', 'Vận dụng cao'],
                  },
                  prompt: { type: Type.STRING },
                  options: { type: Type.ARRAY, items: { type: Type.STRING } },
                  correctOptionIndex: { type: Type.INTEGER },
                  statements: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        label: { type: Type.STRING, enum: ['a', 'b', 'c', 'd'] },
                        text: { type: Type.STRING },
                        isTrue: { type: Type.BOOLEAN },
                        explanation: { type: Type.STRING },
                      },
                      required: ['label', 'text', 'isTrue', 'explanation'],
                    },
                  },
                  explanation: {
                    type: Type.OBJECT,
                    properties: {
                      relatedKnowledge: { type: Type.STRING },
                      steps: { type: Type.ARRAY, items: { type: Type.STRING } },
                      equations: { type: Type.ARRAY, items: { type: Type.STRING } },
                      whyOthersWrong: { type: Type.STRING },
                      examTip: { type: Type.STRING },
                    },
                    required: ['relatedKnowledge', 'steps', 'equations', 'examTip'],
                  },
                },
                required: ['id', 'part', 'type', 'chapter', 'topic', 'difficulty', 'prompt', 'explanation'],
              },
            },
          },
          required: ['questions'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json({ questions: parsed.questions ?? [] });
  } catch (err) {
    return handleApiError(res, err);
  }
});

// 5. Chemistry AI Chatbot (Multimodal: text + optional exercise/equation image)
app.post('/api/chemistry/chat', requireCourseAuth, async (req, res) => {
  try {
    const ai = getGeminiClient();
    const { messages = [], imageBase64, imageMimeType, contextLesson } = req.body ?? {};

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Vui lòng nhập câu hỏi cho cô Lan Anh.' });
    }

    const historyText = messages
      .slice(-8)
      .map((m: { role: string; text: string }) => `${m.role === 'user' ? 'Học sinh' : 'Cô Lan Anh'}: ${m.text}`)
      .join('\n\n');

    const promptText = `${contextLesson ? `[Ngữ cảnh bài học hiện tại: ${contextLesson}]\n` : ''}Lịch sử hội thoại gần đây:\n${historyText}\n\nHãy trả lời câu hỏi mới nhất của học sinh một cách rõ ràng, chuẩn xác theo SGK Kết nối tri thức Hóa học 12. Nếu học sinh hỏi bài tập hoặc hình ảnh đề bài, hãy phân tích dữ kiện trước khi giải từng bước và nêu mẹo tránh sai sót.`;

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    if (imageBase64 && imageMimeType) {
      parts.push({
        inlineData: {
          mimeType: imageMimeType,
          data: imageBase64,
        },
      });
    }
    parts.push({ text: promptText });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts },
      config: {
        systemInstruction: SYSTEM_IDENTITY,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    return res.json({
      reply: response.text ?? 'Cô chưa nhận được rõ nội dung câu hỏi, em thử diễn đạt lại chi tiết hơn nhé.',
    });
  } catch (err) {
    return handleApiError(res, err);
  }
});

async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
