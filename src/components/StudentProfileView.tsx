import React, { useEffect, useState } from 'react';
import { Check, Plus, Save } from 'lucide-react';
import { api } from '../lib/api';
import type { StudentProfile } from '../types';

interface StudentProfileViewProps {
  user: StudentProfile;
  onUserUpdated: (user: StudentProfile) => void;
}

const BRANCH_OPTIONS = [
  'Computer Science & Engineering',
  'Information Technology',
  'Electronics & Communication',
  'Electrical Engineering',
  'Mechanical Engineering',
];

export const StudentProfileView: React.FC<StudentProfileViewProps> = ({ user, onUserUpdated }) => {
  const [name, setName] = useState(user.name);
  const [branch, setBranch] = useState(user.branch);
  const [graduationYear, setGraduationYear] = useState(user.graduationYear);
  const [cgpa, setCgpa] = useState(user.cgpa.toFixed(2));
  const [targetRole, setTargetRole] = useState(user.targetRole);
  const [college, setCollege] = useState(user.college);
  const [phone, setPhone] = useState(user.phone);
  const [linkedin, setLinkedin] = useState(user.linkedin);
  const [github, setGithub] = useState(user.github);
  const [skills, setSkills] = useState<string[]>(user.skills);
  const [newSkill, setNewSkill] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setName(user.name);
    setBranch(user.branch);
    setGraduationYear(user.graduationYear);
    setCgpa(user.cgpa.toFixed(2));
    setTargetRole(user.targetRole);
    setCollege(user.college);
    setPhone(user.phone);
    setLinkedin(user.linkedin);
    setGithub(user.github);
    setSkills(user.skills);
  }, [user.id]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    const parsedCgpa = Number(cgpa);
    if (Number.isNaN(parsedCgpa) || parsedCgpa < 0 || parsedCgpa > 10) {
      setError('CGPA must be between 0.0 and 10.0.');
      return;
    }
    const parsedGradYear = Number(graduationYear);
    if (Number.isNaN(parsedGradYear) || parsedGradYear < 2020 || parsedGradYear > 2035) {
      setError('Please enter a valid graduation year between 2020 and 2035.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.updateProfile({
        name: name.trim(),
        branch,
        graduationYear: parsedGradYear,
        cgpa: parsedCgpa,
        targetRole: targetRole.trim(),
        college: college.trim(),
        phone: phone.trim(),
        linkedin: linkedin.trim(),
        github: github.trim(),
        skills,
      });
      onUserUpdated(res.user);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const addSkill = () => {
    const t = newSkill.trim();
    if (!t || skills.includes(t)) return;
    setSkills([...skills, t]);
    setNewSkill('');
  };

  return (
    <div className="max-w-4xl space-y-6">
      <form onSubmit={handleSave} className="bg-white border border-slate-200/90 shadow-2xs rounded-xl p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Student Academic & Career Profile
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Your CGPA and branch determine live campus placement drive eligibility.
            </p>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg whitespace-nowrap"
          >
            {saved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
            <span>{saving ? 'Saving...' : saved ? 'Profile Saved' : 'Save Changes'}</span>
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
            <input
              type="email"
              value={user.email}
              disabled
              className="w-full px-3.5 py-2 text-sm bg-slate-50 text-slate-500 border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Academic Branch</label>
            <select
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg"
            >
              {!BRANCH_OPTIONS.includes(branch) && <option value={branch}>{branch}</option>}
              {BRANCH_OPTIONS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">CGPA (out of 10)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="10"
              value={cgpa}
              onChange={(e) => setCgpa(e.target.value)}
              className="w-full px-3.5 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Graduation Year</label>
            <input
              type="number"
              value={graduationYear}
              onChange={(e) => setGraduationYear(Number(e.target.value))}
              className="w-full px-3.5 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Target Job Role</label>
            <input
              type="text"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Institution</label>
            <input
              type="text"
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">LinkedIn URL</label>
            <input
              type="text"
              value={linkedin}
              onChange={(e) => setLinkedin(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">GitHub URL</label>
            <input
              type="text"
              value={github}
              onChange={(e) => setGithub(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100">
          <label className="block text-xs font-medium text-slate-700 mb-2">
            Verified Technical Skills
          </label>
          <div className="flex gap-2 mb-3">
            <input
              type="text"
              value={newSkill}
              onChange={(e) => setNewSkill(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSkill())}
              placeholder="Add skill (e.g. Kubernetes, GraphQL)..."
              className="flex-1 max-w-sm px-3.5 py-2 text-xs border border-slate-200 rounded-lg"
            />
            <button
              type="button"
              onClick={addSkill}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {skills.map((skill) => (
              <button
                key={skill}
                type="button"
                onClick={() => setSkills(skills.filter((s) => s !== skill))}
                className="px-2.5 py-1 text-xs bg-slate-100 hover:bg-red-50 hover:text-red-700 text-slate-700 rounded-md transition-colors"
              >
                {skill} ×
              </button>
            ))}
          </div>
        </div>
      </form>
    </div>
  );
};
