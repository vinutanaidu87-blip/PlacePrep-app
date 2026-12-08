import type {
  AptitudeCategory,
  AptitudeQuestion,
  CareerRoadmap,
  DailyChallenge,
  InterviewQuestion,
  LearningResource,
  MockInterviewAttempt,
  PlacementDrive,
  ResumeAnalysisRecord,
  ResumeDraft,
  StudentProfile,
} from '../types';

const TOKEN_KEY = 'placeprep_auth_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export interface StudentProfileSummary {
  id: string;
  name: string;
  email: string;
  branch: string;
  cgpa: number;
  targetRole: string;
  readinessOverall: number;
}

export const api = {
  session(payload: { role?: 'student' | 'admin'; userId?: string } = {}) {
    return request<{ token: string; user: StudentProfile }>('/api/auth/session', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  listProfiles() {
    return request<{ profiles: StudentProfileSummary[] }>('/api/profiles');
  },
  register(payload: {
    name: string;
    email: string;
    branch: string;
    graduationYear: number;
    cgpa: number;
    targetRole: string;
    college: string;
  }) {
    return request<{ token: string; user: StudentProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  me() {
    return request<{ user: StudentProfile }>('/api/auth/me');
  },
  updateProfile(payload: Partial<StudentProfile>) {
    return request<{ user: StudentProfile }>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  saveResumeDraft(draft: ResumeDraft) {
    return request<{ user: StudentProfile }>('/api/resume-draft', {
      method: 'PUT',
      body: JSON.stringify(draft),
    });
  },
  getQuestions(category: string = 'All') {
    return request<{ questions: AptitudeQuestion[] }>(
      `/api/aptitude/questions?category=${encodeURIComponent(category)}`
    );
  },
  submitAptitude(payload: {
    category: AptitudeCategory | 'Mixed';
    answers: Array<{ questionId: string; selectedIndex: number }>;
    timeTakenSeconds: number;
  }) {
    return request<{
      attempt: StudentProfile['aptitudeHistory'][number];
      results: Array<{
        questionId: string;
        correct: boolean;
        selectedIndex: number;
        correctIndex: number;
        explanation: string;
      }>;
      user: StudentProfile;
    }>('/api/aptitude/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  getDrives() {
    return request<{ drives: PlacementDrive[] }>('/api/drives');
  },
  applyDrive(driveId: string) {
    return request<{ user: StudentProfile; drive: PlacementDrive }>(`/api/drives/${driveId}/apply`, {
      method: 'POST',
    });
  },
  getCatalog() {
    return request<{
      interviews: InterviewQuestion[];
      resources: LearningResource[];
      dailyChallenges: DailyChallenge[];
    }>('/api/catalog');
  },
  completeChallenge(challengeId: string, selectedIndex: number) {
    return request<{
      correct: boolean;
      correctIndex: number;
      explanation: string;
      user: StudentProfile;
    }>(`/api/challenges/${challengeId}/complete`, {
      method: 'POST',
      body: JSON.stringify({ selectedIndex }),
    });
  },
  analyzeResume(payload: {
    resumeText?: string;
    fileBase64?: string;
    mimeType?: string;
    fileName: string;
    targetRole: string;
  }) {
    return request<{ analysis: ResumeAnalysisRecord; user: StudentProfile }>('/api/ai/analyze-resume', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  evaluateInterview(payload: {
    questionId: string;
    question: string;
    category: string;
    company?: string;
    answer: string;
  }) {
    return request<{ attempt: MockInterviewAttempt; user: StudentProfile }>(
      '/api/ai/interview-feedback',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },
  generateRoadmap(targetRole?: string) {
    return request<{ roadmap: CareerRoadmap; user: StudentProfile }>('/api/ai/career-roadmap', {
      method: 'POST',
      body: JSON.stringify({ targetRole }),
    });
  },
  adminOverview() {
    return request<{
      students: StudentProfile[];
      drives: PlacementDrive[];
      questions: AptitudeQuestion[];
    }>('/api/admin/overview');
  },
  adminCreateDrive(payload: Partial<PlacementDrive>) {
    return request<{ drive: PlacementDrive }>('/api/admin/drives', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  adminDeleteDrive(id: string) {
    return request<{ deletedId: string }>(`/api/admin/drives/${id}`, {
      method: 'DELETE',
    });
  },
  adminCreateQuestion(payload: Partial<AptitudeQuestion>) {
    return request<{ question: AptitudeQuestion }>('/api/admin/questions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  adminDeleteQuestion(id: string) {
    return request<{ deletedId: string }>(`/api/admin/questions/${id}`, {
      method: 'DELETE',
    });
  },
};
