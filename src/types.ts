export type UserRole = 'student' | 'admin';

export type AptitudeCategory = 'Quantitative' | 'Logical' | 'Verbal';
export type DifficultyLevel = 'Easy' | 'Medium' | 'Hard';

export interface ReadinessBreakdown {
  overall: number;
  aptitude: number;
  resume: number;
  interview: number;
  skills: number;
}

export interface AptitudeTopicScore {
  category: AptitudeCategory;
  attempted: number;
  correct: number;
  accuracy: number;
}

export interface AptitudeAttempt {
  id: string;
  userId: string;
  category: AptitudeCategory | 'Mixed';
  totalQuestions: number;
  correctCount: number;
  scorePercent: number;
  timeTakenSeconds: number;
  topicBreakdown: AptitudeTopicScore[];
  createdAt: string;
}

export interface ResumeImprovement {
  section: string;
  priority: 'High' | 'Medium' | 'Low';
  suggestion: string;
}

export interface ResumeAnalysisRecord {
  id: string;
  fileName: string;
  targetRole: string;
  overallScore: number;
  atsCompatibility: number;
  extractedSkills: string[];
  missingSections: string[];
  strengths: string[];
  improvements: ResumeImprovement[];
  roleMatchSummary: string;
  createdAt: string;
}

export interface MockInterviewAttempt {
  id: string;
  questionId: string;
  question: string;
  category: 'Technical' | 'HR' | 'Company-Specific';
  company?: string;
  answer: string;
  score: number;
  clarityScore: number;
  technicalDepthScore: number;
  structureScore: number;
  strengths: string[];
  improvements: string[];
  idealAnswerOutline: string;
  coachingNote: string;
  createdAt: string;
}

export interface CareerRoadmapPhase {
  phase: string;
  timeframe: string;
  focusArea: string;
  milestones: string[];
  recommendedPractice: string;
}

export interface CareerRoadmap {
  targetRole: string;
  generatedAt: string;
  summary: string;
  phases: CareerRoadmapPhase[];
}

export interface ResumeDraft {
  template: 'classic' | 'modern';
  fullName: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  github: string;
  headline: string;
  summary: string;
  education: Array<{
    institution: string;
    degree: string;
    duration: string;
    score: string;
  }>;
  experience: Array<{
    role: string;
    company: string;
    duration: string;
    highlights: string[];
  }>;
  projects: Array<{
    name: string;
    techStack: string;
    link: string;
    highlights: string[];
  }>;
  skills: string[];
  achievements: string[];
  updatedAt?: string;
}

export interface StudentProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl?: string;
  branch: string;
  graduationYear: number;
  cgpa: number;
  targetRole: string;
  college: string;
  phone: string;
  linkedin: string;
  github: string;
  skills: string[];
  completedResourceIds: string[];
  completedChallengeIds: string[];
  appliedDriveIds: string[];
  streakDays: number;
  readiness: ReadinessBreakdown;
  aptitudeHistory: AptitudeAttempt[];
  resumeAnalyses: ResumeAnalysisRecord[];
  interviewHistory: MockInterviewAttempt[];
  weakAreas: AptitudeCategory[];
  roadmap: CareerRoadmap | null;
  resumeDraft: ResumeDraft;
  createdAt: string;
}

export interface AptitudeQuestion {
  id: string;
  category: AptitudeCategory;
  topic: string;
  difficulty: DifficultyLevel;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface PlacementDrive {
  id: string;
  company: string;
  role: string;
  ctc: string;
  location: string;
  workMode: 'On-site' | 'Hybrid' | 'Remote';
  minCgpa: number;
  eligibleBranches: string[];
  requiredSkills: string[];
  deadline: string;
  driveDate: string;
  description: string;
  rounds: string[];
  applicantsCount: number;
}

export interface InterviewQuestion {
  id: string;
  category: 'Technical' | 'HR' | 'Company-Specific';
  company?: string;
  roleFocus: string;
  difficulty: DifficultyLevel;
  question: string;
  sampleAnswer: string;
  keyPoints: string[];
}

export interface LearningResource {
  id: string;
  track: 'Full-Stack Engineering' | 'Data & ML' | 'Core CS & Systems' | 'Product & Analytics';
  title: string;
  provider: string;
  type: 'Course' | 'Practice Sheet' | 'Documentation' | 'Project Guide';
  duration: string;
  skillsCovered: string[];
  url: string;
  description: string;
}

export interface DailyChallenge {
  id: string;
  dateLabel: string;
  title: string;
  category: AptitudeCategory;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}
