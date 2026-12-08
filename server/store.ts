import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AptitudeAttempt,
  AptitudeCategory,
  AptitudeQuestion,
  AptitudeTopicScore,
  DailyChallenge,
  InterviewQuestion,
  LearningResource,
  PlacementDrive,
  ReadinessBreakdown,
  StudentProfile,
} from '../src/types';

export interface StoredUser extends StudentProfile {
  passwordHash: string;
  passwordSalt: string;
}

export interface PlacePrepDatabase {
  users: StoredUser[];
  drives: PlacementDrive[];
  questions: AptitudeQuestion[];
  interviews: InterviewQuestion[];
  resources: LearningResource[];
  dailyChallenges: DailyChallenge[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'placeprep-db.json');

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash, salt: actualSalt };
}

export function verifyPassword(password: string, hash: string, salt: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(derived, 'hex'), Buffer.from(hash, 'hex'));
}

export function recomputeReadiness(user: StudentProfile): {
  readiness: ReadinessBreakdown;
  weakAreas: AptitudeCategory[];
} {
  // 1. Aptitude score (weighted by accuracy + experience bonus)
  let aptitude = 0;
  const topicTotals: Record<AptitudeCategory, { attempted: number; correct: number }> = {
    Quantitative: { attempted: 0, correct: 0 },
    Logical: { attempted: 0, correct: 0 },
    Verbal: { attempted: 0, correct: 0 },
  };

  if (user.aptitudeHistory.length > 0) {
    let sumPercent = 0;
    for (const attempt of user.aptitudeHistory) {
      sumPercent += attempt.scorePercent;
      for (const topic of attempt.topicBreakdown) {
        if (topicTotals[topic.category]) {
          topicTotals[topic.category].attempted += topic.attempted;
          topicTotals[topic.category].correct += topic.correct;
        }
      }
    }
    const avg = sumPercent / user.aptitudeHistory.length;
    const practiceBonus = Math.min(10, user.aptitudeHistory.length * 2.5);
    aptitude = Math.min(100, Math.round(avg * 0.9 + practiceBonus));
  }

  const weakAreas: AptitudeCategory[] = [];
  (['Quantitative', 'Logical', 'Verbal'] as AptitudeCategory[]).forEach((cat) => {
    const t = topicTotals[cat];
    if (t.attempted > 0) {
      const acc = (t.correct / t.attempted) * 100;
      if (acc < 68) weakAreas.push(cat);
    }
  });

  // 2. Resume score (latest AI analysis or Resume Builder completeness)
  let resume = 0;
  if (user.resumeAnalyses.length > 0) {
    resume = Math.round(user.resumeAnalyses[0].overallScore);
  } else {
    let builderScore = 20;
    if (user.resumeDraft.summary.trim().length > 40) builderScore += 15;
    if (user.resumeDraft.education.length > 0) builderScore += 15;
    if (user.resumeDraft.experience.length > 0) builderScore += 20;
    if (user.resumeDraft.projects.length > 0) builderScore += 15;
    if (user.resumeDraft.skills.length >= 4) builderScore += 15;
    resume = Math.min(85, builderScore);
  }

  // 3. Mock Interview score
  let interview = 0;
  if (user.interviewHistory.length > 0) {
    const avgInterview =
      user.interviewHistory.reduce((acc, item) => acc + item.score, 0) /
      user.interviewHistory.length;
    const sessionBonus = Math.min(10, user.interviewHistory.length * 3);
    interview = Math.min(100, Math.round(avgInterview * 0.9 + sessionBonus));
  }

  // 4. Skills & Challenges score
  const resourcePoints = Math.min(60, user.completedResourceIds.length * 10);
  const skillPoints = Math.min(25, user.skills.length * 3);
  const challengePoints = Math.min(15, user.completedChallengeIds.length * 5);
  const skills = Math.min(100, resourcePoints + skillPoints + challengePoints);

  const overall = Math.round(
    aptitude * 0.3 + resume * 0.25 + interview * 0.25 + skills * 0.2
  );

  return {
    readiness: {
      overall,
      aptitude,
      resume,
      interview,
      skills,
    },
    weakAreas,
  };
}

export function sanitizeUser(user: StoredUser): StudentProfile {
  const { passwordHash: _ph, passwordSalt: _ps, ...clean } = user;
  return clean;
}

