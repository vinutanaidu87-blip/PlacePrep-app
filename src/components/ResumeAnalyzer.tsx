import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  FileUp,
  History,
  Loader2,
  Sparkles,
  Target,
} from 'lucide-react';
import { api } from '../lib/api';
import type { ResumeAnalysisRecord, StudentProfile } from '../types';

interface ResumeAnalyzerProps {
  user: StudentProfile;
  autoLoadDraft?: boolean;
  onOpenBuilder?: () => void;
  onUserUpdated: (user: StudentProfile) => void;
}

export const ResumeAnalyzer: React.FC<ResumeAnalyzerProps> = ({
  user,
  autoLoadDraft,
  onOpenBuilder,
  onUserUpdated,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [targetRole, setTargetRole] = useState(user.targetRole || 'Full-Stack Software Engineer');
  const [resumeText, setResumeText] = useState('');
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    mimeType: string;
    base64?: string;
  } | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeReport, setActiveReport] = useState<ResumeAnalysisRecord | null>(
    user.resumeAnalyses[0] ?? null
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (file.size > 4 * 1024 * 1024) {
      setError('Resume file must be under 4 MB.');
      return;
    }

    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        const base64 = result.includes(',') ? result.split(',')[1] : result;
        setSelectedFile({
          name: file.name,
          mimeType: 'application/pdf',
          base64,
        });
        setResumeText('');
      };
      reader.readAsDataURL(file);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        const text = typeof reader.result === 'string' ? reader.result : '';
        setResumeText(text);
        setSelectedFile({ name: file.name, mimeType: 'text/plain' });
      };
      reader.readAsText(file);
    }
  };

  const loadFromBuilder = useCallback(() => {
    const d = user.resumeDraft;
    const compiled = [
      `${d.fullName} | ${d.email} | ${d.phone} | ${d.location}`,
      `Headline: ${d.headline}`,
      `Links: ${d.linkedin} ${d.github}`,
      `\nSUMMARY\n${d.summary}`,
      `\nEDUCATION\n${d.education
        .map((ed) => `${ed.degree} - ${ed.institution} (${ed.duration}) | ${ed.score}`)
        .join('\n')}`,
      `\nEXPERIENCE\n${d.experience
        .map((ex) => `${ex.role} at ${ex.company} (${ex.duration})\n- ${ex.highlights.join('\n- ')}`)
        .join('\n\n')}`,
      `\nPROJECTS\n${d.projects
        .map((pr) => `${pr.name} [${pr.techStack}]\n- ${pr.highlights.join('\n- ')}`)
        .join('\n\n')}`,
      `\nSKILLS\n${d.skills.join(', ')}`,
      `\nACHIEVEMENTS\n${d.achievements.join('\n')}`,
    ].join('\n');
    setSelectedFile({
      name: `${(d.fullName || 'Resume').replace(/\s+/g, '_')}_Builder_Draft.txt`,
      mimeType: 'text/plain',
    });
    setResumeText(compiled);
    setError(null);
  }, [user.resumeDraft]);

  useEffect(() => {
    setTargetRole(user.targetRole || 'Full-Stack Software Engineer');
    setActiveReport(user.resumeAnalyses[0] ?? null);
  }, [user.id, user.targetRole, user.resumeAnalyses]);

  useEffect(() => {
    if (autoLoadDraft) {
      loadFromBuilder();
    }
  }, [autoLoadDraft, loadFromBuilder]);

  const handleAnalyze = async () => {
    if (!selectedFile?.base64 && resumeText.trim().length < 50) {
      setError('Upload a PDF/TXT resume or paste at least 50 characters of resume content.');
      return;
    }
    setError(null);
    setAnalyzing(true);
    try {
      const res = await api.analyzeResume({
        resumeText: selectedFile?.base64 ? undefined : resumeText.trim(),
        fileBase64: selectedFile?.base64,
        mimeType: selectedFile?.base64 ? selectedFile.mimeType : undefined,
        fileName: selectedFile?.name || 'Pasted_Resume.txt',
        targetRole: targetRole.trim() || user.targetRole,
      });
      setActiveReport(res.analysis);
      onUserUpdated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete resume analysis.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Input Panel */}
        <div className="lg:col-span-5 min-w-0 bg-white border border-slate-200/90 shadow-2xs rounded-xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">AI Resume Analyzer</h2>
            <p className="text-sm text-slate-500 mt-1">
              Upload your PDF or text resume to audit skills, ATS formatting, missing sections, and role fit.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Target Placement Role
            </label>
            <div className="relative">
              <Target className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g. Software Development Engineer"
                className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-slate-700">Upload Resume (PDF or TXT)</label>
              <button
                type="button"
                onClick={loadFromBuilder}
                className="text-xs font-semibold text-violet-700 hover:text-violet-800 whitespace-nowrap"
              >
                Import from Resume Builder
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,.md,application/pdf,text/plain"
              onChange={handleFileChange}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full p-5 border border-dashed border-slate-300 hover:border-blue-500 rounded-xl bg-slate-50/70 hover:bg-blue-50/40 transition-colors text-center"
            >
              <FileUp className="w-6 h-6 text-blue-600 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-800">
                {selectedFile ? selectedFile.name : 'Choose PDF or TXT file'}
              </p>
              <p className="text-xs text-slate-500 mt-1">Max 4 MB · Analyzed securely with Gemini AI</p>
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Or Paste Resume Text
            </label>
            <textarea
              rows={7}
              value={resumeText}
              onChange={(e) => {
                setResumeText(e.target.value);
                if (selectedFile?.base64) setSelectedFile(null);
              }}
              placeholder="Paste your education, projects, internships, and technical skills here..."
              className="w-full p-3 text-xs leading-relaxed bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          {error && (
            <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleAnalyze}
            disabled={analyzing}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors"
          >
            {analyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Analyzing Resume with AI...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Run AI Resume Analysis</span>
              </>
            )}
          </button>

          {user.resumeAnalyses.length > 0 && (
            <div className="pt-4 border-t border-slate-100">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 mb-2.5">
                <History className="w-3.5 h-3.5" />
                <span>Recent Analyses</span>
              </div>
              <div className="space-y-2">
                {user.resumeAnalyses.slice(0, 4).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveReport(item)}
                    className={`w-full text-left px-3 py-2 rounded-lg border text-xs flex items-center justify-between transition-colors ${
                      activeReport?.id === item.id
                        ? 'border-blue-600 bg-blue-50/50 text-slate-900'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <span className="truncate pr-2 font-medium">{item.fileName}</span>
                    <span className="font-mono font-semibold text-blue-700 tabular-nums shrink-0">
                      {item.overallScore}/100
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Analysis Results Panel */}
        <div className="lg:col-span-7 min-w-0 bg-white border border-slate-200/90 shadow-2xs rounded-xl p-6">
          {activeReport ? (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                <div>
                  <p className="text-xs font-medium text-violet-700">
                    {activeReport.fileName} · {activeReport.targetRole}
                  </p>
                  <h3 className="font-display text-xl font-bold text-slate-900 mt-0.5">
                    Resume Evaluation Report
                  </h3>
                </div>
                {onOpenBuilder && (
                  <button
                    type="button"
                    onClick={onOpenBuilder}
                    className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Edit in Resume Builder →
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/80">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-medium text-slate-600">Overall Resume Score</span>
                    <span className="font-mono text-lg font-bold text-blue-600 tabular-nums">
                      {activeReport.overallScore}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full transition-all duration-300"
                      style={{ width: `${activeReport.overallScore}%` }}
                    />
                  </div>
                </div>
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/80">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-medium text-slate-600">ATS Compatibility</span>
                    <span className="font-mono text-lg font-bold text-violet-700 tabular-nums">
                      {activeReport.atsCompatibility}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-violet-600 rounded-full transition-all duration-300"
                      style={{ width: `${activeReport.atsCompatibility}%` }}
                    />
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-slate-900">Role Fit Summary</h4>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  {activeReport.roleMatchSummary}
                </p>
              </div>

              {/* Extracted Skills & Missing Sections */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-slate-100">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 mb-2">Detected Skills</h4>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {activeReport.extractedSkills.length > 0
                      ? activeReport.extractedSkills.join(' · ')
                      : 'No technical keywords detected.'}
                  </p>
                </div>

                <div>
                  <h4 className="text-sm font-semibold text-slate-900 mb-2">
                    Missing or Weak Sections
                  </h4>
                  {activeReport.missingSections.length > 0 ? (
                    <ul className="space-y-1.5 text-sm text-slate-700">
                      {activeReport.missingSections.map((sec) => (
                        <li key={sec} className="flex items-start gap-2">
                          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          <span>{sec}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-emerald-700">All essential placement sections present.</p>
                  )}
                </div>
              </div>

              {/* Strengths */}
              <div className="pt-4 border-t border-slate-100">
                <h4 className="text-sm font-semibold text-slate-900 mb-2.5">Key Strengths</h4>
                <ul className="space-y-2">
                  {activeReport.strengths.map((str) => (
                    <li key={str} className="flex items-start gap-2 text-sm text-slate-700">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{str}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Actionable Improvements */}
              <div className="pt-4 border-t border-slate-100">
                <h4 className="text-sm font-semibold text-slate-900 mb-3">
                  Actionable Improvement Plan
                </h4>
                <div className="divide-y divide-slate-100">
                  {activeReport.improvements.map((imp, idx) => (
                    <div key={`${imp.section}-${idx}`} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2 text-xs mb-1">
                        <span className="font-semibold text-slate-900">{imp.section}</span>
                        <span
                          className={`font-medium ${
                            imp.priority === 'High'
                              ? 'text-red-600'
                              : imp.priority === 'Medium'
                              ? 'text-amber-600'
                              : 'text-slate-500'
                          }`}
                        >
                          {imp.priority} Priority
                        </span>
                      </div>
                      <p className="text-sm text-slate-600 leading-relaxed">{imp.suggestion}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full min-h-[380px] flex flex-col items-center justify-center text-center p-8">
              <FileText className="w-10 h-10 text-blue-600 mb-3" />
              <h3 className="font-display text-lg font-semibold text-slate-900">
                Ready for ATS & Recruiter Review
              </h3>
              <p className="text-sm text-slate-500 mt-1 max-w-md">
                Upload a PDF resume or import your Resume Builder draft on the left to receive skill extraction, missing section checks, and prioritized rewrite suggestions.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
