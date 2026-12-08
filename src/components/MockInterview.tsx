import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  History,
  Loader2,
  MessageSquare,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import { api } from '../lib/api';
import type { InterviewQuestion, MockInterviewAttempt, StudentProfile } from '../types';

interface MockInterviewProps {
  user: StudentProfile;
  questions: InterviewQuestion[];
  initialCompany?: string;
  onUserUpdated: (user: StudentProfile) => void;
}

type InterviewFilter = 'All' | 'Technical' | 'HR' | 'Company-Specific';

export const MockInterview: React.FC<MockInterviewProps> = ({
  user,
  questions,
  initialCompany,
  onUserUpdated,
}) => {
  const [filter, setFilter] = useState<InterviewFilter>('All');
  const [companyFilter, setCompanyFilter] = useState<string>(initialCompany || 'All');
  const [promptSearch, setPromptSearch] = useState('');
  const [selectedQuestion, setSelectedQuestion] = useState<InterviewQuestion | null>(
    questions[0] ?? null
  );
  const [customMode, setCustomMode] = useState(false);
  const [customPrompt, setCustomPrompt] = useState('');
  const [customCategory, setCustomCategory] = useState<'Technical' | 'HR'>('Technical');
  const [answer, setAnswer] = useState('');
  const [showSample, setShowSample] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latestFeedback, setLatestFeedback] = useState<MockInterviewAttempt | null>(
    user.interviewHistory[0] ?? null
  );

  // Practice response timer
  const [elapsedSec, setElapsedSec] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    setLatestFeedback(user.interviewHistory[0] ?? null);
  }, [user.id, user.interviewHistory]);

  useEffect(() => {
    if (initialCompany) {
      const match = questions.find((q) => q.company === initialCompany);
      if (match) {
        setCompanyFilter(initialCompany);
        setFilter('All');
        setSelectedQuestion(match);
        setCustomMode(false);
      } else {
        setCompanyFilter('All');
        setFilter('All');
        setCustomMode(true);
        setCustomCategory('Technical');
        setCustomPrompt(
          `How would you design and scale a core engineering workflow at ${initialCompany} for high traffic and reliability?`
        );
      }
    }
  }, [initialCompany, questions]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const companies = Array.from(
    new Set(questions.map((q) => q.company).filter((c): c is string => Boolean(c)))
  );

  const filteredQuestions = questions.filter((q) => {
    const matchesCat = filter === 'All' || q.category === filter;
    const matchesCompany = companyFilter === 'All' || q.company === companyFilter;
    const matchesSearch =
      !promptSearch.trim() ||
      q.question.toLowerCase().includes(promptSearch.toLowerCase()) ||
      q.roleFocus.toLowerCase().includes(promptSearch.toLowerCase());
    return matchesCat && matchesCompany && matchesSearch;
  });

  useEffect(() => {
    if (!customMode && filteredQuestions.length > 0) {
      if (!selectedQuestion || !filteredQuestions.some((q) => q.id === selectedQuestion.id)) {
        setSelectedQuestion(filteredQuestions[0]);
      }
    }
  }, [filter, companyFilter, promptSearch, customMode, filteredQuestions, selectedQuestion]);

  const handleEvaluate = async () => {
    const activeQuestionText = customMode ? customPrompt.trim() : selectedQuestion?.question ?? '';
    if (!activeQuestionText || activeQuestionText.length < 8) {
      setError('Please enter or select an interview question first.');
      return;
    }
    if (answer.trim().length < 15) {
      setError('Please enter an answer of at least 15 characters before requesting AI feedback.');
      return;
    }
    setError(null);
    setTimerRunning(false);
    setEvaluating(true);
    try {
      const res = await api.evaluateInterview({
        questionId: customMode ? 'custom-prompt' : selectedQuestion?.id || 'custom',
        question: activeQuestionText,
        category: customMode ? customCategory : selectedQuestion?.category || 'Technical',
        company: customMode ? undefined : selectedQuestion?.company,
        answer: answer.trim(),
      });
      setLatestFeedback(res.attempt);
      onUserUpdated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to evaluate your answer.');
    } finally {
      setEvaluating(false);
    }
  };

  const wordCount = answer.trim() ? answer.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-6">
      {/* Header + Segmented Filters */}
      <div className="bg-white border border-slate-200/90 shadow-2xs rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Mock Interview &amp; Company Prep
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Practice Technical, Behavioral HR, and Company-Specific prompts with sample answers, timer, and Gemini AI scoring.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center p-1 bg-slate-100 rounded-lg">
            {(['All', 'Technical', 'HR', 'Company-Specific'] as InterviewFilter[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setFilter(tab);
                  setCustomMode(false);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  filter === tab && !customMode
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <select
            value={companyFilter}
            onChange={(e) => {
              setCompanyFilter(e.target.value);
              setCustomMode(false);
            }}
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700"
          >
            <option value="All">All Companies</option>
            {companies.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setCustomMode(true);
              setShowSample(false);
              setError(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
              customMode
                ? 'border-blue-600 bg-blue-50 text-blue-700'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Custom Prompt</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Prompt Selector + History */}
        <div className="lg:col-span-4 min-w-0 space-y-4">
          <div className="bg-white border border-slate-200/90 shadow-2xs rounded-xl p-4 space-y-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={promptSearch}
                onChange={(e) => setPromptSearch(e.target.value)}
                placeholder="Search interview topics..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
              />
            </div>

            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-0.5">
              {filteredQuestions.map((q) => {
                const active = !customMode && selectedQuestion?.id === q.id;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      setCustomMode(false);
                      setSelectedQuestion(q);
                      setShowSample(false);
                      setError(null);
                      setElapsedSec(0);
                      setTimerRunning(false);
                    }}
                    className={`w-full text-left p-3.5 rounded-lg border transition-colors ${
                      active
                        ? 'border-blue-600 bg-blue-50/50'
                        : 'border-slate-200/80 hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-[11px] font-medium text-violet-700">
                      {q.company ? `${q.company} · ` : ''}
                      {q.category} · {q.difficulty}
                    </p>
                    <p className="text-sm font-medium text-slate-900 mt-1 line-clamp-2">{q.question}</p>
                  </button>
                );
              })}
              {filteredQuestions.length === 0 && (
                <p className="text-sm text-slate-500 p-4 text-center">
                  No interview prompts match these filters.
                </p>
              )}
            </div>
          </div>

          {user.interviewHistory.length > 0 && (
            <div className="bg-white border border-slate-200/90 shadow-2xs rounded-xl p-4 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <History className="w-3.5 h-3.5 text-slate-500" />
                <span>Evaluated Sessions ({user.interviewHistory.length})</span>
              </div>
              <div className="space-y-1.5 max-h-56 overflow-y-auto">
                {user.interviewHistory.slice(0, 6).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLatestFeedback(item)}
                    className={`w-full text-left p-2.5 rounded-lg border text-xs transition-colors flex items-center justify-between gap-2 ${
                      latestFeedback?.id === item.id
                        ? 'border-blue-600 bg-blue-50/40'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span className="truncate text-slate-800 font-medium">{item.question}</span>
                    <span className="font-mono font-semibold text-blue-600 tabular-nums shrink-0">
                      {item.score}%
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Interactive Practice + AI Feedback */}
        <div className="lg:col-span-8 min-w-0 space-y-6">
          {customMode || selectedQuestion ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="flex-1">
                  {customMode ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-violet-700">
                          Custom Interview Prompt
                        </span>
                        <select
                          value={customCategory}
                          onChange={(e) => setCustomCategory(e.target.value as 'Technical' | 'HR')}
                          className="px-2.5 py-1 text-xs border border-slate-200 rounded-md bg-white"
                        >
                          <option value="Technical">Technical</option>
                          <option value="HR">HR / Behavioral</option>
                        </select>
                      </div>
                      <input
                        type="text"
                        value={customPrompt}
                        onChange={(e) => setCustomPrompt(e.target.value)}
                        placeholder="Type any technical or HR interview question..."
                        className="w-full px-3.5 py-2.5 text-sm font-medium border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                      />
                    </div>
                  ) : (
                    selectedQuestion && (
                      <>
                        <p className="text-xs font-medium text-violet-700">
                          {selectedQuestion.company ? `${selectedQuestion.company} · ` : ''}
                          {selectedQuestion.category} · {selectedQuestion.roleFocus} ·{' '}
                          {selectedQuestion.difficulty}
                        </p>
                        <h3 className="font-display text-xl font-bold text-slate-900 mt-1.5 leading-snug">
                          {selectedQuestion.question}
                        </h3>
                      </>
                    )
                  )}
                </div>

                {/* Practice Timer */}
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 shrink-0">
                  <Clock className="w-3.5 h-3.5 text-slate-500" />
                  <span className="font-mono text-xs font-semibold text-slate-800 tabular-nums w-11">
                    {formatDuration(elapsedSec)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setTimerRunning((r) => !r)}
                    className="p-1 text-slate-600 hover:text-blue-600"
                    title={timerRunning ? 'Pause timer' : 'Start timer'}
                  >
                    {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTimerRunning(false);
                      setElapsedSec(0);
                    }}
                    className="p-1 text-slate-500 hover:text-slate-900"
                    title="Reset timer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Key Rubric Points */}
              {!customMode && selectedQuestion && (
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-xs font-semibold text-slate-800 mb-2">
                    Interviewer Evaluation Rubric
                  </p>
                  <ul className="space-y-1 text-xs text-slate-600">
                    {selectedQuestion.keyPoints.map((pt) => (
                      <li key={pt} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Practice Textarea */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-700">
                    Your Structured Response
                  </label>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {wordCount} words · target 60–180
                  </span>
                </div>
                <textarea
                  rows={6}
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Write your response as you would speak in the interview (use concrete examples, trade-offs, or STAR method)..."
                  className="w-full p-3.5 text-sm leading-relaxed bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              {error && (
                <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700">
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                {!customMode && selectedQuestion ? (
                  <button
                    type="button"
                    onClick={() => setShowSample((s) => !s)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                  >
                    {showSample ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                    <span>{showSample ? 'Hide Sample Answer' : 'View Sample Answer'}</span>
                  </button>
                ) : (
                  <span />
                )}

                <button
                  type="button"
                  onClick={handleEvaluate}
                  disabled={evaluating}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg"
                >
                  {evaluating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Evaluating Response...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Get AI Feedback</span>
                    </>
                  )}
                </button>
              </div>

              {showSample && !customMode && selectedQuestion && (
                <div className="p-4 rounded-lg bg-violet-50/50 border border-violet-200 text-sm text-slate-700 leading-relaxed">
                  <p className="text-xs font-semibold text-violet-800 mb-1">
                    High-Scoring Sample Answer
                  </p>
                  {selectedQuestion.sampleAnswer}
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
              <MessageSquare className="w-8 h-8 text-blue-600 mx-auto mb-2" />
              <p className="text-sm text-slate-600">Select an interview prompt to start practicing.</p>
            </div>
          )}

          {/* AI Evaluation Result */}
          {latestFeedback && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <p className="text-xs font-medium text-violet-700">
                    AI Interviewer Feedback · {latestFeedback.category}
                    {latestFeedback.company ? ` · ${latestFeedback.company}` : ''}
                  </p>
                  <h4 className="font-display text-base font-bold text-slate-900 mt-0.5">
                    {latestFeedback.question}
                  </h4>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">Overall Rating</p>
                  <p className="font-mono text-2xl font-bold text-blue-600 tabular-nums">
                    {latestFeedback.score}/100
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { label: 'Clarity', value: latestFeedback.clarityScore, color: 'bg-blue-600' },
                  { label: 'Technical Depth', value: latestFeedback.technicalDepthScore, color: 'bg-violet-600' },
                  { label: 'Structure', value: latestFeedback.structureScore, color: 'bg-blue-500' },
                ].map((metric) => (
                  <div key={metric.label} className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600 font-medium">{metric.label}</span>
                      <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                        {metric.value}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mt-2">
                      <div
                        className={`h-full ${metric.color} rounded-full transition-all duration-300`}
                        style={{ width: `${metric.value}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">{latestFeedback.coachingNote}</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                <div>
                  <p className="text-xs font-semibold text-emerald-700 mb-1.5">What Worked Well</p>
                  <ul className="space-y-1 text-xs text-slate-600">
                    {latestFeedback.strengths.map((s) => (
                      <li key={s}>• {s}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="text-xs font-semibold text-amber-700 mb-1.5">Areas to Sharpen</p>
                  <ul className="space-y-1 text-xs text-slate-600">
                    {latestFeedback.improvements.map((imp) => (
                      <li key={imp}>• {imp}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                <strong className="text-slate-900">Ideal Answer Outline: </strong>
                {latestFeedback.idealAnswerOutline}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
