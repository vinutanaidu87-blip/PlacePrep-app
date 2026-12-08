import { GoogleGenAI, Type } from '@google/genai';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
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

export interface ResumeAnalysisOutput {
  overallScore: number;
  atsCompatibility: number;
  extractedSkills: string[];
  missingSections: string[];
  strengths: string[];
  improvements: Array<{
    section: string;
    priority: 'High' | 'Medium' | 'Low';
    suggestion: string;
  }>;
  roleMatchSummary: string;
}

const AI_MODELS = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('high demand') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT')
  );
}

function formatGeminiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: { code?: number; message?: string; status?: string } };
    if (parsed?.error?.message) {
      if (parsed.error.code === 503 || parsed.error.status === 'UNAVAILABLE') {
        return 'AI service is temporarily experiencing high demand. Please retry in a few seconds.';
      }
      if (parsed.error.code === 429 || parsed.error.status === 'RESOURCE_EXHAUSTED') {
        return 'AI rate limit reached temporarily. Please wait a moment and try again.';
      }
      return parsed.error.message;
    }
  } catch {
    // not JSON, fall through
  }
  return raw || 'AI request failed. Please try again.';
}

async function generateWithRetry(
  ai: GoogleGenAI,
  params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>
) {
  let lastError: unknown;
  for (const model of AI_MODELS) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        return await ai.models.generateContent({
          model,
          ...params,
        });
      } catch (err) {
        lastError = err;
        if (!isTransientError(err)) {
          throw new Error(formatGeminiError(err));
        }
        await new Promise((resolve) => setTimeout(resolve, 450 * (attempt + 1)));
      }
    }
  }
  throw new Error(formatGeminiError(lastError));
}

export async function analyzeResumeWithAI(params: {
  resumeText?: string;
  fileBase64?: string;
  mimeType?: string;
  fileName: string;
  targetRole: string;
}): Promise<ResumeAnalysisOutput> {
  const ai = getAiClient();

  const promptText = `You are a senior university campus placement recruiter and ATS resume reviewer.
Analyze the candidate's resume for the target role: "${params.targetRole}".
Evaluate technical skills, clarity, quantified impact metrics, project depth, education, and missing sections.
Be concrete, constructive, and specific to campus placement shortlisting standards.`;

  const contents =
    params.fileBase64 && params.mimeType
      ? {
          parts: [
            {
              inlineData: {
                mimeType: params.mimeType,
                data: params.fileBase64,
              },
            },
            { text: promptText },
          ],
        }
      : `${promptText}\n\nRESUME CONTENT (${params.fileName}):\n${params.resumeText ?? ''}`;

  const response = await generateWithRetry(ai, {
    contents,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          overallScore: { type: Type.INTEGER, description: 'Score from 0 to 100' },
          atsCompatibility: { type: Type.INTEGER, description: 'ATS readability score from 0 to 100' },
          extractedSkills: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          missingSections: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          strengths: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          improvements: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                section: { type: Type.STRING },
                priority: { type: Type.STRING, description: 'High, Medium, or Low' },
                suggestion: { type: Type.STRING },
              },
              required: ['section', 'priority', 'suggestion'],
            },
          },
          roleMatchSummary: { type: Type.STRING },
        },
        required: [
          'overallScore',
          'atsCompatibility',
          'extractedSkills',
          'missingSections',
          'strengths',
          'improvements',
          'roleMatchSummary',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as ResumeAnalysisOutput;
  return {
    overallScore: Math.max(0, Math.min(100, Math.round(parsed.overallScore ?? 70))),
    atsCompatibility: Math.max(0, Math.min(100, Math.round(parsed.atsCompatibility ?? 70))),
    extractedSkills: Array.isArray(parsed.extractedSkills) ? parsed.extractedSkills.slice(0, 20) : [],
    missingSections: Array.isArray(parsed.missingSections) ? parsed.missingSections.slice(0, 8) : [],
    strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 6) : [],
    improvements: Array.isArray(parsed.improvements)
      ? parsed.improvements.slice(0, 6).map((item) => ({
          section: item.section || 'General',
          priority: item.priority === 'High' || item.priority === 'Low' ? item.priority : 'Medium',
          suggestion: item.suggestion || '',
        }))
      : [],
    roleMatchSummary: parsed.roleMatchSummary || 'Analysis completed.',
  };
}

