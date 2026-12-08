import React, { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Briefcase,
  CheckCircle2,
  Compass,
  FileSearch,
  Flame,
  MessageSquare,
} from 'lucide-react';
import { api } from '../lib/api';
import type { AptitudeCategory, DailyChallenge, PlacementDrive, StudentProfile } from '../types';

export type NavTab =
  | 'overview'
  | 'analyzer'
  | 'builder'
  | 'aptitude'
  | 'interview'
  | 'drives'
  | 'skills'
  | 'profile'
  | 'admin';

interface DashboardOverviewProps {
  user: StudentProfile;
  drives: PlacementDrive[];
  dailyChallenges: DailyChallenge[];
  onNavigate: (tab: NavTab, preselectTopic?: AptitudeCategory) => void;
  onUserUpdated: (user: StudentProfile) => void;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({
  user,
  drives,
  dailyChallenges,
  onNavigate,
  onUserUpdated,
}) => {
  const [challengeIdx, setChallengeIdx] = useState(0);
  const challenge = dailyChallenges[challengeIdx] ?? dailyChallenges[0];
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [challengeFeedback, setChallengeFeedback] = useState<{
    correct: boolean;
    explanation: string;
  } | null>(null);
  const [challengeError, setChallengeError] = useState<string | null>(null);
  const [submittingChallenge, setSubmittingChallenge] = useState(false);
  const [topicChartStyle, setTopicChartStyle] = useState<'horizontal' | 'radar'>('horizontal');
  const [trendFilter, setTrendFilter] = useState<'all' | 'Aptitude' | 'Interview'>('all');

  const eligibleDrives = drives.filter(
    (d) => user.cgpa >= d.minCgpa && d.eligibleBranches.includes(user.branch)
  );

  // Build Recharts trend data chronologically from Aptitude + Interview history
  const allTrendData = [
    ...user.aptitudeHistory.map((a, idx) => ({
      session: `Aptitude #${user.aptitudeHistory.length - idx}`,
      shortLabel: `Test ${user.aptitudeHistory.length - idx}`,
      score: a.scorePercent,
      kind: 'Aptitude' as const,
      timestamp: new Date(a.createdAt).getTime(),
    })),
    ...user.interviewHistory.map((i, idx) => ({
      session: `Mock #${user.interviewHistory.length - idx}`,
      shortLabel: `Mock ${user.interviewHistory.length - idx}`,
      score: i.score,
      kind: 'Interview' as const,
      timestamp: new Date(i.createdAt).getTime(),
    })),
  ].sort((a, b) => a.timestamp - b.timestamp);

  const trendData =
    trendFilter === 'all' ? allTrendData : allTrendData.filter((d) => d.kind === trendFilter);

  // Topic Accuracy breakdown for Weak-Area identification
  const topicStats: Record<AptitudeCategory, { attempted: number; correct: number }> = {
    Quantitative: { attempted: 0, correct: 0 },
    Logical: { attempted: 0, correct: 0 },
    Verbal: { attempted: 0, correct: 0 },
  };
  user.aptitudeHistory.forEach((attempt) => {
    attempt.topicBreakdown.forEach((t) => {
      if (topicStats[t.category]) {
        topicStats[t.category].attempted += t.attempted;
        topicStats[t.category].correct += t.correct;
      }
    });
  });

  const topicChartData = (['Quantitative', 'Logical', 'Verbal'] as AptitudeCategory[]).map(
    (category) => {
      const s = topicStats[category];
      const accuracy = s.attempted > 0 ? Math.round((s.correct / s.attempted) * 100) : 0;
      return {
        category,
        accuracy,
        attempted: s.attempted,
        correct: s.correct,
        isWeak: s.attempted > 0 && accuracy < 68,
      };
    }
  );

  const handleSolveChallenge = async () => {
    if (!challenge || selectedOption === null) return;
    setChallengeError(null);
    setSubmittingChallenge(true);
    try {
      const res = await api.completeChallenge(challenge.id, selectedOption);
      setChallengeFeedback({
        correct: res.correct,
        explanation: res.explanation,
      });
      onUserUpdated(res.user);
    } catch (err) {
      setChallengeError(err instanceof Error ? err.message : 'Unable to submit daily challenge.');
    } finally {
      setSubmittingChallenge(false);
    }
  };

  const pillars = [
    {
      label: 'Aptitude Practice',
      weight: '30% weight',
      score: user.readiness.aptitude,
      color: 'bg-blue-600',
      action: () => onNavigate('aptitude'),
    },
    {
      label: 'Resume Quality',
      weight: '25% weight',
      score: user.readiness.resume,
      color: 'bg-violet-600',
      action: () => onNavigate('analyzer'),
    },
    {
      label: 'Mock Interviews',
      weight: '25% weight',
      score: user.readiness.interview,
      color: 'bg-blue-500',
      action: () => onNavigate('interview'),
    },
    {
      label: 'Skills & Challenges',
      weight: '20% weight',
      score: user.readiness.skills,
      color: 'bg-violet-500',
      action: () => onNavigate('skills'),
    },
  ];

  const recommendations = [
    user.weakAreas.length > 0
      ? {
          title: `Strengthen ${user.weakAreas.join(' & ')} Aptitude`,
          detail: `Your recent test accuracy in ${user.weakAreas[0]} is below 68%. Complete a targeted 8-question drill.`,
          cta: 'Start Drill',
          onClick: () => onNavigate('aptitude', user.weakAreas[0]),
        }
      : {
          title: 'Take a Timed Mixed Aptitude Assessment',
          detail: 'Maintain your speed across Quantitative, Logical, and Verbal sections.',
          cta: 'Practice Now',
          onClick: () => onNavigate('aptitude'),
        },
    user.resumeAnalyses.length === 0
      ? {
          title: 'Run AI Resume ATS Scan',
          detail: `Evaluate your resume against ${user.targetRole} job descriptions.`,
          cta: 'Analyze Resume',
          onClick: () => onNavigate('analyzer'),
        }
      : {
          title: 'Refine Resume Builder & Export PDF',
          detail: `Latest ATS match score: ${user.resumeAnalyses[0].overallScore}%. Address ${user.resumeAnalyses[0].improvements.length} suggested improvements.`,
          cta: 'Open Builder',
          onClick: () => onNavigate('builder'),
        },
    {
      title: 'Practice Company-Specific Mock Interview',
      detail: 'Get instant Gemini AI coaching on clarity, technical depth, and STAR structure.',
      cta: 'Start Mock',
      onClick: () => onNavigate('interview'),
    },
  ];

  const isChallengeDoneToday = challenge ? user.completedChallengeIds.includes(challenge.id) : false;

  return (
    <div className="space-y-6">
      {/* Top Hero KPI Row: Readiness Score + 4 Weighted Pillars */}
      <div className="bg-white border border-slate-200/90 shadow-2xs rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-5">
            {/* Precision Circular SVG Readiness Gauge */}
            <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
              <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
                <defs>
                  <linearGradient id="readinessRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#2563EB" />
                    <stop offset="100%" stopColor="#7C3AED" />
                  </linearGradient>
                </defs>
                <circle
                  cx="48"
                  cy="48"
                  r="40"
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="7"
                />
                <circle
                  cx="48"
                  cy="48"
                  r="40"
                  fill="none"
                  stroke="url(#readinessRingGrad)"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 40}
                  strokeDashoffset={
                    2 * Math.PI * 40 * (1 - Math.max(0, Math.min(100, user.readiness.overall)) / 100)
                  }
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums leading-none">
                  {user.readiness.overall}
                </span>
                <span className="text-[10px] font-medium text-slate-400 mt-0.5">/ 100</span>
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-violet-700">
                Placement Readiness Index · {user.targetRole}
              </p>
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 mt-0.5 [text-wrap:balance]">
                {user.readiness.overall >= 80
                  ? 'Drive-Ready Standing'
                  : user.readiness.overall >= 60
                  ? 'On Track · Targeted Refinement'
                  : 'Building Core Placement Momentum'}
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                CGPA <span className="font-mono text-slate-700 tabular-nums">{user.cgpa.toFixed(2)}</span> ·{' '}
                <span className="font-mono text-slate-700 tabular-nums">{eligibleDrives.length}</span> eligible campus drives ·{' '}
                <span className="font-mono text-slate-700 tabular-nums">{user.appliedDriveIds.length}</span> applied ·{' '}
                <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                  <Flame className="w-3.5 h-3.5 text-violet-600" />
                  <span className="font-mono tabular-nums">{user.streakDays}-day</span> prep streak
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('aptitude')}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              Take Aptitude Test
            </button>
            <button
              type="button"
              onClick={() => onNavigate('drives')}
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
            >
              Explore {eligibleDrives.length} Eligible Drives
            </button>
          </div>
        </div>

