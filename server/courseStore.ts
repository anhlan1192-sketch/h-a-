import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface TeacherCredential {
  salt: string;
  hash: string;
  updatedAt: string;
}

export interface CourseClassRecord {
  id: string;
  name: string;
  courseCohort: string;
  description: string;
  passwordSalt: string;
  passwordHash: string;
  isActive: boolean;
  createdAt: string;
}

export interface StudentMemberRecord {
  id: string;
  name: string;
  normalizedName: string;
  classId: string;
  className: string;
  joinedAt: string;
  lastActiveAt: string;
}

export interface ChapterExamAttemptRecord {
  id: string;
  chapterId: 'chuong-1' | 'chuong-2' | 'chuong-3' | 'chuong-4';
  chapterTitle: string;
  testTitle: string;
  studentName: string;
  normalizedStudentName: string;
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

interface CourseStoreData {
  teacherCredential: TeacherCredential | null;
  classes: CourseClassRecord[];
  students: StudentMemberRecord[];
  attempts: ChapterExamAttemptRecord[];
}

export interface SessionPayload {
  role: 'student' | 'teacher';
  displayName: string;
  classId: string | null;
  className: string | null;
  courseCohort: string | null;
  exp: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'course-store.json');
const SESSION_SECRET =
  process.env.COURSE_SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const VALID_CHAPTER_IDS = new Set(['chuong-1', 'chuong-2', 'chuong-3', 'chuong-4']);

function ensureStoreLoaded(): CourseStoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const empty: CourseStoreData = {
      teacherCredential: null,
      classes: [],
      students: [],
      attempts: [],
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(empty, null, 2), 'utf-8');
    return empty;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<CourseStoreData>;
    return {
      teacherCredential: parsed.teacherCredential ?? null,
      classes: Array.isArray(parsed.classes) ? parsed.classes : [],
      students: Array.isArray(parsed.students) ? parsed.students : [],
      attempts: Array.isArray(parsed.attempts) ? parsed.attempts : [],
    };
  } catch {
    return {
      teacherCredential: null,
      classes: [],
      students: [],
      attempts: [],
    };
  }
}

