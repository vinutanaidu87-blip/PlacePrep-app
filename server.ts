import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import type {
  AptitudeAttempt,
  AptitudeCategory,
  AptitudeTopicScore,
  PlacementDrive,
  ResumeDraft,
} from './src/types';
import {
  analyzeResumeWithAI,
  evaluateInterviewWithAI,
  generateCareerRoadmapWithAI,
} from './server/ai';
import {
  hashPassword,
  loadDatabase,
  recomputeReadiness,
  sanitizeUser,
  saveDatabase,
  type StoredUser,
} from './server/store';

dotenv.config();

const PORT = 3000;
const TOKEN_SECRET = process.env.SESSION_SECRET || 'placeprep-campus-placement-secret-2026';

interface AuthTokenPayload {
  uid: string;
  role: 'student' | 'admin';
  exp: number;
}

function signToken(payload: AuthTokenPayload): string {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token: string): AuthTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(data).digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf-8')) as AuthTokenPayload;
    if (parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  userId?: string;
  userRole?: 'student' | 'admin';
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const payload = verifyToken(header.slice(7));
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.userId = payload.uid;
  req.userRole = payload.role;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (req.userRole !== 'admin') {
    res.status(403).json({ error: 'Coordinator administrator access required.' });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // Ensure DB exists on startup
  loadDatabase();

  // --- Auth Routes ---
  app.post('/api/auth/register', (req, res) => {
    const { name, email, password, branch, graduationYear, cgpa, targetRole, college } = req.body ?? {};
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Please enter a valid full name (at least 2 characters).' });
      return;
    }
    if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'Please enter a valid college or personal email address.' });
      return;
    }
    const effectivePassword =
      typeof password === 'string' && password.length >= 6
        ? password
        : crypto.randomBytes(16).toString('hex');
    const numericCgpa = Number(cgpa ?? 8.0);
    if (Number.isNaN(numericCgpa) || numericCgpa < 0 || numericCgpa > 10) {
      res.status(400).json({ error: 'CGPA must be between 0.0 and 10.0.' });
      return;
    }

    const db = loadDatabase();
    const normalizedEmail = email.trim().toLowerCase();
    if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      res.status(409).json({ error: 'A student profile with this email already exists.' });
      return;
    }

    const { hash, salt } = hashPassword(effectivePassword);
    const id = `stu-${crypto.randomUUID().slice(0, 8)}`;
    const newUser: StoredUser = {
      id,
      name: name.trim(),
      email: normalizedEmail,
      role: 'student',
      branch: typeof branch === 'string' && branch.trim() ? branch.trim() : 'Computer Science & Engineering',
      graduationYear: Number(graduationYear) || 2027,
      cgpa: Number(numericCgpa.toFixed(2)),
      targetRole:
        typeof targetRole === 'string' && targetRole.trim()
          ? targetRole.trim()
          : 'Software Development Engineer',
      college: typeof college === 'string' && college.trim() ? college.trim() : 'National Institute of Technology',
      phone: '',
      linkedin: '',
      github: '',
      skills: ['Data Structures', 'SQL', 'Problem Solving'],
      completedResourceIds: [],
      completedChallengeIds: [],
      appliedDriveIds: [],
      streakDays: 1,
      readiness: { overall: 0, aptitude: 0, resume: 0, interview: 0, skills: 0 },
      aptitudeHistory: [],
      resumeAnalyses: [],
      interviewHistory: [],
      weakAreas: [],
      roadmap: null,
      resumeDraft: {
        template: 'modern',
        fullName: name.trim(),
        email: normalizedEmail,
        phone: '',
        location: '',
        linkedin: '',
        github: '',
        headline: `${typeof branch === 'string' && branch ? branch : 'CSE'} · ${
          typeof targetRole === 'string' && targetRole ? targetRole : 'Software Engineer'
        }`,
        summary: '',
        education: [
          {
            institution:
              typeof college === 'string' && college.trim() ? college.trim() : 'National Institute of Technology',
            degree: `B.Tech in ${
              typeof branch === 'string' && branch.trim() ? branch.trim() : 'Computer Science & Engineering'
            }`,
            duration: `2023 – ${Number(graduationYear) || 2027}`,
            score: `${numericCgpa.toFixed(2)} / 10.0 CGPA`,
          },
        ],
        experience: [],
        projects: [],
        skills: ['Data Structures', 'SQL', 'Problem Solving'],
        achievements: [],
      },
      createdAt: new Date().toISOString(),
      passwordHash: hash,
      passwordSalt: salt,
    };

    const computed = recomputeReadiness(newUser);
    newUser.readiness = computed.readiness;
    newUser.weakAreas = computed.weakAreas;

    db.users.push(newUser);
    saveDatabase(db);

    const token = signToken({
      uid: newUser.id,
      role: newUser.role,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });

    res.status(201).json({ token, user: sanitizeUser(newUser) });
  });

  app.post('/api/auth/session', (req, res) => {
    const { role, userId } = (req.body ?? {}) as { role?: 'student' | 'admin'; userId?: string };
    const db = loadDatabase();
    let user: StoredUser | undefined;

    if (typeof userId === 'string' && userId.trim()) {
      user = db.users.find((u) => u.id === userId.trim());
    } else if (role === 'admin') {
      user = db.users.find((u) => u.role === 'admin');
    } else {
      user = db.users.find((u) => u.id === 'stu-ananya') ?? db.users.find((u) => u.role === 'student');
    }

    if (!user) {
      res.status(404).json({ error: 'Requested profile not found.' });
      return;
    }

    const token = signToken({
      uid: user.id,
      role: user.role,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });

    res.json({ token, user: sanitizeUser(user) });
  });

  app.get('/api/profiles', requireAuth, (_req, res) => {
    const db = loadDatabase();
    const profiles = db.users
      .filter((u) => u.role === 'student')
      .map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        branch: u.branch,
        cgpa: u.cgpa,
        targetRole: u.targetRole,
        readinessOverall: u.readiness.overall,
      }));
    res.json({ profiles });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const user = db.users.find((u) => u.id === req.userId);
    if (!user) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }
    res.json({ user: sanitizeUser(user) });
  });

  // --- Profile & Skills ---
  app.put('/api/profile', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const user = db.users.find((u) => u.id === req.userId);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const {
      name,
      branch,
      graduationYear,
      cgpa,
      targetRole,
      college,
      phone,
      linkedin,
      github,
      skills,
      completedResourceIds,
    } = req.body ?? {};

    if (typeof name === 'string' && name.trim().length >= 2) user.name = name.trim();
    if (typeof branch === 'string' && branch.trim()) user.branch = branch.trim();
    if (graduationYear !== undefined && !Number.isNaN(Number(graduationYear))) {
      user.graduationYear = Number(graduationYear);
    }
    if (cgpa !== undefined) {
      const parsedCgpa = Number(cgpa);
      if (Number.isNaN(parsedCgpa) || parsedCgpa < 0 || parsedCgpa > 10) {
        res.status(400).json({ error: 'CGPA must be between 0.0 and 10.0.' });
        return;
      }
      user.cgpa = Number(parsedCgpa.toFixed(2));
    }
    if (typeof targetRole === 'string' && targetRole.trim()) user.targetRole = targetRole.trim();
    if (typeof college === 'string') user.college = college.trim();
    if (typeof phone === 'string') user.phone = phone.trim();
    if (typeof linkedin === 'string') user.linkedin = linkedin.trim();
    if (typeof github === 'string') user.github = github.trim();
    if (Array.isArray(skills)) {
      user.skills = skills.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).slice(0, 30);
    }
    if (Array.isArray(completedResourceIds)) {
      user.completedResourceIds = completedResourceIds.filter((s): s is string => typeof s === 'string');
    }

    const computed = recomputeReadiness(user);
    user.readiness = computed.readiness;
    user.weakAreas = computed.weakAreas;
    saveDatabase(db);

    res.json({ user: sanitizeUser(user) });
  });

  // --- Resume Builder Draft ---
  app.put('/api/resume-draft', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const user = db.users.find((u) => u.id === req.userId);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const draft = req.body as ResumeDraft;
    if (!draft || typeof draft.fullName !== 'string' || !draft.fullName.trim()) {
      res.status(400).json({ error: 'Full name is required in your resume draft.' });
      return;
    }

    user.resumeDraft = {
      ...draft,
      updatedAt: new Date().toISOString(),
    };
    const computed = recomputeReadiness(user);
    user.readiness = computed.readiness;
    user.weakAreas = computed.weakAreas;
    saveDatabase(db);

    res.json({ user: sanitizeUser(user) });
  });

  // --- Aptitude Practice ---
  app.get('/api/aptitude/questions', requireAuth, (req, res) => {
    const db = loadDatabase();
    const category = typeof req.query.category === 'string' ? req.query.category : 'All';
    const filtered =
      category === 'All' || category === 'Mixed'
        ? db.questions
        : db.questions.filter((q) => q.category === category);
    res.json({ questions: filtered });
  });

  app.post('/api/aptitude/submit', requireAuth, (req: AuthedRequest, res) => {
    const { category, answers, timeTakenSeconds } = req.body ?? {};
    if (!Array.isArray(answers) || answers.length === 0) {
      res.status(400).json({ error: 'Please answer at least one question before submitting.' });
      return;
    }

    const db = loadDatabase();
    const user = db.users.find((u) => u.id === req.userId);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const topicMap: Record<AptitudeCategory, { attempted: number; correct: number }> = {
      Quantitative: { attempted: 0, correct: 0 },
      Logical: { attempted: 0, correct: 0 },
      Verbal: { attempted: 0, correct: 0 },
    };

    let correctCount = 0;
    const results = answers.map((item: { questionId: string; selectedIndex: number }) => {
      const q = db.questions.find((question) => question.id === item.questionId);
      if (!q) {
        return {
          questionId: item.questionId,
          correct: false,
          correctIndex: -1,
          explanation: 'Question not found.',
        };
      }
      const isCorrect = item.selectedIndex === q.correctIndex;
      if (isCorrect) correctCount += 1;
      topicMap[q.category].attempted += 1;
      if (isCorrect) topicMap[q.category].correct += 1;
      return {
        questionId: q.id,
        correct: isCorrect,
        selectedIndex: item.selectedIndex,
        correctIndex: q.correctIndex,
        explanation: q.explanation,
      };
    });

    const totalQuestions = answers.length;
    const scorePercent = Math.round((correctCount / totalQuestions) * 100);
    const topicBreakdown: AptitudeTopicScore[] = (Object.keys(topicMap) as AptitudeCategory[])
      .filter((cat) => topicMap[cat].attempted > 0)
      .map((cat) => ({
        category: cat,
        attempted: topicMap[cat].attempted,
        correct: topicMap[cat].correct,
        accuracy: Math.round((topicMap[cat].correct / topicMap[cat].attempted) * 100),
      }));

    const attempt: AptitudeAttempt = {
      id: `att-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      category:
        category === 'Quantitative' || category === 'Logical' || category === 'Verbal' ? category : 'Mixed',
      totalQuestions,
      correctCount,
      scorePercent,
      timeTakenSeconds: Number(timeTakenSeconds) || 0,
      topicBreakdown,
      createdAt: new Date().toISOString(),
    };

    user.aptitudeHistory.unshift(attempt);
    const computed = recomputeReadiness(user);
    user.readiness = computed.readiness;
    user.weakAreas = computed.weakAreas;
    saveDatabase(db);

    res.json({ attempt, results, user: sanitizeUser(user) });
  });

  // --- Placement Drives & Applications ---
  app.get('/api/drives', requireAuth, (_req, res) => {
    const db = loadDatabase();
    res.json({ drives: db.drives });
  });

  app.post('/api/drives/:id/apply', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const user = db.users.find((u) => u.id === req.userId);
    const drive = db.drives.find((d) => d.id === req.params.id);
    if (!user || !drive) {
      res.status(404).json({ error: 'Placement drive or student account not found.' });
      return;
    }
    if (user.cgpa < drive.minCgpa) {
      res.status(400).json({
        error: `Minimum CGPA required for ${drive.company} is ${drive.minCgpa.toFixed(1)} (yours is ${user.cgpa.toFixed(2)}).`,
      });
      return;
    }
    if (!drive.eligibleBranches.includes(user.branch)) {
      res.status(400).json({
        error: `Your branch (${user.branch}) is not listed in ${drive.company}'s eligible branches.`,
      });
      return;
    }
    if (!user.appliedDriveIds.includes(drive.id)) {
      user.appliedDriveIds.push(drive.id);
      drive.applicantsCount += 1;
      saveDatabase(db);
    }
    res.json({ user: sanitizeUser(user), drive });
  });

  // --- Mock Interview Bank & Learning Resources & Daily Challenges ---
  app.get('/api/catalog', requireAuth, (_req, res) => {
    const db = loadDatabase();
    res.json({
      interviews: db.interviews,
      resources: db.resources,
      dailyChallenges: db.dailyChallenges,
    });
  });

  app.post('/api/challenges/:id/complete', requireAuth, (req: AuthedRequest, res) => {
    const { selectedIndex } = req.body ?? {};
    const db = loadDatabase();
    const user = db.users.find((u) => u.id === req.userId);
    const challenge = db.dailyChallenges.find((c) => c.id === req.params.id);
    if (!user || !challenge) {
      res.status(404).json({ error: 'Challenge or user not found.' });
      return;
    }
    const isCorrect = Number(selectedIndex) === challenge.correctIndex;
    if (!user.completedChallengeIds.includes(challenge.id)) {
      user.completedChallengeIds.push(challenge.id);
      user.streakDays += 1;
      const computed = recomputeReadiness(user);
      user.readiness = computed.readiness;
      user.weakAreas = computed.weakAreas;
      saveDatabase(db);
    }
    res.json({
      correct: isCorrect,
      correctIndex: challenge.correctIndex,
      explanation: challenge.explanation,
      user: sanitizeUser(user),
    });
  });

  // --- AI Powered Endpoints (Gemini 4 Hydrogen) ---
  app.post('/api/ai/analyze-resume', requireAuth, async (req: AuthedRequest, res) => {
    const { resumeText, fileBase64, mimeType, fileName, targetRole } = req.body ?? {};
    if (!resumeText && !fileBase64) {
      res.status(400).json({ error: 'Please upload a resume file or paste resume text to analyze.' });
      return;
    }

    try {
      const db = loadDatabase();
      const user = db.users.find((u) => u.id === req.userId);
      if (!user) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      const roleToCheck =
        typeof targetRole === 'string' && targetRole.trim() ? targetRole.trim() : user.targetRole;

      const analysis = await analyzeResumeWithAI({
        resumeText: typeof resumeText === 'string' ? resumeText : undefined,
        fileBase64: typeof fileBase64 === 'string' ? fileBase64 : undefined,
        mimeType: typeof mimeType === 'string' ? mimeType : undefined,
        fileName: typeof fileName === 'string' && fileName ? fileName : 'Resume.pdf',
        targetRole: roleToCheck,
      });

      const record = {
        id: `ra-${crypto.randomUUID().slice(0, 8)}`,
        fileName: typeof fileName === 'string' && fileName ? fileName : 'Resume.pdf',
        targetRole: roleToCheck,
        ...analysis,
        createdAt: new Date().toISOString(),
      };

      user.resumeAnalyses.unshift(record);
      const computed = recomputeReadiness(user);
      user.readiness = computed.readiness;
      user.weakAreas = computed.weakAreas;
      saveDatabase(db);

      res.json({ analysis: record, user: sanitizeUser(user) });
    } catch (error) {
      console.error('AI Resume Analysis Error:', error);
      const msg = error instanceof Error ? error.message : 'Unable to analyze resume right now.';
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/ai/interview-feedback', requireAuth, async (req: AuthedRequest, res) => {
    const { questionId, question, category, company, answer } = req.body ?? {};
    if (!question || !answer || typeof answer !== 'string' || answer.trim().length < 15) {
      res.status(400).json({ error: 'Please write a response of at least 15 characters for AI evaluation.' });
      return;
    }

    try {
      const db = loadDatabase();
      const user = db.users.find((u) => u.id === req.userId);
      if (!user) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      const feedback = await evaluateInterviewWithAI({
        question: String(question),
        category: String(category || 'Technical'),
        company: typeof company === 'string' ? company : undefined,
        targetRole: user.targetRole,
        answer: answer.trim(),
      });

      const attempt = {
        id: `int-${crypto.randomUUID().slice(0, 8)}`,
        questionId: String(questionId || 'custom'),
        question: String(question),
        category:
          category === 'HR' || category === 'Company-Specific' ? category : ('Technical' as const),
        company: typeof company === 'string' ? company : undefined,
        answer: answer.trim(),
        ...feedback,
        createdAt: new Date().toISOString(),
      };

      user.interviewHistory.unshift(attempt);
      const computed = recomputeReadiness(user);
      user.readiness = computed.readiness;
      user.weakAreas = computed.weakAreas;
      saveDatabase(db);

      res.json({ attempt, user: sanitizeUser(user) });
    } catch (error) {
      console.error('AI Interview Feedback Error:', error);
      const msg = error instanceof Error ? error.message : 'Unable to evaluate interview answer.';
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/ai/career-roadmap', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const db = loadDatabase();
      const user = db.users.find((u) => u.id === req.userId);
      if (!user) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      const targetRole =
        typeof req.body?.targetRole === 'string' && req.body.targetRole.trim()
          ? req.body.targetRole.trim()
          : user.targetRole;

      const generated = await generateCareerRoadmapWithAI({
        targetRole,
        branch: user.branch,
        cgpa: user.cgpa,
        currentSkills: user.skills,
        weakAreas: user.weakAreas,
      });

      user.roadmap = {
        targetRole,
        generatedAt: new Date().toISOString(),
        ...generated,
      };
      saveDatabase(db);

      res.json({ roadmap: user.roadmap, user: sanitizeUser(user) });
    } catch (error) {
      console.error('AI Roadmap Error:', error);
      const msg = error instanceof Error ? error.message : 'Unable to generate career roadmap.';
      res.status(502).json({ error: msg });
    }
  });

  // --- Admin Coordinator Routes ---
  app.get('/api/admin/overview', requireAuth, requireAdmin, (_req, res) => {
    const db = loadDatabase();
    const students = db.users.filter((u) => u.role === 'student').map(sanitizeUser);
    res.json({
      students,
      drives: db.drives,
      questions: db.questions,
    });
  });

  app.post('/api/admin/drives', requireAuth, requireAdmin, (req, res) => {
    const {
      company,
      role,
      ctc,
      location,
      workMode,
      minCgpa,
      eligibleBranches,
      requiredSkills,
      deadline,
      driveDate,
      description,
      rounds,
    } = req.body ?? {};

    if (!company || !role || !ctc || !deadline) {
      res.status(400).json({ error: 'Company name, role, CTC, and application deadline are required.' });
      return;
    }

    const db = loadDatabase();
    const newDrive: PlacementDrive = {
      id: `drv-${crypto.randomUUID().slice(0, 8)}`,
      company: String(company).trim(),
      role: String(role).trim(),
      ctc: String(ctc).trim(),
      location: String(location || 'Bengaluru').trim(),
      workMode: workMode === 'Remote' || workMode === 'On-site' ? workMode : 'Hybrid',
      minCgpa: Number(minCgpa) || 7.0,
      eligibleBranches:
        Array.isArray(eligibleBranches) && eligibleBranches.length > 0
          ? eligibleBranches
          : ['Computer Science & Engineering', 'Information Technology'],
      requiredSkills: Array.isArray(requiredSkills) ? requiredSkills : ['Problem Solving', 'SQL'],
      deadline: String(deadline),
      driveDate: String(driveDate || deadline),
      description: String(description || 'Campus placement recruitment drive.').trim(),
      rounds:
        Array.isArray(rounds) && rounds.length > 0
          ? rounds
          : ['Online Assessment', 'Technical Interview', 'HR Interview'],
      applicantsCount: 0,
    };

    db.drives.unshift(newDrive);
    saveDatabase(db);
    res.status(201).json({ drive: newDrive });
  });

  app.delete('/api/admin/drives/:id', requireAuth, requireAdmin, (req, res) => {
    const db = loadDatabase();
    const before = db.drives.length;
    db.drives = db.drives.filter((d) => d.id !== req.params.id);
    if (db.drives.length === before) {
      res.status(404).json({ error: 'Drive not found.' });
      return;
    }
    saveDatabase(db);
    res.json({ deletedId: req.params.id });
  });

  app.post('/api/admin/questions', requireAuth, requireAdmin, (req, res) => {
    const { category, topic, difficulty, question, options, correctIndex, explanation } = req.body ?? {};
    if (!question || !Array.isArray(options) || options.length !== 4) {
      res.status(400).json({ error: 'Question text and 4 MCQ options are required.' });
      return;
    }
    const db = loadDatabase();
    const newQuestion = {
      id: `q-${crypto.randomUUID().slice(0, 8)}`,
      category:
        category === 'Logical' || category === 'Verbal' ? category : ('Quantitative' as const),
      topic: String(topic || 'General').trim(),
      difficulty:
        difficulty === 'Easy' || difficulty === 'Hard' ? difficulty : ('Medium' as const),
      question: String(question).trim(),
      options: options.map((o: unknown) => String(o).trim()),
      correctIndex: Math.max(0, Math.min(3, Number(correctIndex) || 0)),
      explanation: String(explanation || 'Review the core formula and verify step by step.').trim(),
    };
    db.questions.unshift(newQuestion);
    saveDatabase(db);
    res.status(201).json({ question: newQuestion });
  });

  app.delete('/api/admin/questions/:id', requireAuth, requireAdmin, (req, res) => {
    const db = loadDatabase();
    const before = db.questions.length;
    db.questions = db.questions.filter((q) => q.id !== req.params.id);
    if (db.questions.length === before) {
      res.status(404).json({ error: 'Question not found.' });
      return;
    }
    saveDatabase(db);
    res.json({ deletedId: req.params.id });
  });

  // --- Vite / Static Frontend ---
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('/{*splat}', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PlacePrep server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PlacePrep server:', err);
  process.exit(1);
});