        {/* 4 Weighted Progress Bars */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mt-6 pt-6 border-t border-slate-100">
          {pillars.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={p.action}
              className="text-left group flex flex-col justify-between p-4 rounded-xl bg-slate-50/75 hover:bg-white border border-slate-200/80 hover:border-blue-300/90 hover:shadow-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 group-hover:text-blue-700 transition-colors leading-snug">
                  {p.label}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all shrink-0 mt-0.5" />
              </div>

              <div className="mt-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono text-xl font-bold text-slate-900 tabular-nums tracking-tight">
                    {p.score}
                    <span className="text-xs font-semibold text-slate-400 ml-0.5">%</span>
                  </span>
                  <span className="text-[11px] font-medium text-slate-400">{p.weight}</span>
                </div>
                <div className="w-full h-2 bg-slate-200/75 rounded-full overflow-hidden mt-2">
                  <div
                    className={`h-full ${p.color} rounded-full transition-all duration-300`}
                    style={{ width: `${p.score}%` }}
                  />
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Analytics Row: Performance Trajectory & Topic Weak-Area Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 min-w-0 bg-white border border-slate-200/90 shadow-2xs rounded-xl p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Performance Trajectory
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Assessment scores relative to the 75% placement benchmark (
                <span className="font-mono tabular-nums">{trendData.length}</span> sessions)
              </p>
            </div>
            <div className="flex items-center p-0.5 bg-slate-100 rounded-lg shrink-0">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'Aptitude', label: 'Aptitude' },
                  { id: 'Interview', label: 'Mock' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTrendFilter(tab.id)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                    trendFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {trendData.length > 0 ? (
            <div className="h-56 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={224}>
                <AreaChart data={trendData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="scoreGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#7C3AED" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="shortLabel" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} unit="%" />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const pt = payload[0].payload as (typeof trendData)[number];
                      const delta = pt.score - 75;
                      return (
                        <div className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs shadow-sm">
                          <p className="font-semibold text-slate-900">
                            {pt.session} · {pt.kind}
                          </p>
                          <p className="font-mono font-bold text-blue-600 tabular-nums mt-0.5">
                            {pt.score}%{' '}
                            <span className={delta >= 0 ? 'text-emerald-600' : 'text-amber-600'}>
                              ({delta >= 0 ? `+${delta}` : delta}% vs 75%)
                            </span>
                          </p>
                        </div>
                      );
                    }}
                  />
                  <ReferenceLine
                    y={75}
                    stroke="#94A3B8"
                    strokeDasharray="4 4"
                    strokeOpacity={0.8}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="#2563EB"
                    strokeWidth={2.25}
                    dot={{ r: 3.5, fill: '#2563EB', stroke: '#FFFFFF', strokeWidth: 2 }}
                    activeDot={{ r: 5, fill: '#1D4ED8', stroke: '#FFFFFF', strokeWidth: 2 }}
                    fill="url(#scoreGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-56 flex flex-col items-center justify-center text-center border border-dashed border-slate-200 rounded-lg p-6">
              <Award className="w-8 h-8 text-blue-600 mb-2" />
              <p className="text-sm font-medium text-slate-800">
                No {trendFilter === 'all' ? 'assessment' : trendFilter.toLowerCase()} sessions yet
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                Complete a timed aptitude drill or mock interview to chart your readiness curve.
              </p>
              <button
                type="button"
                onClick={() => onNavigate(trendFilter === 'Interview' ? 'interview' : 'aptitude')}
                className="mt-3 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
              >
                {trendFilter === 'Interview' ? 'Start Mock Interview' : 'Start First Test'}
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 min-w-0 bg-white border border-slate-200/90 shadow-2xs rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Topic Accuracy &amp; Weak Areas
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  68% target benchmark · purple marks weak topics
                </p>
              </div>
              <div className="flex items-center p-0.5 bg-slate-100 rounded-lg shrink-0">
                <button
                  type="button"
                  onClick={() => setTopicChartStyle('horizontal')}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                    topicChartStyle === 'horizontal'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Progress Bars
                </button>
                <button
                  type="button"
                  onClick={() => setTopicChartStyle('radar')}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                    topicChartStyle === 'radar'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Radar
                </button>
              </div>
            </div>

            <div className="h-48 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={192}>
                {topicChartStyle === 'horizontal' ? (
                  <BarChart
                    data={topicChartData}
                    layout="vertical"
                    margin={{ top: 6, right: 36, left: 10, bottom: 6 }}
                  >
                    <defs>
                      <linearGradient id="strongTopicGrad" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#2563EB" />
                        <stop offset="100%" stopColor="#4F46E5" />
                      </linearGradient>
                      <linearGradient id="weakTopicGrad" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#7C3AED" />
                        <stop offset="100%" stopColor="#A855F7" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                    <XAxis
                      type="number"
                      domain={[0, 100]}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                      unit="%"
                    />
                    <YAxis
                      type="category"
                      dataKey="category"
                      width={86}
                      tick={{ fontSize: 12, fill: '#334155', fontWeight: 500 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: '#F8FAFC' }}
                      content={({ active, payload }) => {
                        if (!active || !payload || !payload.length) return null;
                        const row = payload[0].payload as (typeof topicChartData)[number];
                        return (
                          <div className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs shadow-sm">
                            <p className="font-semibold text-slate-900">{row.category}</p>
                            <p className="font-mono text-slate-700 tabular-nums mt-0.5">
                              {row.accuracy}% ({row.correct}/{row.attempted} correct)
                            </p>
                          </div>
                        );
                      }}
                    />
                    <ReferenceLine
                      x={68}
                      stroke="#7C3AED"
                      strokeDasharray="4 4"
                      strokeOpacity={0.7}
                    />
                    <Bar
                      dataKey="accuracy"
                      radius={[0, 8, 8, 0]}
                      barSize={22}
                      background={{ fill: '#F1F5F9', radius: 8 }}
                    >
                      {topicChartData.map((entry) => (
                        <Cell
                          key={entry.category}
                          fill={entry.isWeak ? 'url(#weakTopicGrad)' : 'url(#strongTopicGrad)'}
                        />
                      ))}
                      <LabelList
                        dataKey="accuracy"
                        position="right"
                        formatter={(val: unknown) => `${val}%`}
                        style={{
                          fill: '#0F172A',
                          fontSize: 12,
                          fontWeight: 600,
                          fontFamily: 'JetBrains Mono, monospace',
                        }}
                      />
                    </Bar>
                  </BarChart>
                ) : (
                  <RadarChart cx="50%" cy="52%" outerRadius="72%" data={topicChartData}>
                    <PolarGrid stroke="#E2E8F0" />
                    <PolarAngleAxis
                      dataKey="category"
                      tick={{ fontSize: 12, fill: '#334155', fontWeight: 500 }}
                    />
                    <PolarRadiusAxis
                      angle={90}
                      domain={[0, 100]}
                      tick={{ fontSize: 10, fill: '#94A3B8' }}
                      axisLine={false}
                    />
                    <Tooltip
                      formatter={(value: unknown) => [`${value}%`, 'Accuracy']}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E2E8F0',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Radar
                      name="Accuracy"
                      dataKey="accuracy"
                      stroke="#4F46E5"
                      strokeWidth={2.5}
                      fill="#7C3AED"
                      fillOpacity={0.22}
                    />
                  </RadarChart>
                )}
              </ResponsiveContainer>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 inline-block" />
                  <span>On Target (≥68%)</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-violet-600 inline-block" />
                  <span>Needs Focus (&lt;68%)</span>
                </span>
              </div>
              <span className="font-mono text-slate-400">Target 68%</span>
            </div>
          </div>

          <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between gap-3">
            {user.weakAreas.length > 0 ? (
              <>
                <div className="flex items-center gap-2 text-xs text-slate-700">
                  <AlertTriangle className="w-4 h-4 text-violet-600 shrink-0" />
                  <span>
                    Focus area: <strong className="text-slate-900">{user.weakAreas.join(', ')}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('aptitude', user.weakAreas[0])}
                  className="text-xs font-semibold text-violet-700 hover:text-violet-800 whitespace-nowrap"
                >
                  Practice Topic →
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>All practiced aptitude categories are above target threshold.</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Row: Daily Challenge + Upcoming Eligible Drives + Recommended Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Daily Placement Challenge */}
        <div className="lg:col-span-5 bg-white border border-slate-200/90 shadow-2xs rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-violet-700">
                {challenge?.dateLabel || 'Daily Challenge'}
              </span>
              <div className="flex items-center gap-2">
                {dailyChallenges.length > 1 && (
                  <div className="flex items-center p-0.5 bg-slate-100 rounded-md">
                    {dailyChallenges.map((c, idx) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setChallengeIdx(idx);
                          setSelectedOption(null);
                          setChallengeFeedback(null);
                          setChallengeError(null);
                        }}
                        className={`px-2 py-0.5 text-[11px] font-mono rounded-sm transition-colors ${
                          challengeIdx === idx
                            ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                            : 'text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        #{idx + 1}
                      </button>
                    ))}
                  </div>
                )}
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {isChallengeDoneToday ? 'Completed' : '+1 Streak'}
                </span>
              </div>
            </div>
            {challenge && (
              <>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  {challenge.title}
                </h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">{challenge.question}</p>

                <div className="space-y-2 mt-4">
                  {challenge.options.map((opt, idx) => {
                    const chosen = selectedOption === idx;
                    const showSolution = Boolean(challengeFeedback) || isChallengeDoneToday;
                    const isRight = showSolution && idx === challenge.correctIndex;
                    const isWrongChosen = challengeFeedback && chosen && !challengeFeedback.correct;
                    return (
                      <button
                        key={`${challenge.id}-${idx}`}
                        type="button"
                        disabled={showSolution}
                        onClick={() => setSelectedOption(idx)}
                        className={`w-full text-left px-3.5 py-2 text-sm rounded-lg border transition-colors ${
                          isRight
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-900 font-medium'
                            : isWrongChosen
                            ? 'border-red-400 bg-red-50 text-red-900'
                            : chosen
                            ? 'border-blue-600 bg-blue-50 text-blue-900 font-medium'
                            : 'border-slate-200 hover:border-slate-300 text-slate-700'
                        }`}
                      >
                        <span className="font-mono text-xs text-slate-400 mr-2">
                          {String.fromCharCode(65 + idx)}.
                        </span>
                        {opt}
                      </button>
                    );
                  })}
                </div>

                {challengeError && (
                  <p className="mt-3 text-xs text-red-600">{challengeError}</p>
                )}

                {challengeFeedback || isChallengeDoneToday ? (
                  <div className="mt-4 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed">
                    <strong
                      className={
                        challengeFeedback && !challengeFeedback.correct
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                      }
                    >
                      {challengeFeedback
                        ? challengeFeedback.correct
                          ? 'Correct! '
                          : 'Review: '
                        : 'Completed · Solution: '}
                    </strong>
                    {challengeFeedback?.explanation ?? challenge.explanation}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleSolveChallenge}
                    disabled={selectedOption === null || submittingChallenge}
                    className="mt-4 w-full py-2 px-4 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors"
                  >
                    {submittingChallenge ? 'Checking...' : 'Check Daily Answer'}
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Upcoming Placement Drives */}
        <div className="lg:col-span-4 bg-white border border-slate-200/90 shadow-2xs rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Upcoming Campus Drives
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('drives')}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap"
              >
                View All →
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {drives.slice(0, 4).map((drive) => {
                const isEligible =
                  user.cgpa >= drive.minCgpa && drive.eligibleBranches.includes(user.branch);
                const applied = user.appliedDriveIds.includes(drive.id);
                return (
                  <div key={drive.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {drive.company} · {drive.ctc}
                      </p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {drive.role} · Due {drive.deadline}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                        applied
                          ? 'text-emerald-700'
                          : isEligible
                          ? 'text-blue-600'
                          : 'text-slate-400'
                      }`}
                    >
                      {applied ? 'Applied' : isEligible ? 'Eligible' : `Min ${drive.minCgpa}`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('drives')}
            className="mt-5 w-full py-2 px-4 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors flex items-center justify-center gap-1.5"
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Open Placement Portal</span>
          </button>
        </div>

        {/* Recommended Next Activities */}
        <div className="lg:col-span-3 bg-white border border-slate-200/90 shadow-2xs rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 mb-4">
              Recommended Actions
            </h3>
            <div className="space-y-4">
              {recommendations.map((rec, i) => (
                <div key={rec.title} className={i > 0 ? 'pt-4 border-t border-slate-100' : ''}>
                  <p className="text-sm font-semibold text-slate-900">{rec.title}</p>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">{rec.detail}</p>
                  <button
                    type="button"
                    onClick={rec.onClick}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                  >
                    <span>{rec.cta}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-3 gap-2 text-center">
            <button
              type="button"
              onClick={() => onNavigate('analyzer')}
              className="p-2 rounded-lg hover:bg-slate-50 text-slate-600 hover:text-blue-600 transition-colors"
              title="AI Resume Analyzer"
            >
              <FileSearch className="w-4 h-4 mx-auto" />
              <span className="block text-[11px] mt-1">Analyzer</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('interview')}
              className="p-2 rounded-lg hover:bg-slate-50 text-slate-600 hover:text-blue-600 transition-colors"
              title="Mock Interview"
            >
              <MessageSquare className="w-4 h-4 mx-auto" />
              <span className="block text-[11px] mt-1">Interview</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('skills')}
              className="p-2 rounded-lg hover:bg-slate-50 text-slate-600 hover:text-blue-600 transition-colors"
              title="Career Roadmap"
            >
              <Compass className="w-4 h-4 mx-auto" />
              <span className="block text-[11px] mt-1">Roadmap</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
