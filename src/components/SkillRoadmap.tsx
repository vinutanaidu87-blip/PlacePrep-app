import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Compass,
  ExternalLink,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { api } from '../lib/api';
import type { LearningResource, StudentProfile } from '../types';

interface SkillRoadmapProps {
  user: StudentProfile;
  resources: LearningResource[];
  onUserUpdated: (user: StudentProfile) => void;
}

type TrackFilter = 'All' | LearningResource['track'];

export const SkillRoadmap: React.FC<SkillRoadmapProps> = ({
  user,
  resources,
  onUserUpdated,
}) => {
  const [track, setTrack] = useState<TrackFilter>('All');
  const [goalRole, setGoalRole] = useState(user.targetRole);
  const [generating, setGenerating] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setGoalRole(user.targetRole);
  }, [user.id, user.targetRole]);

  const filteredResources =
    track === 'All' ? resources : resources.filter((r) => r.track === track);

  const completionPct =
    resources.length > 0
      ? Math.round((user.completedResourceIds.length / resources.length) * 100)
      : 0;

  const handleGenerateRoadmap = async () => {
    setError(null);
    setGenerating(true);
    try {
      const res = await api.generateRoadmap(goalRole.trim() || user.targetRole);
      onUserUpdated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate career roadmap.');
    } finally {
      setGenerating(false);
    }
  };

  const toggleResource = async (resourceId: string) => {
    setSavingId(resourceId);
    const exists = user.completedResourceIds.includes(resourceId);
    const nextIds = exists
      ? user.completedResourceIds.filter((id) => id !== resourceId)
      : [...user.completedResourceIds, resourceId];

    try {
      const res = await api.updateProfile({ completedResourceIds: nextIds });
      onUserUpdated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update resource progress.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Personalized AI Career Roadmap */}
      <div className="bg-white border border-slate-200/90 shadow-2xs rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-violet-700">
              Personalized Career Roadmap · Tailored to your skills &amp; weak areas
            </p>
            <h2 className="font-display text-lg font-bold text-slate-900 mt-0.5">
              8-Week Placement Execution Plan
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
            <input
              type="text"
              value={goalRole}
              onChange={(e) => setGoalRole(e.target.value)}
              placeholder="Target Role"
              className="px-3.5 py-2 text-xs bg-white border border-slate-200 rounded-lg w-full sm:w-60 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
            <button
              type="button"
              onClick={handleGenerateRoadmap}
              disabled={generating}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-60 rounded-lg whitespace-nowrap"
            >
              {generating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Building Plan...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{user.roadmap ? 'Regenerate AI Roadmap' : 'Generate AI Roadmap'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700">
            {error}
          </div>
        )}

        {user.roadmap ? (
          <div className="space-y-5">
            <p className="text-sm text-slate-600 leading-relaxed">{user.roadmap.summary}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {user.roadmap.phases.map((phase, idx) => (
                <div
                  key={phase.phase}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-blue-600">
                        {phase.timeframe}
                      </span>
                      <span className="font-mono text-slate-400 tabular-nums">
                        0{idx + 1}
                      </span>
                    </div>
                    <h3 className="font-display text-sm font-bold text-slate-900 mt-1">
                      {phase.phase}
                    </h3>
                    <p className="text-xs font-medium text-violet-700 mt-0.5">{phase.focusArea}</p>
                    <ul className="mt-3 space-y-1.5 text-xs text-slate-700">
                      {phase.milestones.map((m) => (
                        <li key={m}>• {m}</li>
                      ))}
                    </ul>
                  </div>
                  <p className="pt-2 border-t border-slate-200 text-[11px] text-slate-600">
                    <strong className="text-slate-800">Daily habit:</strong>{' '}
                    {phase.recommendedPractice}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="p-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Compass className="w-8 h-8 text-violet-600 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Generate your tailored 8-week roadmap
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Uses your target role ({user.targetRole}), current skills ({user.skills.slice(0, 4).join(', ')}), and weak aptitude areas ({user.weakAreas.join(', ') || 'none'}).
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleGenerateRoadmap}
              disabled={generating}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap shrink-0"
            >
              Create My Roadmap
            </button>
          </div>
        )}
      </div>

      {/* Curated Skill & Learning Resources */}
      <div className="bg-white border border-slate-200/90 shadow-2xs rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Skill Development Library
            </h2>
            <p className="text-sm text-slate-500">
              Mark completed courses and practice sheets to advance your Readiness Score (
              <span className="font-mono tabular-nums text-slate-700 font-medium">
                {user.completedResourceIds.length}/{resources.length}
              </span>{' '}
              completed · <span className="font-mono tabular-nums text-blue-600 font-semibold">{completionPct}%</span>).
            </p>
            <div className="w-64 max-w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-600 to-violet-600 rounded-full transition-all duration-300"
                style={{ width: `${completionPct}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center p-1 bg-slate-100 rounded-lg">
            {(
              [
                'All',
                'Full-Stack Engineering',
                'Data & ML',
                'Core CS & Systems',
                'Product & Analytics',
              ] as TrackFilter[]
            ).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTrack(t)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  track === t
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredResources.map((res) => {
            const done = user.completedResourceIds.includes(res.id);
            return (
              <div
                key={res.id}
                className={`p-5 rounded-xl border flex flex-col justify-between space-y-4 transition-colors ${
                  done ? 'border-emerald-200 bg-emerald-50/25' : 'border-slate-200 bg-white'
                }`}
              >
                <div>
                  <p className="text-xs font-medium text-violet-700">
                    {res.track} · {res.type} · <span className="font-mono tabular-nums">{res.duration}</span>
                  </p>
                  <h3 className="font-display text-base font-semibold text-slate-900 mt-1">
                    {res.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">{res.provider}</p>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">{res.description}</p>
                  <p className="text-[11px] text-slate-500 mt-3">
                    Skills: {res.skillsCovered.join(' · ')}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={savingId === res.id}
                    onClick={() => toggleResource(res.id)}
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                      done ? 'text-emerald-700' : 'text-slate-700 hover:text-blue-600'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-400" />
                    )}
                    <span>{done ? 'Completed' : 'Mark Complete'}</span>
                  </button>

                  <a
                    href={res.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap"
                  >
                    <span>Open Guide</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
