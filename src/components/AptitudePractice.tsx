import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Play,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { api } from '../lib/api';
import type { AptitudeCategory, AptitudeQuestion, StudentProfile } from '../types';

interface AptitudePracticeProps {
  user: StudentProfile;
  initialCategory?: AptitudeCategory;
  resetKey?: number;
  onUserUpdated: (user: StudentProfile) => void;
}

type CategoryOption = 'Mixed' | AptitudeCategory;

export const AptitudePractice: React.FC<AptitudePracticeProps> = ({
  user,
  initialCategory,
  resetKey,
  onUserUpdated,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<CategoryOption>(
    initialCategory || 'Mixed'
  );
  const [phase, setPhase] = useState<'setup' | 'running' | 'review'>('setup');
  const [questions, setQuestions] = useState<AptitudeQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [totalDuration, setTotalDuration] = useState(0);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reviewData, setReviewData] = useState<{
    scorePercent: number;
    correctCount: number;
    totalQuestions: number;
    results: Array<{
      questionId: string;
      correct: boolean;
      selectedIndex: number;
      correctIndex: number;
      explanation: string;
    }>;
  } | null>(null);

  useEffect(() => {
    if (initialCategory) {
      setSelectedCategory(initialCategory);
    }
  }, [initialCategory]);

  useEffect(() => {
    if (resetKey && resetKey > 0 && phase !== 'setup') {
      setPhase('setup');
      setQuestions([]);
      setAnswers({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  // Keyboard shortcuts during running quiz (1-4 / A-D to pick option, Left/Right arrows to navigate)
  useEffect(() => {
    if (phase !== 'running' || questions.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const q = questions[currentIdx];
      if (!q) return;
      const key = e.key.toLowerCase();
      if (key === 'arrowright') {
        setCurrentIdx((i) => Math.min(questions.length - 1, i + 1));
      } else if (key === 'arrowleft') {
        setCurrentIdx((i) => Math.max(0, i - 1));
      } else if (['1', '2', '3', '4'].includes(key)) {
        const idx = Number(key) - 1;
        if (idx < q.options.length) {
          setAnswers((prev) => ({ ...prev, [q.id]: idx }));
        }
      } else if (['a', 'b', 'c', 'd'].includes(key)) {
        const idx = key.charCodeAt(0) - 97;
        if (idx < q.options.length) {
          setAnswers((prev) => ({ ...prev, [q.id]: idx }));
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, questions, currentIdx]);

  // Stable 1-second interval countdown timer
  useEffect(() => {
    if (phase !== 'running') return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  // Auto-submit when timer hits zero
  useEffect(() => {
    if (phase === 'running' && totalDuration > 0 && secondsLeft === 0) {
      void handleSubmitQuiz();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, secondsLeft, totalDuration]);

  const startQuiz = async (category: CategoryOption) => {
    setError(null);
    setLoading(true);
    try {
      const res = await api.getQuestions(category === 'Mixed' ? 'All' : category);
      const pool = res.questions.slice(0, category === 'Mixed' ? 12 : 8);
      if (pool.length === 0) {
        setError('No questions available in this category yet.');
        return;
      }
      const duration = pool.length * 60;
      setQuestions(pool);
      setAnswers({});
      setCurrentIdx(0);
      setTotalDuration(duration);
      setSecondsLeft(duration);
      setReviewData(null);
      setPhase('running');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load aptitude questions.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitQuiz = async () => {
    if (submitting || questions.length === 0) return;
    setSubmitting(true);
    setError(null);
    try {
      const formattedAnswers = questions.map((q) => ({
        questionId: q.id,
        selectedIndex: answers[q.id] ?? -1,
      }));
      const res = await api.submitAptitude({
        category: selectedCategory,
        answers: formattedAnswers,
        timeTakenSeconds: Math.max(1, totalDuration - secondsLeft),
      });
      setReviewData({
        scorePercent: res.attempt.scorePercent,
        correctCount: res.attempt.correctCount,
        totalQuestions: res.attempt.totalQuestions,
        results: res.results,
      });
      onUserUpdated(res.user);
      setPhase('review');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit test.');
    } finally {
      setSubmitting(false);
    }
  };

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  if (phase === 'running' && questions.length > 0) {
    const currentQ = questions[currentIdx];
    const answeredCount = Object.keys(answers).length;
    const progressPct = Math.round(((currentIdx + 1) / questions.length) * 100);
    return (
      <div className="space-y-6">
        {/* Top Timer & Progress Bar */}
        <div className="bg-white border border-slate-200/90 shadow-2xs rounded-xl overflow-hidden">
          <div className="p-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-violet-700">
                {currentQ.category} · {currentQ.topic} · {currentQ.difficulty}
              </p>
              <h2 className="font-display text-base font-bold text-slate-900 mt-0.5">
                Question <span className="font-mono tabular-nums">{currentIdx + 1}</span> of{' '}
                <span className="font-mono tabular-nums">{questions.length}</span>
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-mono text-sm font-semibold tabular-nums ${
                  secondsLeft < 60
                    ? 'border-red-300 bg-red-50 text-red-700'
                    : 'border-slate-200 bg-slate-50 text-slate-800'
                }`}
              >
                <Clock className="w-4 h-4" />
                <span>{formatTimer(secondsLeft)}</span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setPhase('setup');
                  setQuestions([]);
                  setAnswers({});
                  setError(null);
                }}
                className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
              >
                Exit
              </button>

              <button
                type="button"
                onClick={handleSubmitQuiz}
                disabled={submitting}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg whitespace-nowrap"
              >
                {submitting ? 'Grading...' : `Submit Test (${answeredCount}/${questions.length})`}
              </button>
            </div>
          </div>
          <div className="w-full h-1 bg-slate-100">
            <div
              className="h-full bg-gradient-to-r from-blue-600 to-violet-600 transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Active Question Card */}
          <div className="lg:col-span-8 min-w-0 bg-white border border-slate-200/90 shadow-2xs rounded-xl p-6 flex flex-col justify-between">
            <div>
              <p className="text-base font-medium text-slate-900 leading-relaxed">
                {currentQ.question}
              </p>

              <div className="space-y-3 mt-6">
                {currentQ.options.map((opt, idx) => {
                  const selected = answers[currentQ.id] === idx;
                  return (
                    <button
                      key={`${currentQ.id}-${idx}`}
                      type="button"
                      onClick={() => setAnswers({ ...answers, [currentQ.id]: idx })}
                      className={`w-full text-left px-4 py-3 rounded-lg border text-sm transition-colors flex items-center gap-3 ${
                        selected
                          ? 'border-blue-600 bg-blue-50 text-blue-950 font-medium'
                          : 'border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-md flex items-center justify-center font-mono text-xs shrink-0 ${
                          selected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between pt-6 mt-8 border-t border-slate-100">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-lg"
              >
                Previous
              </button>

              {currentIdx < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                  className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
                >
                  Next Question
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSubmitQuiz}
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                >
                  Finish & Grade
                </button>
              )}
            </div>
          </div>

          {/* Question Palette */}
          <div className="lg:col-span-4 min-w-0 bg-white border border-slate-200/90 shadow-2xs rounded-xl p-6 flex flex-col justify-between">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 mb-3">
                Question Navigator
              </h3>
              <div className="grid grid-cols-4 gap-2">
                {questions.map((q, idx) => {
                  const isCurrent = idx === currentIdx;
                  const isAnswered = answers[q.id] !== undefined;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIdx(idx)}
                      className={`py-2 rounded-lg font-mono text-xs font-semibold tabular-nums border transition-colors ${
                        isCurrent
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : isAnswered
                          ? 'border-violet-200 bg-violet-50 text-violet-800'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-slate-500 mt-4">
                Answered <span className="font-mono font-semibold text-slate-800 tabular-nums">{answeredCount}</span> of{' '}
                <span className="font-mono font-semibold text-slate-800 tabular-nums">{questions.length}</span>
              </p>
            </div>
            <p className="text-[11px] text-slate-400 pt-4 mt-4 border-t border-slate-100">
              Keys <span className="font-mono text-slate-600">A–D</span> to select ·{' '}
              <span className="font-mono text-slate-600">← / →</span> to step
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'review' && reviewData) {
    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-violet-700">
              {selectedCategory} Assessment Completed
            </p>
            <h2 className="font-display text-2xl font-bold text-slate-900 mt-0.5">
              You scored <span className="font-mono text-blue-600 tabular-nums">{reviewData.scorePercent}%</span> (
              <span className="font-mono tabular-nums">
                {reviewData.correctCount}/{reviewData.totalQuestions}
              </span>{' '}
              correct)
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setPhase('setup')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Take Another Test</span>
          </button>
        </div>

        <div className="space-y-4">
          {questions.map((q, idx) => {
            const res = reviewData.results.find((r) => r.questionId === q.id);
            const isCorrect = Boolean(res?.correct);
            const selectedIndex = res?.selectedIndex ?? -1;
            return (
              <div key={q.id} className="bg-white border border-slate-200 rounded-xl p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-slate-500 mb-1">
                      Question {idx + 1} · {q.category} · {q.topic}
                    </p>
                    <p className="text-sm font-semibold text-slate-900">{q.question}</p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${
                      isCorrect ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {isCorrect ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <XCircle className="w-4 h-4" />
                    )}
                    <span>
                      {isCorrect ? 'Correct' : selectedIndex === -1 ? 'Unanswered' : 'Incorrect'}
                    </span>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-4">
                  {q.options.map((opt, optIdx) => {
                    const isAns = optIdx === q.correctIndex;
                    const isUserWrong = optIdx === selectedIndex && !isCorrect;
                    return (
                      <div
                        key={`${q.id}-rev-${optIdx}`}
                        className={`px-3 py-2 rounded-lg border text-xs ${
                          isAns
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-900 font-medium'
                            : isUserWrong
                            ? 'border-red-300 bg-red-50 text-red-900'
                            : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        <span className="font-mono mr-1.5">{String.fromCharCode(65 + optIdx)}.</span>
                        {opt}
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed">
                  <strong className="text-slate-900">Explanation: </strong>
                  {res?.explanation || q.explanation}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const categories: Array<{
    id: CategoryOption;
    title: string;
    subtitle: string;
    countLabel: string;
  }> = [
    {
      id: 'Mixed',
      title: 'Full Placement Mock',
      subtitle: 'Balanced mix of Quantitative, Logical Reasoning, and Verbal Ability.',
      countLabel: '12 Questions · 12 mins',
    },
    {
      id: 'Quantitative',
      title: 'Quantitative Aptitude',
      subtitle: 'Probability, Time & Work, Permutations, Speed, Percentages, Number Systems.',
      countLabel: '8 Questions · 8 mins',
    },
    {
      id: 'Logical',
      title: 'Logical Reasoning',
      subtitle: 'Syllogisms, Seating Arrangements, Coding-Decoding, Data Sufficiency.',
      countLabel: '8 Questions · 8 mins',
    },
    {
      id: 'Verbal',
      title: 'Verbal Ability',
      subtitle: 'Grammar, Reading Comprehension, Para-Jumbles, Critical Reasoning.',
      countLabel: '8 Questions · 8 mins',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Timed Aptitude Practice
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Build speed and accuracy for campus screening rounds. Results automatically update your Weak Areas and Readiness Score.
            </p>
          </div>
          {user.weakAreas.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSelectedCategory(user.weakAreas[0]);
                void startQuiz(user.weakAreas[0]);
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-700 rounded-lg whitespace-nowrap"
            >
              Drill Weak Area: {user.weakAreas[0]}
            </button>
          )}
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {categories.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <div
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`p-5 rounded-xl border cursor-pointer transition-colors flex flex-col justify-between ${
                  active
                    ? 'border-blue-600 bg-blue-50/40'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      {cat.title}
                    </h3>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      {cat.countLabel}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">{cat.subtitle}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">
                    {user.weakAreas.includes(cat.id as AptitudeCategory)
                      ? 'Flagged for improvement'
                      : 'Standard screening level'}
                  </span>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedCategory(cat.id);
                      void startQuiz(cat.id);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Start</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Attempts Table */}
      <div className="bg-white border border-slate-200/90 shadow-2xs rounded-xl p-6">
        <h3 className="font-display text-base font-semibold text-slate-900 mb-4">
          Recent Assessment History
        </h3>
        {user.aptitudeHistory.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="pb-2.5 font-medium">Category</th>
                  <th className="pb-2.5 font-medium">Date</th>
                  <th className="pb-2.5 font-medium text-right">Correct</th>
                  <th className="pb-2.5 font-medium text-right">Time</th>
                  <th className="pb-2.5 font-medium text-right">Score</th>
                  <th className="pb-2.5 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {user.aptitudeHistory.slice(0, 8).map((attempt) => (
                  <tr key={attempt.id} className="hover:bg-slate-50/70">
                    <td className="py-3 font-medium text-slate-900">{attempt.category}</td>
                    <td className="py-3 text-xs text-slate-500 font-mono tabular-nums">
                      {new Date(attempt.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums text-slate-700">
                      {attempt.correctCount}/{attempt.totalQuestions}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums text-slate-500">
                      {formatTimer(attempt.timeTakenSeconds)}
                    </td>
                    <td className="py-3 text-right font-mono font-semibold tabular-nums text-blue-600">
                      {attempt.scorePercent}%
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategory(attempt.category);
                          void startQuiz(attempt.category);
                        }}
                        className="text-xs font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap"
                      >
                        Retake →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-slate-500">No aptitude tests completed yet.</p>
        )}
      </div>
    </div>
  );
};
