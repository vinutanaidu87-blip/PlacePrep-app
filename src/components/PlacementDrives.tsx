import React, { useState } from 'react';
import { Briefcase, Calendar, CheckCircle2, MapPin, Search } from 'lucide-react';
import { api } from '../lib/api';
import type { PlacementDrive, StudentProfile } from '../types';

interface PlacementDrivesProps {
  user: StudentProfile;
  drives: PlacementDrive[];
  onUserUpdated: (user: StudentProfile) => void;
  onDrivesUpdated: (drives: PlacementDrive[]) => void;
  onPracticeCompany?: (company: string) => void;
}

export const PlacementDrives: React.FC<PlacementDrivesProps> = ({
  user,
  drives,
  onUserUpdated,
  onDrivesUpdated,
  onPracticeCompany,
}) => {
  const [filter, setFilter] = useState<'all' | 'eligible' | 'applied'>('all');
  const [search, setSearch] = useState('');
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const checkEligibility = (drive: PlacementDrive) => {
    const cgpaOk = user.cgpa >= drive.minCgpa;
    const branchOk = drive.eligibleBranches.includes(user.branch);
    return {
      eligible: cgpaOk && branchOk,
      reason: !cgpaOk
        ? `Requires ${drive.minCgpa.toFixed(1)} CGPA`
        : !branchOk
        ? 'Branch restricted'
        : 'Eligible',
    };
  };

  const filteredDrives = drives.filter((d) => {
    const { eligible } = checkEligibility(d);
    const applied = user.appliedDriveIds.includes(d.id);
    if (filter === 'eligible' && !eligible) return false;
    if (filter === 'applied' && !applied) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        d.company.toLowerCase().includes(q) ||
        d.role.toLowerCase().includes(q) ||
        d.requiredSkills.some((s) => s.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const handleApply = async (driveId: string) => {
    setError(null);
    setApplyingId(driveId);
    try {
      const res = await api.applyDrive(driveId);
      onUserUpdated(res.user);
      onDrivesUpdated(drives.map((d) => (d.id === driveId ? res.drive : d)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to apply to drive.');
    } finally {
      setApplyingId(null);
    }
  };

  const eligibleCount = drives.filter((d) => checkEligibility(d).eligible).length;
  const appliedCount = drives.filter((d) => user.appliedDriveIds.includes(d.id)).length;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200/90 shadow-2xs rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Campus Placement Opportunities
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Live eligibility computed against your CGPA (<span className="font-mono tabular-nums">{user.cgpa.toFixed(2)}</span>) and branch ({user.branch}).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
            <div className="relative w-full sm:w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search company, role, skill..."
                className="pl-9 pr-3.5 py-2 text-xs bg-white border border-slate-200 rounded-lg w-full focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div className="flex items-center p-1 bg-slate-100 rounded-lg">
              {[
                { id: 'all', label: `All (${drives.length})` },
                { id: 'eligible', label: `Eligible (${eligibleCount})` },
                { id: 'applied', label: `Applied (${appliedCount})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id as 'all' | 'eligible' | 'applied')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    filter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-100 text-xs">
          <div>
            <p className="text-slate-500">Eligible Drives</p>
            <p className="font-mono text-lg font-bold text-blue-600 tabular-nums mt-0.5">
              {eligibleCount} / {drives.length}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Applications Submitted</p>
            <p className="font-mono text-lg font-bold text-emerald-700 tabular-nums mt-0.5">
              {appliedCount}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Profile Skills Indexed</p>
            <p className="font-mono text-lg font-bold text-violet-700 tabular-nums mt-0.5">
              {user.skills.length}
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {filteredDrives.map((drive) => {
          const { eligible, reason } = checkEligibility(drive);
          const applied = user.appliedDriveIds.includes(drive.id);
          const doesSkillMatch = (reqSkill: string) => {
            const reqTokens = reqSkill
              .toLowerCase()
              .split(/[\s/,+]+/)
              .filter(Boolean);
            return user.skills.some((userSkill) => {
              const s = userSkill.toLowerCase().trim();
              if (!s) return false;
              const reqLower = reqSkill.toLowerCase();
              if (s.length <= 2) {
                return reqTokens.includes(s);
              }
              return reqLower.includes(s) || s.includes(reqLower);
            });
          };
          const matchedSkills = drive.requiredSkills.filter(doesSkillMatch);
          const matchPct =
            drive.requiredSkills.length > 0
              ? Math.round((matchedSkills.length / drive.requiredSkills.length) * 100)
              : 0;

          return (
            <div
              key={drive.id}
              className="bg-white border border-slate-200/90 shadow-2xs rounded-xl p-6 flex flex-col justify-between space-y-5"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-violet-700">
                      {drive.workMode} · Min CGPA{' '}
                      <span className="font-mono tabular-nums">{drive.minCgpa.toFixed(1)}</span> ·{' '}
                      <span className="font-mono tabular-nums">{drive.applicantsCount}</span> applicants
                    </p>
                    <h3 className="font-display text-xl font-bold text-slate-900 mt-1">
                      {drive.company}
                    </h3>
                    <p className="text-sm font-medium text-slate-700">{drive.role}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-lg font-bold text-blue-600 tabular-nums">
                      {drive.ctc}
                    </p>
                    <p
                      className={`text-xs font-medium mt-0.5 ${
                        applied
                          ? 'text-emerald-700'
                          : eligible
                          ? 'text-slate-600'
                          : 'text-amber-700'
                      }`}
                    >
                      {applied ? 'Application Submitted' : reason}
                    </p>
                  </div>
                </div>

                <p className="text-sm text-slate-600 leading-relaxed">{drive.description}</p>

                <div className="pt-2 space-y-1.5 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{drive.location}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>
                      Apply by <strong className="font-mono tabular-nums">{drive.deadline}</strong> · Drive date{' '}
                      <span className="font-mono tabular-nums">{drive.driveDate}</span>
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-slate-800">Required Skills:</strong>{' '}
                      {drive.requiredSkills.map((req, idx) => {
                        const hasSkill = matchedSkills.includes(req);
                        return (
                          <span key={req}>
                            {idx > 0 && ' · '}
                            <span className={hasSkill ? 'text-emerald-700 font-medium' : 'text-slate-600'}>
                              {req}
                            </span>
                          </span>
                        );
                      })}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="truncate">
                      <strong className="text-slate-700">Selection Rounds:</strong>{' '}
                      {drive.rounds.join(' → ')}
                    </span>
                    <span className="font-mono text-[11px] text-blue-700 shrink-0 tabular-nums">
                      {matchedSkills.length}/{drive.requiredSkills.length} skills match
                    </span>
                  </div>
                  <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full transition-all duration-300"
                      style={{ width: `${matchPct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-xs text-slate-500 truncate min-w-0">
                  Eligible: {drive.eligibleBranches.join(', ')}
                </span>

                <div className="flex items-center gap-2 shrink-0">
                  {onPracticeCompany && (
                    <button
                      type="button"
                      onClick={() => onPracticeCompany(drive.company)}
                      className="px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                    >
                      Prep Interview
                    </button>
                  )}

                  {applied ? (
                    <span className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg whitespace-nowrap shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Applied</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!eligible || applyingId === drive.id}
                      onClick={() => handleApply(drive.id)}
                      className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      {applyingId === drive.id
                        ? 'Submitting...'
                        : eligible
                        ? 'Apply Now'
                        : 'Not Eligible'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {filteredDrives.length === 0 && (
          <div className="lg:col-span-2 bg-white border border-slate-200/90 shadow-2xs rounded-xl p-10 text-center text-sm text-slate-500">
            No placement drives match your current search or filter criteria.
          </div>
        )}
      </div>
    </div>
  );
};