export interface InterviewFeedbackOutput {
  score: number;
  clarityScore: number;
  technicalDepthScore: number;
  structureScore: number;
  strengths: string[];
  improvements: string[];
  idealAnswerOutline: string;
  coachingNote: string;
}

export async function evaluateInterviewWithAI(params: {
  question: string;
  category: string;
  company?: string;
  targetRole: string;
  answer: string;
}): Promise<InterviewFeedbackOutput> {
  const ai = getAiClient();

  const response = await generateWithRetry(ai, {
    contents: `You are an experienced technical and HR campus placement interviewer${
      params.company ? ` from ${params.company}` : ''
    } hiring for "${params.targetRole}".
Category: ${params.category}
Interview Question: "${params.question}"
Candidate Answer: "${params.answer}"

Evaluate the candidate's answer objectively. Score from 0 to 100 on overall quality, clarity, technical/content depth, and structure (e.g., STAR or logical progression).`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          score: { type: Type.INTEGER },
          clarityScore: { type: Type.INTEGER },
          technicalDepthScore: { type: Type.INTEGER },
          structureScore: { type: Type.INTEGER },
          strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
          improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
          idealAnswerOutline: { type: Type.STRING },
          coachingNote: { type: Type.STRING },
        },
        required: [
          'score',
          'clarityScore',
          'technicalDepthScore',
          'structureScore',
          'strengths',
          'improvements',
          'idealAnswerOutline',
          'coachingNote',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as InterviewFeedbackOutput;
  const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n ?? 70)));
  return {
    score: clamp(parsed.score),
    clarityScore: clamp(parsed.clarityScore),
    technicalDepthScore: clamp(parsed.technicalDepthScore),
    structureScore: clamp(parsed.structureScore),
    strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 5) : [],
    improvements: Array.isArray(parsed.improvements) ? parsed.improvements.slice(0, 5) : [],
    idealAnswerOutline: parsed.idealAnswerOutline || '',
    coachingNote: parsed.coachingNote || '',
  };
}

export interface CareerRoadmapOutput {
  summary: string;
  phases: Array<{
    phase: string;
    timeframe: string;
    focusArea: string;
    milestones: string[];
    recommendedPractice: string;
  }>;
}

export async function generateCareerRoadmapWithAI(params: {
  targetRole: string;
  branch: string;
  cgpa: number;
  currentSkills: string[];
  weakAreas: string[];
}): Promise<CareerRoadmapOutput> {
  const ai = getAiClient();

  const response = await generateWithRetry(ai, {
    contents: `Create a personalized 4-phase campus placement career roadmap for a ${params.branch} student (CGPA ${params.cgpa}) targeting "${params.targetRole}".
Current skills: ${params.currentSkills.join(', ') || 'Foundational CS'}
Identified weak aptitude areas: ${params.weakAreas.join(', ') || 'None identified yet'}

Design 4 clear sequential phases (Weeks 1-2, Weeks 3-4, Weeks 5-6, Weeks 7-8) with actionable milestones and daily practice recommendations.`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          phases: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                phase: { type: Type.STRING },
                timeframe: { type: Type.STRING },
                focusArea: { type: Type.STRING },
                milestones: { type: Type.ARRAY, items: { type: Type.STRING } },
                recommendedPractice: { type: Type.STRING },
              },
              required: ['phase', 'timeframe', 'focusArea', 'milestones', 'recommendedPractice'],
            },
          },
        },
        required: ['summary', 'phases'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as CareerRoadmapOutput;
  return {
    summary: parsed.summary || `8-week structured placement plan for ${params.targetRole}.`,
    phases: Array.isArray(parsed.phases) ? parsed.phases.slice(0, 4) : [],
  };
}