function createSeedDatabase(): PlacePrepDatabase {
  const studentCreds = hashPassword('student123');
  const adminCreds = hashPassword('admin123');
  const peerCreds = hashPassword('campus2026');

  const ananyaHistory: AptitudeAttempt[] = [
    {
      id: 'att-1',
      userId: 'stu-ananya',
      category: 'Mixed',
      totalQuestions: 10,
      correctCount: 7,
      scorePercent: 70,
      timeTakenSeconds: 412,
      topicBreakdown: [
        { category: 'Quantitative', attempted: 4, correct: 3, accuracy: 75 },
        { category: 'Logical', attempted: 3, correct: 1, accuracy: 33 },
        { category: 'Verbal', attempted: 3, correct: 3, accuracy: 100 },
      ],
      createdAt: '2026-12-01T14:20:00.000Z',
    },
    {
      id: 'att-2',
      userId: 'stu-ananya',
      category: 'Mixed',
      totalQuestions: 12,
      correctCount: 9,
      scorePercent: 75,
      timeTakenSeconds: 498,
      topicBreakdown: [
        { category: 'Quantitative', attempted: 4, correct: 4, accuracy: 100 },
        { category: 'Logical', attempted: 4, correct: 2, accuracy: 50 },
        { category: 'Verbal', attempted: 4, correct: 3, accuracy: 75 },
      ],
      createdAt: '2026-12-05T10:15:00.000Z',
    },
  ];

  const ananyaBase: StoredUser = {
    id: 'stu-ananya',
    name: 'Ananya Sharma',
    email: 'ananya.sharma@campus.edu',
    role: 'student',
    avatarUrl: '/src/assets/images/avatar_student_lead_1796705789705.jpg',
    branch: 'Computer Science & Engineering',
    graduationYear: 2027,
    cgpa: 8.74,
    targetRole: 'Full-Stack Software Engineer',
    college: 'National Institute of Technology',
    phone: '+91 98765 43210',
    linkedin: 'linkedin.com/in/ananya-sharma-dev',
    github: 'github.com/ananyasharma',
    skills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'Data Structures', 'System Design'],
    completedResourceIds: ['res-1', 'res-2', 'res-7'],
    completedChallengeIds: ['chal-prev-1'],
    appliedDriveIds: ['drv-atlassian', 'drv-razorpay'],
    streakDays: 6,
    readiness: { overall: 0, aptitude: 0, resume: 0, interview: 0, skills: 0 },
    aptitudeHistory: ananyaHistory,
    resumeAnalyses: [
      {
        id: 'ra-1',
        fileName: 'Ananya_Sharma_SDE_Resume.pdf',
        targetRole: 'Full-Stack Software Engineer',
        overallScore: 81,
        atsCompatibility: 84,
        extractedSkills: ['React', 'TypeScript', 'Node.js', 'SQL', 'REST APIs', 'Git'],
        missingSections: ['Quantified System Latency Metrics', 'Open Source / Leadership Impact'],
        strengths: [
          'Clear project hierarchy with modern TypeScript stack',
          'Strong academic CGPA prominently placed in header',
          'Relevant summer internship experience at a SaaS startup',
        ],
        improvements: [
          {
            section: 'Experience',
            priority: 'High',
            suggestion: 'Add measurable latency or throughput gains (e.g. reduced API p95 response by 38%).',
          },
          {
            section: 'Projects',
            priority: 'Medium',
            suggestion: 'Include automated test coverage and deployment links for your distributed queue project.',
          },
        ],
        roleMatchSummary:
          'Strong alignment with Full-Stack SDE roles; sharpening quantified impact metrics will boost shortlisting rate for tier-1 product companies.',
        createdAt: '2026-12-04T09:30:00.000Z',
      },
    ],
    interviewHistory: [
      {
        id: 'int-1',
        questionId: 'iq-tech-1',
        question: 'Explain how database indexing works and when an index can hurt write performance.',
        category: 'Technical',
        company: 'Razorpay',
        answer:
          'Indexes use B-Tree structures to speed up SELECT lookups from O(n) to O(log n), though every INSERT/UPDATE must update the index pages too.',
        score: 82,
        clarityScore: 86,
        technicalDepthScore: 80,
        structureScore: 80,
        strengths: ['Correctly identified B-Tree time complexity improvement', 'Mentioned write amplification trade-off'],
        improvements: ['Discuss composite index column ordering and covering indexes'],
        idealAnswerOutline:
          'Start with B-Tree/Hash index mechanics -> explain read vs write trade-off -> give a concrete production example.',
        coachingNote: 'Solid foundational answer. Adding composite index selectivity examples will make it senior-grade.',
        createdAt: '2026-12-05T16:40:00.000Z',
      },
    ],
    weakAreas: ['Logical'],
    roadmap: null,
    resumeDraft: {
      template: 'modern',
      fullName: 'Ananya Sharma',
      email: 'ananya.sharma@campus.edu',
      phone: '+91 98765 43210',
      location: 'Bengaluru, India',
      linkedin: 'linkedin.com/in/ananya-sharma-dev',
      github: 'github.com/ananyasharma',
      headline: 'B.Tech CSE · Full-Stack Software Engineer Candidate',
      summary:
        'Final-year Computer Science undergraduate with production internship experience building resilient React and Node.js applications, backed by strong fundamentals in algorithms and relational databases.',
      education: [
        {
          institution: 'National Institute of Technology',
          degree: 'B.Tech in Computer Science & Engineering',
          duration: '2023 – 2027',
          score: '8.74 / 10.0 CGPA',
        },
      ],
      experience: [
        {
          role: 'Software Engineering Intern',
          company: 'CloudScale Systems',
          duration: 'May 2026 – Jul 2026',
          highlights: [
            'Built real-time telemetry filters in React and TypeScript serving 12,000+ daily active engineers.',
            'Optimized PostgreSQL reporting queries with composite indexes, reducing p95 latency by 38%.',
          ],
        },
      ],
      projects: [
        {
          name: 'CampusPulse Event Mesh',
          techStack: 'TypeScript, Express, WebSockets, Redis',
          link: 'github.com/ananyasharma/campuspulse',
          highlights: [
            'Architected low-latency registration queues handling 1,500 concurrent student check-ins.',
            'Implemented automated load testing and structured audit logging.',
          ],
        },
      ],
      skills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'Python', 'Docker', 'Git', 'System Design'],
      achievements: [
        'Finalist, Smart Campus Hackathon 2025 (Top 5 of 180 teams)',
        'Solved 380+ algorithmic challenges across LeetCode and Codeforces',
      ],
    },
    createdAt: '2026-11-15T08:00:00.000Z',
    passwordHash: studentCreds.hash,
    passwordSalt: studentCreds.salt,
  };

  const ananyaComputed = recomputeReadiness(ananyaBase);
  ananyaBase.readiness = ananyaComputed.readiness;
  ananyaBase.weakAreas = ananyaComputed.weakAreas;

  const peerStudents: StoredUser[] = [
    {
      ...ananyaBase,
      id: 'stu-rohan',
      name: 'Rohan Verma',
      email: 'rohan.verma@campus.edu',
      avatarUrl: undefined,
      branch: 'Information Technology',
      cgpa: 8.42,
      targetRole: 'Backend & Cloud Engineer',
      skills: ['Go', 'Java', 'Docker', 'Kubernetes', 'PostgreSQL'],
      completedResourceIds: ['res-1', 'res-8'],
      appliedDriveIds: ['drv-google', 'drv-microsoft'],
      streakDays: 9,
      readiness: { overall: 78, aptitude: 82, resume: 76, interview: 79, skills: 74 },
      weakAreas: ['Verbal'],
      passwordHash: peerCreds.hash,
      passwordSalt: peerCreds.salt,
    },
    {
      ...ananyaBase,
      id: 'stu-priya',
      name: 'Priya Nair',
      email: 'priya.nair@campus.edu',
      avatarUrl: undefined,
      branch: 'Computer Science & Engineering',
      cgpa: 9.18,
      targetRole: 'Data Scientist & ML Engineer',
      skills: ['Python', 'PyTorch', 'SQL', 'Statistics', 'Scikit-Learn'],
      completedResourceIds: ['res-4', 'res-5', 'res-6', 'res-7'],
      appliedDriveIds: ['drv-google', 'drv-goldman', 'drv-adobe'],
      streakDays: 14,
      readiness: { overall: 88, aptitude: 91, resume: 86, interview: 85, skills: 90 },
      weakAreas: [],
      passwordHash: peerCreds.hash,
      passwordSalt: peerCreds.salt,
    },
    {
      ...ananyaBase,
      id: 'stu-kabir',
      name: 'Kabir Malhotra',
      email: 'kabir.malhotra@campus.edu',
      avatarUrl: undefined,
      branch: 'Electronics & Communication',
      cgpa: 7.65,
      targetRole: 'Software Development Engineer',
      skills: ['C++', 'Python', 'SQL'],
      completedResourceIds: ['res-1'],
      appliedDriveIds: ['drv-flipkart'],
      streakDays: 2,
      readiness: { overall: 54, aptitude: 58, resume: 52, interview: 48, skills: 58 },
      weakAreas: ['Quantitative', 'Logical'],
      passwordHash: peerCreds.hash,
      passwordSalt: peerCreds.salt,
    },
    {
      ...ananyaBase,
      id: 'stu-sneha',
      name: 'Sneha Iyer',
      email: 'sneha.iyer@campus.edu',
      avatarUrl: undefined,
      branch: 'Computer Science & Engineering',
      cgpa: 8.95,
      targetRole: 'Product & Analytics Engineer',
      skills: ['SQL', 'React', 'Product Metrics', 'Python', 'Figma'],
      completedResourceIds: ['res-2', 'res-10', 'res-11'],
      appliedDriveIds: ['drv-atlassian', 'drv-zomato'],
      streakDays: 11,
      readiness: { overall: 81, aptitude: 79, resume: 84, interview: 83, skills: 78 },
      weakAreas: ['Quantitative'],
      passwordHash: peerCreds.hash,
      passwordSalt: peerCreds.salt,
    },
    {
      ...ananyaBase,
      id: 'stu-aditya',
      name: 'Aditya Kulkarni',
      email: 'aditya.kulkarni@campus.edu',
      avatarUrl: undefined,
      branch: 'Mechanical Engineering',
      cgpa: 7.9,
      targetRole: 'Business & Data Analyst',
      skills: ['SQL', 'Excel', 'Python', 'Tableau'],
      completedResourceIds: ['res-4', 'res-10'],
      appliedDriveIds: ['drv-zomato', 'drv-goldman'],
      streakDays: 4,
      readiness: { overall: 65, aptitude: 68, resume: 62, interview: 64, skills: 66 },
      weakAreas: ['Verbal'],
      passwordHash: peerCreds.hash,
      passwordSalt: peerCreds.salt,
    },
  ];

  const adminUser: StoredUser = {
    ...ananyaBase,
    id: 'adm-meera',
    name: 'Dr. Meera Krishnan',
    email: 'coordinator@campus.edu',
    role: 'admin',
    avatarUrl: '/src/assets/images/avatar_coordinator_1796705792061.jpg',
    branch: 'Training & Placement Cell',
    cgpa: 10,
    targetRole: 'Placement Coordinator',
    skills: ['Campus Recruiting', 'Career Coaching', 'Industry Relations'],
    aptitudeHistory: [],
    resumeAnalyses: [],
    interviewHistory: [],
    appliedDriveIds: [],
    completedResourceIds: [],
    completedChallengeIds: [],
    weakAreas: [],
    readiness: { overall: 100, aptitude: 100, resume: 100, interview: 100, skills: 100 },
    passwordHash: adminCreds.hash,
    passwordSalt: adminCreds.salt,
  };

  const drives: PlacementDrive[] = [
    {
      id: 'drv-google',
      company: 'Google',
      role: 'Software Engineer, University Graduate',
      ctc: '32 LPA',
      location: 'Bengaluru / Hyderabad',
      workMode: 'Hybrid',
      minCgpa: 8.0,
      eligibleBranches: ['Computer Science & Engineering', 'Information Technology', 'Electronics & Communication'],
      requiredSkills: ['Data Structures', 'Algorithms', 'System Design', 'C++ / Java / TypeScript'],
      deadline: '2026-12-24',
      driveDate: '2027-01-08',
      description:
        'Design, develop, and scale core distributed services and user-facing web applications alongside Google engineering teams.',
      rounds: ['Online Coding Assessment', 'Technical Round 1 (DSA)', 'Technical Round 2 (System Design)', 'Googleyness & Leadership'],
      applicantsCount: 142,
    },
    {
      id: 'drv-microsoft',
      company: 'Microsoft',
      role: 'Software Development Engineer',
      ctc: '28 LPA',
      location: 'Hyderabad',
      workMode: 'Hybrid',
      minCgpa: 7.5,
      eligibleBranches: ['Computer Science & Engineering', 'Information Technology', 'Electronics & Communication'],
      requiredSkills: ['TypeScript', 'C# / Java', 'Cloud Architecture', 'Problem Solving'],
      deadline: '2026-12-20',
      driveDate: '2027-01-04',
      description:
        'Work on Azure cloud infrastructure, developer tooling, or Microsoft 365 collaboration experiences with global engineering mentorship.',
      rounds: ['Codility OA', 'DSA & Design Interview', 'Hiring Manager Round'],
      applicantsCount: 168,
    },
    {
      id: 'drv-atlassian',
      company: 'Atlassian',
      role: 'Full-Stack Software Engineer',
      ctc: '30 LPA',
      location: 'Bengaluru',
      workMode: 'Remote',
      minCgpa: 7.5,
      eligibleBranches: ['Computer Science & Engineering', 'Information Technology'],
      requiredSkills: ['React', 'TypeScript', 'Node.js', 'REST APIs', 'SQL'],
      deadline: '2026-12-18',
      driveDate: '2026-12-29',
      description:
        'Build modular collaboration features across Jira and Confluence with emphasis on clean API contracts and frontend performance.',
      rounds: ['HackerRank Assessment', 'Code Design & Refactoring', 'System Architecture', 'Values Interview'],
      applicantsCount: 119,
    },
    {
      id: 'drv-razorpay',
      company: 'Razorpay',
      role: 'Associate Software Engineer',
      ctc: '21 LPA',
      location: 'Bengaluru',
      workMode: 'Hybrid',
      minCgpa: 7.0,
      eligibleBranches: ['Computer Science & Engineering', 'Information Technology', 'Electronics & Communication'],
      requiredSkills: ['Node.js', 'PostgreSQL', 'Distributed Systems', 'React'],
      deadline: '2026-12-16',
      driveDate: '2026-12-22',
      description:
        'Engineer high-throughput payment gateways, ledger verification pipelines, and merchant analytics dashboards.',
      rounds: ['Aptitude + Coding OA', 'Machine Coding Round', 'Backend Deep Dive', 'HR Discussion'],
      applicantsCount: 204,
    },
    {
      id: 'drv-goldman',
      company: 'Goldman Sachs',
      role: 'Engineering Analyst',
      ctc: '24 LPA',
      location: 'Bengaluru / Mumbai',
      workMode: 'On-site',
      minCgpa: 8.0,
      eligibleBranches: ['Computer Science & Engineering', 'Information Technology', 'Electronics & Communication', 'Mechanical Engineering'],
      requiredSkills: ['Java', 'Python', 'Quantitative Aptitude', 'SQL'],
      deadline: '2026-12-28',
      driveDate: '2027-01-14',
      description:
        'Develop low-latency trading risk analytics and enterprise financial platforms in global engineering squads.',
      rounds: ['Quant + Coding OA', 'Technical Panel 1', 'Technical Panel 2', 'VP Leadership Round'],
      applicantsCount: 185,
    },
    {
      id: 'drv-adobe',
      company: 'Adobe',
      role: 'Member of Technical Staff - 1',
      ctc: '26 LPA',
      location: 'Noida / Bengaluru',
      workMode: 'Hybrid',
      minCgpa: 8.0,
      eligibleBranches: ['Computer Science & Engineering', 'Information Technology'],
      requiredSkills: ['C++', 'JavaScript', 'Operating Systems', 'Computer Graphics / Web'],
      deadline: '2026-12-30',
      driveDate: '2027-01-19',
      description:
        'Contribute to Creative Cloud web editors, AI-assisted media pipelines, and high-performance browser rendering.',
      rounds: ['Aptitude + CS Fundamentals OA', '2x Technical Interviews', 'Director Round'],
      applicantsCount: 132,
    },
    {
      id: 'drv-flipkart',
      company: 'Flipkart',
      role: 'SDE - 1',
      ctc: '22 LPA',
      location: 'Bengaluru',
      workMode: 'On-site',
      minCgpa: 7.0,
      eligibleBranches: ['Computer Science & Engineering', 'Information Technology', 'Electronics & Communication'],
      requiredSkills: ['Java', 'Data Structures', 'Microservices', 'DBMS'],
      deadline: '2026-12-26',
      driveDate: '2027-01-11',
      description:
        'Build scalable e-commerce supply chain, search ranking, and checkout services handling festive peak traffic.',
      rounds: ['Coding Test', 'Problem Solving & DSA', 'Machine Coding', 'Hiring Manager'],
      applicantsCount: 230,
    },
    {
      id: 'drv-zomato',
      company: 'Zomato',
      role: 'Product & Analytics Engineer',
      ctc: '18 LPA',
      location: 'Gurugram',
      workMode: 'On-site',
      minCgpa: 6.8,
      eligibleBranches: ['Computer Science & Engineering', 'Information Technology', 'Mechanical Engineering', 'Electronics & Communication'],
      requiredSkills: ['SQL', 'Python', 'Product Metrics', 'React'],
      deadline: '2026-12-21',
      driveDate: '2027-01-05',
      description:
        'Partner with product managers to build real-time delivery ETA models, growth experiments, and merchant tooling.',
      rounds: ['Analytics Case + SQL Test', 'Product Sense & Tech', 'Founder / Leadership Chat'],
      applicantsCount: 157,
    },
  ];

  const questions: AptitudeQuestion[] = [
    // Quantitative (8)
    {
      id: 'q-quant-1',
      category: 'Quantitative',
      topic: 'Time & Work',
      difficulty: 'Medium',
      question: 'A and B can complete a module in 12 days, B and C in 15 days, and C and A in 20 days. In how many days can A alone complete the module?',
      options: ['24 days', '30 days', '36 days', '40 days'],
      correctIndex: 1,
      explanation: '2(A+B+C) = 1/12 + 1/15 + 1/20 = 12/60 = 1/5, so A+B+C = 1/10. Subtracting B+C (1/15): A = 1/10 - 1/15 = 1/30, hence 30 days.',
    },
    {
      id: 'q-quant-2',
      category: 'Quantitative',
      topic: 'Probability',
      difficulty: 'Medium',
      question: 'Two fair dice are thrown simultaneously. What is the probability that the sum of numbers on both dice is a prime number?',
      options: ['5/12', '7/18', '1/2', '5/18'],
      correctIndex: 0,
      explanation: 'Prime sums possible: 2 (1 way), 3 (2 ways), 5 (4 ways), 7 (6 ways), 11 (2 ways). Total favorable = 1+2+4+6+2 = 15 out of 36 = 5/12.',
    },
    {
      id: 'q-quant-3',
      category: 'Quantitative',
      topic: 'Percentages',
      difficulty: 'Easy',
      question: 'A server upgrade increases throughput by 25% in Q1 and another 20% in Q2. What is the overall percentage increase in throughput?',
      options: ['45%', '48%', '50%', '55%'],
      correctIndex: 2,
      explanation: 'Successive percentage increase: 25 + 20 + (25×20)/100 = 45 + 5 = 50%.',
    },
    {
      id: 'q-quant-4',
      category: 'Quantitative',
      topic: 'Permutations & Combinations',
      difficulty: 'Hard',
      question: 'In how many ways can 5 engineers and 3 designers sit in a row such that no two designers sit next to each other?',
      options: ['14,400', '10,800', '7,200', '21,600'],
      correctIndex: 0,
      explanation: 'Arrange 5 engineers in 5! = 120 ways, creating 6 gaps. Choose 3 gaps and arrange 3 designers: P(6,3) = 6×5×4 = 120. Total = 120 × 120 = 14,400.',
    },
    {
      id: 'q-quant-5',
      category: 'Quantitative',
      topic: 'Speed, Time & Distance',
      difficulty: 'Medium',
      question: 'A train 180 meters long crosses a platform 220 meters long in 20 seconds. What is the speed of the train in km/h?',
      options: ['64 km/h', '72 km/h', '80 km/h', '68 km/h'],
      correctIndex: 1,
      explanation: 'Total distance = 180 + 220 = 400 m. Speed = 400/20 = 20 m/s. Converting to km/h: 20 × 18/5 = 72 km/h.',
    },
    {
      id: 'q-quant-6',
      category: 'Quantitative',
      topic: 'Profit & Loss',
      difficulty: 'Easy',
      question: 'An item is marked 40% above cost price and sold at a discount of 20%. What is the net profit percentage?',
      options: ['12%', '16%', '20%', '10%'],
      correctIndex: 0,
      explanation: 'Let CP = 100. Marked price = 140. Selling price = 140 × 0.8 = 112. Net profit = 12%.',
    },
    {
      id: 'q-quant-7',
      category: 'Quantitative',
      topic: 'Ratio & Mixtures',
      difficulty: 'Medium',
      question: 'A 60-liter solution contains acid and water in the ratio 2:1. How many liters of water must be added to make the ratio 1:2?',
      options: ['40 liters', '50 liters', '60 liters', '75 liters'],
      correctIndex: 2,
      explanation: 'Initial acid = 40 L, water = 20 L. To make acid:water = 1:2, water must be 80 L. Add 80 - 20 = 60 liters.',
    },
    {
      id: 'q-quant-8',
      category: 'Quantitative',
      topic: 'Number System',
      difficulty: 'Hard',
      question: 'What is the remainder when 7^102 is divided by 5?',
      options: ['1', '2', '3', '4'],
      correctIndex: 3,
      explanation: '7 ≡ 2 (mod 5). Powers of 2 mod 5 cycle with length 4: 2, 4, 3, 1. Since 102 = 4×25 + 2, 2^102 ≡ 2^2 = 4 (mod 5).',
    },
    // Logical Reasoning (8)
    {
      id: 'q-log-1',
      category: 'Logical',
      topic: 'Syllogisms',
      difficulty: 'Medium',
      question: 'Statements: All compilers are parsers. Some parsers are linters. Conclusions: (I) Some compilers are linters. (II) Some parsers are compilers.',
      options: ['Only I follows', 'Only II follows', 'Both I and II follow', 'Neither follows'],
      correctIndex: 1,
      explanation: 'Since all compilers are parsers, some parsers are definitely compilers (II follows). Compilers and linters need not overlap (I does not follow).',
    },
    {
      id: 'q-log-2',
      category: 'Logical',
      topic: 'Number Series',
      difficulty: 'Easy',
      question: 'Find the missing number in the series: 3, 7, 15, 31, 63, ?',
      options: ['125', '127', '129', '131'],
      correctIndex: 1,
      explanation: 'Each term is double the previous plus 1: 63 × 2 + 1 = 127.',
    },
    {
      id: 'q-log-3',
      category: 'Logical',
      topic: 'Seating Arrangement',
      difficulty: 'Hard',
      question: 'Six candidates P, Q, R, S, T, U sit around a circular table facing center. P is opposite R. Q is immediately right of P. T is between R and Q. Who sits immediately left of P?',
      options: ['S or U', 'T', 'R', 'Q'],
      correctIndex: 0,
      explanation: 'Clockwise: P -> Q -> T -> R. The remaining two seats between R and P are occupied by S and U, so either S or U sits immediately left of P.',
    },
    {
      id: 'q-log-4',
      category: 'Logical',
      topic: 'Coding-Decoding',
      difficulty: 'Easy',
      question: 'If in a code language, CLOUD is written as DMPVE, how is STACK written?',
      options: ['TUBDL', 'TUBCL', 'TUBDK', 'SVCEM'],
      correctIndex: 0,
      explanation: 'Each letter shifts +1 in the alphabet: S->T, T->U, A->B, C->D, K->L => TUBDL.',
    },
    {
      id: 'q-log-5',
      category: 'Logical',
      topic: 'Blood Relations',
      difficulty: 'Medium',
      question: 'Pointing to a photograph, Rohan said, "She is the daughter of the only son of my grandfather." How is the person in the photograph related to Rohan?',
      options: ['Mother', 'Cousin', 'Sister', 'Aunt'],
      correctIndex: 2,
      explanation: 'The only son of Rohan’s grandfather is Rohan’s father. The daughter of Rohan’s father is Rohan’s sister.',
    },
    {
      id: 'q-log-6',
      category: 'Logical',
      topic: 'Data Sufficiency',
      difficulty: 'Hard',
      question: 'Is integer X divisible by 6? Statement 1: X is divisible by 3. Statement 2: X^2 is even.',
      options: [
        'Statement 1 alone is sufficient',
        'Statement 2 alone is sufficient',
        'Both statements together are sufficient',
        'Neither statement is sufficient',
      ],
      correctIndex: 2,
      explanation: 'If X^2 is even and X is an integer, X must be even (divisible by 2). Combined with divisibility by 3, X is divisible by 6.',
    },
    {
      id: 'q-log-7',
      category: 'Logical',
      topic: 'Direction Sense',
      difficulty: 'Easy',
      question: 'Meera walks 6 km North, turns right and walks 8 km, then turns right and walks 6 km. How far is she from the starting point?',
      options: ['6 km', '8 km', '10 km', '14 km'],
      correctIndex: 1,
      explanation: '6 km North and 6 km South cancel vertically, leaving 8 km East of the starting point.',
    },
    {
      id: 'q-log-8',
      category: 'Logical',
      topic: 'Deduction',
      difficulty: 'Medium',
      question: 'In a cohort, every student who clears Round 2 receives an internship offer. Dev did not receive an internship offer. Which must be true?',
      options: [
        'Dev did not appear for Round 1',
        'Dev did not clear Round 2',
        'Dev cleared Round 2 late',
        'No one received an offer',
      ],
      correctIndex: 1,
      explanation: 'By contrapositive (P => Q implies ~Q => ~P), not receiving an offer guarantees Dev did not clear Round 2.',
    },
    // Verbal Ability (8)
    {
      id: 'q-verb-1',
      category: 'Verbal',
      topic: 'Grammar & Usage',
      difficulty: 'Easy',
      question: 'Choose the grammatically correct sentence:',
      options: [
        'Neither the engineering lead nor the interns was aware of the outage.',
        'Neither the engineering lead nor the interns were aware of the outage.',
        'Neither the engineering lead or the interns were aware of the outage.',
        'Neither the engineering lead nor the interns is aware of the outage.',
      ],
      correctIndex: 1,
      explanation: 'With "neither ... nor", the verb agrees with the nearer subject ("interns" is plural, so "were").',
    },
    {
      id: 'q-verb-2',
      category: 'Verbal',
      topic: 'Vocabulary',
      difficulty: 'Medium',
      question: 'Select the word closest in meaning to "PRAGMATIC":',
      options: ['Idealistic', 'Practical', 'Ambiguous', 'Redundant'],
      correctIndex: 1,
      explanation: 'Pragmatic means dealing with things sensibly and realistically in a practical way.',
    },
    {
      id: 'q-verb-3',
      category: 'Verbal',
      topic: 'Sentence Improvement',
      difficulty: 'Medium',
      question: 'Scarcely had the deployment finished ______ the monitoring alerts triggered.',
      options: ['than', 'when', 'while', 'then'],
      correctIndex: 1,
      explanation: 'The correlative conjunction pair is "Scarcely ... when" (or "No sooner ... than").',
    },
    {
      id: 'q-verb-4',
      category: 'Verbal',
      topic: 'Reading Comprehension',
      difficulty: 'Medium',
      question: '"Modular APIs decouple release cycles, letting product teams ship updates independently without coordinating monolithic freezes." What is the primary benefit described?',
      options: [
        'Eliminating all testing requirements',
        'Independent and faster deployment cadence',
        'Reducing server hardware costs to zero',
        'Replacing product managers with automation',
      ],
      correctIndex: 1,
      explanation: 'The passage directly links decoupled release cycles to teams shipping updates independently.',
    },
    {
      id: 'q-verb-5',
      category: 'Verbal',
      topic: 'Antonyms',
      difficulty: 'Easy',
      question: 'Choose the antonym of "CONCISE":',
      options: ['Brief', 'Succinct', 'Verbose', 'Lucid'],
      correctIndex: 2,
      explanation: 'Concise means brief and clear; verbose means using more words than needed.',
    },
    {
      id: 'q-verb-6',
      category: 'Verbal',
      topic: 'Para-Jumbles',
      difficulty: 'Hard',
      question: 'Order the sentences logically: P. Consequently, latency dropped by 40%. Q. The team profiled slow database joins. R. They introduced a Redis read-through cache. S. Checkout pages felt sluggish under load.',
      options: ['S-Q-R-P', 'Q-S-R-P', 'S-R-Q-P', 'R-Q-S-P'],
      correctIndex: 0,
      explanation: 'Problem (S) -> Diagnosis (Q) -> Solution (R) -> Outcome (P).',
    },
    {
      id: 'q-verb-7',
      category: 'Verbal',
      topic: 'Prepositions',
      difficulty: 'Easy',
      question: 'The architecture review board insisted ______ conducting a security audit before launch.',
      options: ['for', 'on', 'with', 'at'],
      correctIndex: 1,
      explanation: 'The verb "insist" takes the preposition "on" followed by a gerund.',
    },
    {
      id: 'q-verb-8',
      category: 'Verbal',
      topic: 'Critical Reasoning',
      difficulty: 'Hard',
      question: 'Company X replaced manual code reviews with an automated linter and saw bug reports fall 20%. Which assumption is necessary to credit the linter?',
      options: [
        'Developers wrote fewer lines of code overall',
        'No other major QA or testing changes occurred simultaneously',
        'All bugs were syntax errors',
        'Manual reviewers were promoted',
      ],
      correctIndex: 1,
      explanation: 'To attribute the reduction to the linter, confounding simultaneous QA improvements must be ruled out.',
    },
  ];

  const interviews: InterviewQuestion[] = [
    {
      id: 'iq-tech-1',
      category: 'Technical',
      company: 'Razorpay',
      roleFocus: 'Backend & Full-Stack',
      difficulty: 'Medium',
      question: 'Explain how database indexing works and when an index can hurt write performance.',
      sampleAnswer:
        'Database indexes typically use balanced B-Tree structures that map indexed column keys to row pointers, reducing lookup complexity from O(N) full-table scans to O(log N). However, every INSERT, UPDATE, or DELETE on indexed columns must also rebalance the B-Tree and write additional index pages, increasing write latency and storage overhead. On write-heavy audit logs, minimizing secondary indexes keeps throughput high.',
      keyPoints: ['B-Tree logarithmic lookup vs full table scan', 'Write amplification on INSERT/UPDATE/DELETE', 'Composite index leftmost-prefix rule'],
    },
    {
      id: 'iq-tech-2',
      category: 'Technical',
      company: 'Atlassian',
      roleFocus: 'Frontend & React',
      difficulty: 'Medium',
      question: 'How would you diagnose and fix unnecessary re-renders in a large React analytics dashboard?',
      sampleAnswer:
        'First, profile with React DevTools Flamegraph to isolate which state updates trigger broad subtree renders. Next, colocate transient state near leaf components, split context providers into state and dispatch contexts, memoize expensive chart transformations with useMemo, and virtualize long tables rather than rendering thousands of DOM nodes.',
      keyPoints: ['React DevTools Profiler measurement first', 'State colocation & context splitting', 'Memoization & list virtualization'],
    },
    {
      id: 'iq-tech-3',
      category: 'Technical',
      roleFocus: 'Systems & Core CS',
      difficulty: 'Hard',
      question: 'What happens inside the OS and browser from the moment you type a URL until the page renders?',
      sampleAnswer:
        'The browser checks HSTS and DNS cache (falling back to recursive DNS resolution), opens a TCP 3-way handshake and TLS 1.3 negotiation, sends an HTTP request, receives HTML, constructs the DOM and CSSOM in parallel, merges them into the Render Tree, computes layout geometry, and paints composite layers on the GPU.',
      keyPoints: ['DNS resolution & caching', 'TCP + TLS handshake', 'DOM/CSSOM -> Render Tree -> Layout -> Paint'],
    },
    {
      id: 'iq-tech-4',
      category: 'Technical',
      roleFocus: 'Algorithms & DSA',
      difficulty: 'Medium',
      question: 'Compare HashMap vs TreeMap (Balanced BST) and describe a real engineering scenario for each.',
      sampleAnswer:
        'HashMap offers average O(1) lookup and insertion with unordered keys, ideal for caching user sessions or deduplicating events. TreeMap guarantees O(log N) operations while maintaining sorted key order, making it ideal for range queries like fetching logs between two timestamps or implementing consistent hashing rings.',
      keyPoints: ['O(1) average vs O(log N) worst-case', 'Ordering & range queries', 'Concrete real-world example'],
    },
    {
      id: 'iq-hr-1',
      category: 'HR',
      roleFocus: 'Behavioral & Teamwork',
      difficulty: 'Easy',
      question: 'Tell me about a time you disagreed with a teammate on a technical decision. How did you resolve it?',
      sampleAnswer:
        'During our hackathon backend build, my teammate wanted NoSQL for relational booking data while I favored PostgreSQL. Instead of debating abstractly, I built a 30-minute schema comparison mapping our transaction invariants and foreign-key queries. Seeing the concurrency risks, we aligned on PostgreSQL and shipped ahead of schedule.',
      keyPoints: ['Use STAR structure (Situation, Task, Action, Result)', 'Objective criteria over ego', 'Measurable positive outcome'],
    },
    {
      id: 'iq-hr-2',
      category: 'HR',
      roleFocus: 'Self-Awareness',
      difficulty: 'Easy',
      question: 'Walk me through a project you are proud of and one architectural trade-off you would change today.',
      sampleAnswer:
        'Summarize the project impact clearly in 30 seconds, explain the original constraint (e.g., tight deadline), identify a concrete architectural limitation (such as polling instead of WebSockets or missing rate limits), and articulate how you would redesign it today.',
      keyPoints: ['Concise problem-solution framing', 'Honest technical reflection', 'Growth mindset'],
    },
    {
      id: 'iq-hr-3',
      category: 'HR',
      roleFocus: 'Ownership & Deadlines',
      difficulty: 'Medium',
      question: 'Describe a situation where an unexpected bug or scope change threatened a deadline.',
      sampleAnswer:
        'Explain how you triaged critical vs nice-to-have scope, communicated early with stakeholders, isolated the root cause with reproducible tests, and delivered a stable core release on time.',
      keyPoints: ['Early stakeholder communication', 'Triage & prioritization', 'Root-cause prevention'],
    },
    {
      id: 'iq-comp-google',
      category: 'Company-Specific',
      company: 'Google',
      roleFocus: 'Googleyness & Scale',
      difficulty: 'Hard',
      question: 'How would you design a rate limiter for a public campus API serving 50,000 requests per second?',
      sampleAnswer:
        'Use a distributed Token Bucket or Sliding Window Counter backed by Redis Lua scripts for atomic check-and-decrement operations. Partition keys by user/IP, replicate state asynchronously across regions with acceptable drift, and return standard 429 Retry-After headers with graceful degradation if Redis is unreachable.',
      keyPoints: ['Token bucket vs sliding window trade-offs', 'Atomic Redis Lua execution', 'Failure mode / fail-open vs fail-closed'],
    },
    {
      id: 'iq-comp-microsoft',
      category: 'Company-Specific',
      company: 'Microsoft',
      roleFocus: 'Cloud & Reliability',
      difficulty: 'Medium',
      question: 'How do you ensure backward compatibility when evolving a widely used REST API?',
      sampleAnswer:
        'Version endpoints cleanly (/v1, /v2), make only additive changes within a version (never remove or rename existing fields), validate payloads strictly on the server, publish deprecation timelines with telemetry on old-version callers, and run contract tests in CI.',
      keyPoints: ['Additive-only evolution', 'Explicit API versioning', 'Deprecation telemetry & contract testing'],
    },
    {
      id: 'iq-comp-atlassian',
      category: 'Company-Specific',
      company: 'Atlassian',
      roleFocus: 'Code Quality & Collaboration',
      difficulty: 'Medium',
      question: 'How do you structure a clean code review for a peer’s pull request that has subtle architectural flaws?',
      sampleAnswer:
        'Acknowledge what works well, separate blocking correctness/security issues from non-blocking style suggestions, explain the "why" with concrete failure scenarios, and offer to pair for 15 minutes if the refactor is complex.',
      keyPoints: ['Constructive tone & clarity', 'Blocking vs nit distinctions', 'Collaborative follow-through'],
    },
    {
      id: 'iq-comp-goldman',
      category: 'Company-Specific',
      company: 'Goldman Sachs',
      roleFocus: 'Concurrency & Precision',
      difficulty: 'Hard',
      question: 'Why should monetary calculations never use floating-point numbers, and how do you prevent race conditions in ledger transfers?',
      sampleAnswer:
        'IEEE-754 floats cannot represent base-10 fractions like 0.1 accurately, causing rounding drift. Store amounts in integer minor units (paise/cents) or fixed-point Decimal types. Prevent concurrent double-spending using database serializable transactions or pessimistic row locks ordered consistently by account ID to avoid deadlocks.',
      keyPoints: ['Integer minor units / BigDecimal', 'ACID transactions & row locking', 'Deadlock prevention via lock ordering'],
    },
    {
      id: 'iq-comp-adobe',
      category: 'Company-Specific',
      company: 'Adobe',
      roleFocus: 'CS Fundamentals & UI Performance',
      difficulty: 'Medium',
      question: 'How does garbage collection work, and how can memory leaks still occur in JavaScript or Java applications?',
      sampleAnswer:
        'Modern GCs use generational mark-and-sweep algorithms, freeing objects unreachable from GC roots. Leaks still occur when unintended references remain alive—such as detached DOM nodes, uncleaned event listeners, growing in-memory caches without eviction, or closures capturing large buffers.',
      keyPoints: ['Reachability from GC roots', 'Detached listeners / unbounded caches', 'Heap snapshot profiling'],
    },
  ];

  const resources: LearningResource[] = [
    {
      id: 'res-1',
      track: 'Full-Stack Engineering',
      title: 'Striver A2Z DSA & Interview Patterns',
      provider: 'TakeUForward',
      type: 'Practice Sheet',
      duration: '45 hrs',
      skillsCovered: ['Data Structures', 'Algorithms', 'Dynamic Programming'],
      url: 'https://takeuforward.org/strivers-a2z-dsa-course/strivers-a2z-dsa-course-sheet-2',
      description: 'Structured 450-problem roadmap from arrays and sliding windows to graphs and dynamic programming.',
    },
    {
      id: 'res-2',
      track: 'Full-Stack Engineering',
      title: 'TypeScript & Modern React Architecture',
      provider: 'React Docs & TypeScript Handbook',
      type: 'Documentation',
      duration: '14 hrs',
      skillsCovered: ['TypeScript', 'React', 'State Architecture'],
      url: 'https://react.dev/learn',
      description: 'Master component composition, strict typing, accessibility, and render performance optimization.',
    },
    {
      id: 'res-3',
      track: 'Full-Stack Engineering',
      title: 'Production Node.js & REST API Design',
      provider: 'roadmap.sh',
      type: 'Project Guide',
      duration: '18 hrs',
      skillsCovered: ['Node.js', 'Express', 'Authentication', 'REST APIs'],
      url: 'https://roadmap.sh/backend',
      description: 'Build rate-limited, validated Express services with structured error handling and clean auth middleware.',
    },
    {
      id: 'res-4',
      track: 'Data & ML',
      title: 'SQL Mastery for Analytics & Interviews',
      provider: 'Mode SQL Tutorial',
      type: 'Practice Sheet',
      duration: '12 hrs',
      skillsCovered: ['SQL', 'PostgreSQL', 'Window Functions'],
      url: 'https://mode.com/sql-tutorial/',
      description: 'Deep dive into joins, CTEs, window functions, and query optimization tested by product & fintech firms.',
    },
    {
      id: 'res-5',
      track: 'Data & ML',
      title: 'Applied Machine Learning Foundations',
      provider: 'fast.ai / Scikit-Learn',
      type: 'Course',
      duration: '24 hrs',
      skillsCovered: ['Python', 'Scikit-Learn', 'Feature Engineering'],
      url: 'https://course.fast.ai/',
      description: 'End-to-end model evaluation, cross-validation, gradient boosting, and avoiding data leakage.',
    },
    {
      id: 'res-6',
      track: 'Data & ML',
      title: 'Statistics & Probability for Data Science',
      provider: 'Khan Academy / StatQuest',
      type: 'Course',
      duration: '15 hrs',
      skillsCovered: ['Statistics', 'Probability', 'A/B Testing'],
      url: 'https://statquest.org/',
      description: 'Hypothesis testing, p-values, Bayesian intuition, and experiment sizing for analytics interviews.',
    },
    {
      id: 'res-7',
      track: 'Core CS & Systems',
      title: 'System Design Primer for Campus Interviews',
      provider: 'GitHub Open Curriculum',
      type: 'Documentation',
      duration: '20 hrs',
      skillsCovered: ['System Design', 'Caching', 'Load Balancing', 'Sharding'],
      url: 'https://github.com/donnemartin/system-design-primer',
      description: 'Learn caching strategies, CAP theorem, message queues, and how to walk through HLD interviews.',
    },
    {
      id: 'res-8',
      track: 'Core CS & Systems',
      title: 'Operating Systems & Concurrency Essentials',
      provider: 'OSTEP (Three Easy Pieces)',
      type: 'Documentation',
      duration: '22 hrs',
      skillsCovered: ['Operating Systems', 'Threads', 'Deadlocks', 'Virtual Memory'],
      url: 'https://pages.cs.wisc.edu/~remzi/OSTEP/',
      description: 'Processes, mutexes, semaphores, paging, and scheduling frequently asked in Adobe & Microsoft interviews.',
    },
    {
      id: 'res-9',
      track: 'Core CS & Systems',
      title: 'DBMS Internals & Normalization Lab',
      provider: 'Use The Index, Luke',
      type: 'Documentation',
      duration: '10 hrs',
      skillsCovered: ['DBMS', 'Indexing', 'ACID Transactions'],
      url: 'https://use-the-index-luke.com/',
      description: 'Understand B-Tree indexes, isolation levels, locks, and query execution plans.',
    },
    {
      id: 'res-10',
      track: 'Product & Analytics',
      title: 'Product Sense & Metrics Decomposition',
      provider: 'Reforge / Exponent Guides',
      type: 'Project Guide',
      duration: '10 hrs',
      skillsCovered: ['Product Metrics', 'Funnel Analysis', 'Root Cause Analysis'],
      url: 'https://www.tryexponent.com/guides',
      description: 'Practice structured metric debugging (e.g. diagnosing a 15% checkout conversion drop).',
    },
    {
      id: 'res-11',
      track: 'Product & Analytics',
      title: 'Quantitative & Logical Speed Drills',
      provider: 'PlacePrep Aptitude Track',
      type: 'Practice Sheet',
      duration: '12 hrs',
      skillsCovered: ['Quantitative Aptitude', 'Logical Reasoning', 'Time Management'],
      url: 'https://indiabix.com/',
      description: 'Timed drills covering permutations, syllogisms, data sufficiency, and probability shortcuts.',
    },
    {
      id: 'res-12',
      track: 'Product & Analytics',
      title: 'Behavioral STAR Storytelling Workbook',
      provider: 'Tech Interview Handbook',
      type: 'Project Guide',
      duration: '6 hrs',
      skillsCovered: ['Communication', 'STAR Method', 'Leadership'],
      url: 'https://www.techinterviewhandbook.org/behavioral-interview/',
      description: 'Prepare 6 reusable high-impact stories covering conflict resolution, ownership, and failure recovery.',
    },
  ];

  const dailyChallenges: DailyChallenge[] = [
    {
      id: 'chal-today-1',
      dateLabel: 'Today · Placement Warmup',
      title: 'Probability & Conditional Filtering',
      category: 'Quantitative',
      question:
        'In a campus drive, 60% of applicants clear the aptitude test, and 40% of those who clear aptitude also clear the coding round. If 500 students apply, how many reach the interview stage?',
      options: ['100 students', '120 students', '150 students', '200 students'],
      correctIndex: 1,
      explanation: '60% of 500 = 300 clear aptitude. 40% of 300 = 120 clear the coding round.',
    },
    {
      id: 'chal-today-2',
      dateLabel: 'Bonus Challenge',
      title: 'Logical Deduction',
      category: 'Logical',
      question:
        'A server processes tasks A, B, C, D. B runs before A. D runs after C. A runs before C. Which task MUST run last?',
      options: ['A', 'B', 'C', 'D'],
      correctIndex: 3,
      explanation: 'Order chain: B -> A -> C -> D. Therefore D must run last.',
    },
  ];

  return {
    users: [ananyaBase, ...peerStudents, adminUser],
    drives,
    questions,
    interviews,
    resources,
    dailyChallenges,
  };
}

export function loadDatabase(): PlacePrepDatabase {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const seed = createSeedDatabase();
    saveDatabase(seed);
    return seed;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf-8');
    return JSON.parse(raw) as PlacePrepDatabase;
  } catch {
    const seed = createSeedDatabase();
    saveDatabase(seed);
    return seed;
  }
}

export function saveDatabase(db: PlacePrepDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tempPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tempPath, DB_PATH);
}