function saveStore(data: CourseStoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

export function normalizeText(val: string): string {
  return val.trim().replace(/\s+/g, ' ').toLowerCase();
}

function hashPassword(password: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function safeCompareStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) {
    // Perform dummy comparison to reduce timing variance
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function issueSessionToken(payload: Omit<SessionPayload, 'exp'>): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + 12 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  if (!safeCompareStrings(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as SessionPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    if (parsed.role !== 'student' && parsed.role !== 'teacher') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getEnvTeacherPasscode(): string {
  return process.env.TEACHER_PASSCODE?.trim() ?? '';
}

export function getPublicCourseInfo() {
  const store = ensureStoreLoaded();
  const envPass = getEnvTeacherPasscode();
  const teacherNeedsSetup = !envPass && !store.teacherCredential;

  const classes = store.classes.map((cls) => ({
    id: cls.id,
    name: cls.name,
    courseCohort: cls.courseCohort,
    description: cls.description,
    isActive: cls.isActive,
    studentCount: store.students.filter((s) => s.classId === cls.id).length,
    attemptCount: store.attempts.filter((a) => a.classId === cls.id).length,
    createdAt: cls.createdAt,
  }));

  return { classes, teacherNeedsSetup };
}

export function setupInitialTeacherPasscode(password: string): { ok: boolean; error?: string } {
  const store = ensureStoreLoaded();
  const envPass = getEnvTeacherPasscode();
  if (envPass || store.teacherCredential) {
    return { ok: false, error: 'Mật khẩu giáo viên đã được thiết lập trước đó.' };
  }
  const clean = password.trim();
  if (clean.length < 4 || clean.length > 64) {
    return { ok: false, error: 'Mật khẩu giáo viên cần dài từ 4 đến 64 ký tự.' };
  }
  const { salt, hash } = hashPassword(clean);
  store.teacherCredential = {
    salt,
    hash,
    updatedAt: new Date().toISOString(),
  };
  saveStore(store);
  return { ok: true };
}

export function authenticateTeacher(password: string): { ok: boolean; token?: string; error?: string } {
  const clean = password.trim();
  if (!clean) {
    return { ok: false, error: 'Vui lòng nhập mật khẩu giáo viên.' };
  }
  const store = ensureStoreLoaded();
  const envPass = getEnvTeacherPasscode();

  if (envPass) {
    if (!safeCompareStrings(clean, envPass)) {
      return { ok: false, error: 'Mật khẩu giáo viên không chính xác.' };
    }
  } else if (store.teacherCredential) {
    if (!verifyPassword(clean, store.teacherCredential.salt, store.teacherCredential.hash)) {
      return { ok: false, error: 'Mật khẩu giáo viên không chính xác.' };
    }
  } else {
    return { ok: false, error: 'Giáo viên chưa thiết lập mật khẩu lần đầu.' };
  }

  const token = issueSessionToken({
    role: 'teacher',
    displayName: 'Cô Lan Anh (Giáo viên)',
    classId: null,
    className: null,
    courseCohort: 'Toàn khóa Hóa học 12',
  });
  return { ok: true, token };
}

export function authenticateStudent(params: {
  studentName: string;
  classId: string;
  password: string;
}): {
  ok: boolean;
  token?: string;
  session?: Omit<SessionPayload, 'exp'>;
  error?: string;
} {
  const cleanName = params.studentName.trim().replace(/\s+/g, ' ');
  if (cleanName.length < 2 || cleanName.length > 60) {
    return { ok: false, error: 'Vui lòng nhập họ và tên hợp lệ (từ 2 đến 60 ký tự).' };
  }
  const store = ensureStoreLoaded();
  const cls = store.classes.find((c) => c.id === params.classId);
  if (!cls) {
    return { ok: false, error: 'Không tìm thấy lớp học được chọn.' };
  }
  if (!cls.isActive) {
    return { ok: false, error: `Lớp ${cls.name} hiện đang tạm khóa truy cập bởi giáo viên.` };
  }
  if (!verifyPassword(params.password.trim(), cls.passwordSalt, cls.passwordHash)) {
    return {
      ok: false,
      error: `Mật khẩu lớp ${cls.name} không chính xác. Em không thể vào học và thi khi sai mật khẩu.`,
    };
  }

  const normName = normalizeText(cleanName);
  const nowIso = new Date().toISOString();
  const existing = store.students.find(
    (s) => s.classId === cls.id && s.normalizedName === normName
  );
  if (existing) {
    existing.name = cleanName;
    existing.lastActiveAt = nowIso;
  } else {
    store.students.push({
      id: `stu-${crypto.randomUUID().slice(0, 8)}`,
      name: cleanName,
      normalizedName: normName,
      classId: cls.id,
      className: cls.name,
      joinedAt: nowIso,
      lastActiveAt: nowIso,
    });
  }
  saveStore(store);

  const sessionPayload: Omit<SessionPayload, 'exp'> = {
    role: 'student',
    displayName: cleanName,
    classId: cls.id,
    className: cls.name,
    courseCohort: cls.courseCohort,
  };
  return {
    ok: true,
    token: issueSessionToken(sessionPayload),
    session: sessionPayload,
  };
}

export function createCourseClass(params: {
  name: string;
  courseCohort: string;
  description: string;
  password: string;
}) {
  const cleanName = params.name.trim().replace(/\s+/g, ' ');
  const cleanCohort = params.courseCohort.trim().replace(/\s+/g, ' ') || 'Khóa 2025–2026';
  const cleanDesc = params.description.trim();
  const cleanPass = params.password.trim();

  if (cleanName.length < 2 || cleanName.length > 40) {
    return { ok: false, error: 'Tên lớp cần dài từ 2 đến 40 ký tự.' };
  }
  if (cleanPass.length < 4 || cleanPass.length > 40) {
    return { ok: false, error: 'Mật khẩu lớp cần dài từ 4 đến 40 ký tự.' };
  }

  const store = ensureStoreLoaded();
  const duplicate = store.classes.some(
    (c) => normalizeText(c.name) === normalizeText(cleanName)
  );
  if (duplicate) {
    return { ok: false, error: `Lớp "${cleanName}" đã tồn tại trong khóa học.` };
  }

  const { salt, hash } = hashPassword(cleanPass);
  const newClass: CourseClassRecord = {
    id: `cls-${crypto.randomUUID().slice(0, 8)}`,
    name: cleanName,
    courseCohort: cleanCohort,
    description: cleanDesc,
    passwordSalt: salt,
    passwordHash: hash,
    isActive: true,
    createdAt: new Date().toISOString(),
  };

  store.classes.push(newClass);
  saveStore(store);

  return {
    ok: true,
    courseClass: {
      id: newClass.id,
      name: newClass.name,
      courseCohort: newClass.courseCohort,
      description: newClass.description,
      isActive: newClass.isActive,
      studentCount: 0,
      attemptCount: 0,
      createdAt: newClass.createdAt,
    },
  };
}

export function updateCourseClass(
  classId: string,
  updates: { name?: string; courseCohort?: string; description?: string; password?: string; isActive?: boolean }
) {
  const store = ensureStoreLoaded();
  const cls = store.classes.find((c) => c.id === classId);
  if (!cls) {
    return { ok: false, error: 'Không tìm thấy lớp học.' };
  }

  if (typeof updates.name === 'string') {
    const cleanName = updates.name.trim().replace(/\s+/g, ' ');
    if (cleanName.length < 2 || cleanName.length > 40) {
      return { ok: false, error: 'Tên lớp cần dài từ 2 đến 40 ký tự.' };
    }
    const conflict = store.classes.some(
      (c) => c.id !== classId && normalizeText(c.name) === normalizeText(cleanName)
    );
    if (conflict) {
      return { ok: false, error: `Tên lớp "${cleanName}" đã trùng với lớp khác.` };
    }
    cls.name = cleanName;
    for (const s of store.students) {
      if (s.classId === classId) s.className = cleanName;
    }
    for (const a of store.attempts) {
      if (a.classId === classId) a.className = cleanName;
    }
  }

  if (typeof updates.courseCohort === 'string' && updates.courseCohort.trim()) {
    cls.courseCohort = updates.courseCohort.trim().slice(0, 60);
  }
  if (typeof updates.description === 'string') {
    cls.description = updates.description.trim().slice(0, 200);
  }
  if (typeof updates.isActive === 'boolean') {
    cls.isActive = updates.isActive;
  }
  if (typeof updates.password === 'string' && updates.password.trim().length > 0) {
    const cleanPass = updates.password.trim();
    if (cleanPass.length < 4 || cleanPass.length > 40) {
      return { ok: false, error: 'Mật khẩu mới của lớp cần dài từ 4 đến 40 ký tự.' };
    }
    const { salt, hash } = hashPassword(cleanPass);
    cls.passwordSalt = salt;
    cls.passwordHash = hash;
  }

  saveStore(store);
  return { ok: true };
}

export function deleteCourseClass(classId: string) {
  const store = ensureStoreLoaded();
  const exists = store.classes.some((c) => c.id === classId);
  if (!exists) {
    return { ok: false, error: 'Không tìm thấy lớp cần xóa.' };
  }
  store.classes = store.classes.filter((c) => c.id !== classId);
  store.students = store.students.filter((s) => s.classId !== classId);
  store.attempts = store.attempts.filter((a) => a.classId !== classId);
  saveStore(store);
  return { ok: true };
}

export function deleteStudentMember(studentId: string) {
  const store = ensureStoreLoaded();
  const stu = store.students.find((s) => s.id === studentId);
  if (!stu) {
    return { ok: false, error: 'Không tìm thấy học sinh cần xóa.' };
  }
  store.students = store.students.filter((s) => s.id !== studentId);
  store.attempts = store.attempts.filter(
    (a) => !(a.classId === stu.classId && a.normalizedStudentName === stu.normalizedName)
  );
  saveStore(store);
  return { ok: true };
}

export function getTeacherDashboardData() {
  const store = ensureStoreLoaded();
  const classes = store.classes.map((cls) => ({
    id: cls.id,
    name: cls.name,
    courseCohort: cls.courseCohort,
    description: cls.description,
    isActive: cls.isActive,
    studentCount: store.students.filter((s) => s.classId === cls.id).length,
    attemptCount: store.attempts.filter((a) => a.classId === cls.id).length,
    createdAt: cls.createdAt,
  }));

  const studentRoster = store.students
    .map((s) => {
      const stuAttempts = store.attempts.filter(
        (a) => a.classId === s.classId && a.normalizedStudentName === s.normalizedName
      );
      const chapterBestScores: Record<string, number | null> = {
        'chuong-1': null,
        'chuong-2': null,
        'chuong-3': null,
        'chuong-4': null,
      };
      for (const ch of ['chuong-1', 'chuong-2', 'chuong-3', 'chuong-4'] as const) {
        const chAttempts = stuAttempts.filter((a) => a.chapterId === ch);
        if (chAttempts.length > 0) {
          chapterBestScores[ch] = Math.max(...chAttempts.map((a) => a.scale10Score));
        }
      }
      const completedScores = Object.values(chapterBestScores).filter(
        (v): v is number => v !== null
      );
      const averageBestScore =
        completedScores.length > 0
          ? Math.round(
              (completedScores.reduce((sum, x) => sum + x, 0) / completedScores.length) * 100
            ) / 100
          : null;

      return {
        id: s.id,
        name: s.name,
        classId: s.classId,
        className: s.className,
        joinedAt: s.joinedAt,
        lastActiveAt: s.lastActiveAt,
        totalAttempts: stuAttempts.length,
        averageBestScore,
        chapterBestScores,
      };
    })
    .sort((a, b) => (b.averageBestScore ?? -1) - (a.averageBestScore ?? -1));

  const recentAttempts = [...store.attempts]
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())
    .slice(0, 50);

  return { classes, studentRoster, recentAttempts };
}

export function recordChapterExamAttempt(
  session: SessionPayload,
  body: {
    chapterId: string;
    chapterTitle: string;
    testTitle: string;
    scale10Score: number;
    totalScore: number;
    maxScore: number;
    correctCount: number;
    totalQuestions: number;
    timeSpentSeconds: number;
  }
) {
  if (session.role !== 'student' || !session.classId || !session.className) {
    return { ok: true, skipped: true };
  }
  if (!VALID_CHAPTER_IDS.has(body.chapterId)) {
    return { ok: false, error: 'Mã chương bài thi không hợp lệ.' };
  }

  const scale10Score = Math.max(0, Math.min(10, Number(body.scale10Score) || 0));
  const totalScore = Math.max(0, Math.min(100, Number(body.totalScore) || 0));
  const maxScore = Math.max(1, Math.min(100, Number(body.maxScore) || 10));
  const correctCount = Math.max(0, Math.min(100, Math.round(Number(body.correctCount) || 0)));
  const totalQuestions = Math.max(1, Math.min(100, Math.round(Number(body.totalQuestions) || 28)));
  const timeSpentSeconds = Math.max(0, Math.min(7200, Math.round(Number(body.timeSpentSeconds) || 0)));

  const store = ensureStoreLoaded();
  const nowIso = new Date().toISOString();
  const attempt: ChapterExamAttemptRecord = {
    id: `att-${crypto.randomUUID().slice(0, 10)}`,
    chapterId: body.chapterId as ChapterExamAttemptRecord['chapterId'],
    chapterTitle: String(body.chapterTitle || body.chapterId).slice(0, 120),
    testTitle: String(body.testTitle || 'Bài thi cuối chương').slice(0, 150),
    studentName: session.displayName,
    normalizedStudentName: normalizeText(session.displayName),
    classId: session.classId,
    className: session.className,
    scale10Score: Math.round(scale10Score * 100) / 100,
    totalScore: Math.round(totalScore * 100) / 100,
    maxScore: Math.round(maxScore * 100) / 100,
    correctCount,
    totalQuestions,
    timeSpentSeconds,
    submittedAt: nowIso,
  };

  store.attempts.push(attempt);

  const student = store.students.find(
    (s) => s.classId === session.classId && s.normalizedName === attempt.normalizedStudentName
  );
  if (student) {
    student.lastActiveAt = nowIso;
  }

  saveStore(store);
  return { ok: true, attempt };
}

function buildRankedList(attempts: ChapterExamAttemptRecord[], isOverall: boolean) {
  if (!isOverall) {
    // Best attempt per student (classId + normalizedStudentName) for a specific chapter
    const bestByStudent = new Map<
      string,
      {
        studentName: string;
        classId: string;
        className: string;
        bestScore: number;
        bestTimeSeconds: number;
        attemptCount: number;
        lastSubmittedAt: string;
      }
    >();

    for (const att of attempts) {
      const key = `${att.classId}::${att.normalizedStudentName}`;
      const cur = bestByStudent.get(key);
      if (!cur) {
        bestByStudent.set(key, {
          studentName: att.studentName,
          classId: att.classId,
          className: att.className,
          bestScore: att.scale10Score,
          bestTimeSeconds: att.timeSpentSeconds,
          attemptCount: 1,
          lastSubmittedAt: att.submittedAt,
        });
      } else {
        cur.attemptCount += 1;
        if (att.submittedAt > cur.lastSubmittedAt) {
          cur.lastSubmittedAt = att.submittedAt;
        }
        if (
          att.scale10Score > cur.bestScore ||
          (att.scale10Score === cur.bestScore && att.timeSpentSeconds < cur.bestTimeSeconds)
        ) {
          cur.bestScore = att.scale10Score;
          cur.bestTimeSeconds = att.timeSpentSeconds;
          cur.studentName = att.studentName;
        }
      }
    }

    return Array.from(bestByStudent.values())
      .sort((a, b) => {
        if (b.bestScore !== a.bestScore) return b.bestScore - a.bestScore;
        if (a.bestTimeSeconds !== b.bestTimeSeconds) return a.bestTimeSeconds - b.bestTimeSeconds;
        return new Date(a.lastSubmittedAt).getTime() - new Date(b.lastSubmittedAt).getTime();
      })
      .map((entry, idx) => ({
        rank: idx + 1,
        ...entry,
      }));
  }

  // Overall across all 4 chapters: average of each student's best scores per completed chapter
  const studentMap = new Map<
    string,
    {
      studentName: string;
      classId: string;
      className: string;
      chapterBest: Map<string, { score: number; time: number }>;
      attemptCount: number;
      lastSubmittedAt: string;
    }
  >();

  for (const att of attempts) {
    const key = `${att.classId}::${att.normalizedStudentName}`;
    let stu = studentMap.get(key);
    if (!stu) {
      stu = {
        studentName: att.studentName,
        classId: att.classId,
        className: att.className,
        chapterBest: new Map(),
        attemptCount: 0,
        lastSubmittedAt: att.submittedAt,
      };
      studentMap.set(key, stu);
    }
    stu.attemptCount += 1;
    if (att.submittedAt > stu.lastSubmittedAt) {
      stu.lastSubmittedAt = att.submittedAt;
    }
    const existingCh = stu.chapterBest.get(att.chapterId);
    if (
      !existingCh ||
      att.scale10Score > existingCh.score ||
      (att.scale10Score === existingCh.score && att.timeSpentSeconds < existingCh.time)
    ) {
      stu.chapterBest.set(att.chapterId, {
        score: att.scale10Score,
        time: att.timeSpentSeconds,
      });
    }
  }

  return Array.from(studentMap.values())
    .map((stu) => {
      const vals = Array.from(stu.chapterBest.values());
      const avgScore =
        Math.round((vals.reduce((s, v) => s + v.score, 0) / vals.length) * 100) / 100;
      const totalTime = vals.reduce((s, v) => s + v.time, 0);
      return {
        studentName: stu.studentName,
        classId: stu.classId,
        className: stu.className,
        bestScore: avgScore,
        bestTimeSeconds: totalTime,
        attemptCount: stu.attemptCount,
        completedChapters: vals.length,
        lastSubmittedAt: stu.lastSubmittedAt,
      };
    })
    .sort((a, b) => {
      if ((b.completedChapters ?? 0) !== (a.completedChapters ?? 0)) {
        return (b.completedChapters ?? 0) - (a.completedChapters ?? 0);
      }
      if (b.bestScore !== a.bestScore) return b.bestScore - a.bestScore;
      return a.bestTimeSeconds - b.bestTimeSeconds;
    })
    .map((entry, idx) => ({
      rank: idx + 1,
      ...entry,
    }));
}

export function getLeaderboardData(params: { chapterId?: string; classId?: string }) {
  const store = ensureStoreLoaded();
  const isOverall = !params.chapterId || params.chapterId === 'all';
  const filteredAttempts = isOverall
    ? store.attempts
    : store.attempts.filter((a) => a.chapterId === params.chapterId);

  const courseLeaderboard = buildRankedList(filteredAttempts, isOverall);

  const targetClassId = params.classId || store.classes[0]?.id || '';
  const classAttempts = targetClassId
    ? filteredAttempts.filter((a) => a.classId === targetClassId)
    : [];
  const classLeaderboard = buildRankedList(classAttempts, isOverall);

  const classes = store.classes.map((cls) => ({
    id: cls.id,
    name: cls.name,
    courseCohort: cls.courseCohort,
    description: cls.description,
    isActive: cls.isActive,
    studentCount: store.students.filter((s) => s.classId === cls.id).length,
    attemptCount: store.attempts.filter((a) => a.classId === cls.id).length,
    createdAt: cls.createdAt,
  }));

  return {
    chapterId: isOverall ? 'all' : params.chapterId,
    classId: targetClassId,
    classes,
    classLeaderboard,
    courseLeaderboard,
  };
}
