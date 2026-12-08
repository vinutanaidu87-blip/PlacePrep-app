import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import type { AptitudeCategory, AptitudeQuestion, PlacementDrive, StudentProfile } from '../types';

interface AdminDashboardProps {
  onDrivesChanged: (drives: PlacementDrive[]) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onDrivesChanged }) => {
  const [tab, setTab] = useState<'students' | 'drives' | 'questions'>('students');
  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [drives, setDrives] = useState<PlacementDrive[]>([]);
  const [questions, setQuestions] = useState<AptitudeQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [studentSearch, setStudentSearch] = useState('');
  const [studentSort, setStudentSort] = useState<'readiness' | 'cgpa' | 'name'>('readiness');
  const [selectedStudent, setSelectedStudent] = useState<StudentProfile | null>(null);

  // New Drive Form
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [ctc, setCtc] = useState('');
  const [location, setLocation] = useState('Bengaluru');
  const [workMode, setWorkMode] = useState<'Hybrid' | 'Remote' | 'On-site'>('Hybrid');
  const [minCgpa, setMinCgpa] = useState('7.5');
  const [deadline, setDeadline] = useState('2026-12-30');
  const [eligibleBranches, setEligibleBranches] = useState<string[]>([
    'Computer Science & Engineering',
    'Information Technology',
  ]);
  const [skillsStr, setSkillsStr] = useState('TypeScript, React, SQL');
  const [description, setDescription] = useState('');

  // New Question Form
  const [qCategory, setQCategory] = useState<AptitudeCategory>('Quantitative');
  const [qTopic, setQTopic] = useState('Probability');
  const [qText, setQText] = useState('');
  const [optA, setOptA] = useState('');
  const [optB, setOptB] = useState('');
  const [optC, setOptC] = useState('');
  const [optD, setOptD] = useState('');
  const [correctIdx, setCorrectIdx] = useState(0);
  const [qExplanation, setQExplanation] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.adminOverview();
        setStudents(res.students);
        setDrives(res.drives);
        setQuestions(res.questions);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load coordinator overview.');
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  const avgReadiness =
    students.length > 0
      ? Math.round(students.reduce((acc, s) => acc + s.readiness.overall, 0) / students.length)
      : 0;

  const distributionData = [
    { range: '0–49%', count: students.filter((s) => s.readiness.overall < 50).length },
    {
      range: '50–69%',
      count: students.filter((s) => s.readiness.overall >= 50 && s.readiness.overall < 70).length,
    },
    {
      range: '70–84%',
      count: students.filter((s) => s.readiness.overall >= 70 && s.readiness.overall < 85).length,
    },
    { range: '85–100%', count: students.filter((s) => s.readiness.overall >= 85).length },
  ];

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2800);
  };

  const handleCreateDrive = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (eligibleBranches.length === 0) {
      setError('Select at least one eligible branch.');
      return;
    }
    try {
      const res = await api.adminCreateDrive({
        company,
        role,
        ctc,
        location,
        workMode,
        minCgpa: Number(minCgpa) || 7.0,
        eligibleBranches,
        deadline,
        requiredSkills: skillsStr
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        description,
      });
      const updated = [res.drive, ...drives];
      setDrives(updated);
      onDrivesChanged(updated);
      setCompany('');
      setRole('');
      setCtc('');
      setDescription('');
      showNotice(`Published ${res.drive.company} drive.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create drive.');
    }
  };

  const handleDeleteDrive = async (id: string) => {
    try {
      await api.adminDeleteDrive(id);
      const updated = drives.filter((d) => d.id !== id);
      setDrives(updated);
      onDrivesChanged(updated);
      showNotice('Placement drive removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete drive.');
    }
  };

  const handleCreateQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await api.adminCreateQuestion({
        category: qCategory,
        topic: qTopic,
        difficulty: 'Medium',
        question: qText,
        options: [optA, optB, optC, optD],
        correctIndex: correctIdx,
        explanation: qExplanation,
      });
      setQuestions([res.question, ...questions]);
      setQText('');
      setOptA('');
      setOptB('');
      setOptC('');
      setOptD('');
      setQExplanation('');
      showNotice('Added question to aptitude bank.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add question.');
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    try {
      await api.adminDeleteQuestion(id);
      setQuestions(questions.filter((q) => q.id !== id));
      showNotice('Question removed from bank.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete question.');
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-slate-200/90 shadow-2xs rounded-xl p-8 text-sm text-slate-500">
        Loading Placement Coordinator workspace...
      </div>
    );
  }

  const filteredStudents = students
    .filter(
      (s) =>
        s.name.toLowerCase().includes(studentSearch.toLowerCase()) ||
        s.branch.toLowerCase().includes(studentSearch.toLowerCase()) ||
        s.targetRole.toLowerCase().includes(studentSearch.toLowerCase())
    )
    .sort((a, b) => {
      if (studentSort === 'cgpa') return b.cgpa - a.cgpa;
      if (studentSort === 'name') return a.name.localeCompare(b.name);
      return b.readiness.overall - a.readiness.overall;
    });

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/90 shadow-2xs rounded-xl p-5">
          <p className="text-xs text-slate-500">Registered Students</p>
          <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {students.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200/90 shadow-2xs rounded-xl p-5">
          <p className="text-xs text-slate-500">Cohort Avg Readiness</p>
          <p className="font-mono text-2xl font-bold text-blue-600 tabular-nums mt-1">
            {avgReadiness}%
          </p>
        </div>
        <div className="bg-white border border-slate-200/90 shadow-2xs rounded-xl p-5">
          <p className="text-xs text-slate-500">Active Campus Drives</p>
          <p className="font-mono text-2xl font-bold text-violet-700 tabular-nums mt-1">
            {drives.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200/90 shadow-2xs rounded-xl p-5">
          <p className="text-xs text-slate-500">Aptitude Bank</p>
          <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {questions.length}
          </p>
        </div>
      </div>

      {/* Readiness Distribution + Tab Switcher */}
      <div className="bg-white border border-slate-200/90 shadow-2xs rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Cohort Readiness Distribution
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Student distribution across placement readiness score bands
            </p>
          </div>

          <div className="flex items-center p-1 bg-slate-100 rounded-lg">
            {[
              { id: 'students', label: 'Students' },
              { id: 'drives', label: 'Manage Drives' },
              { id: 'questions', label: 'Question Bank' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as 'students' | 'drives' | 'questions')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="h-44 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={176}>
            <BarChart data={distributionData} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="range" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
              <Tooltip />
              <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} maxBarSize={48} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700">
          {error}
        </div>
      )}

      {notice && (
        <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50 text-xs text-emerald-800 font-medium">
          {notice}
        </div>
      )}

      {/* Tab 1: Student Directory */}
      {tab === 'students' && (
        <div className="bg-white border border-slate-200/90 shadow-2xs rounded-xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Student Cohort Directory
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Click any student row to inspect readiness pillars and flagged weak areas
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <select
                value={studentSort}
                onChange={(e) => setStudentSort(e.target.value as 'readiness' | 'cgpa' | 'name')}
                className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
              >
                <option value="readiness">Sort: Readiness ↓</option>
                <option value="cgpa">Sort: CGPA ↓</option>
                <option value="name">Sort: Name A–Z</option>
              </select>
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Filter by name, branch, role..."
                className="px-3.5 py-2 text-xs border border-slate-200 rounded-lg w-full sm:w-56"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="pb-2.5 font-medium">Student</th>
                  <th className="pb-2.5 font-medium">Branch</th>
                  <th className="pb-2.5 font-medium">Target Role</th>
                  <th className="pb-2.5 font-medium text-right">CGPA</th>
                  <th className="pb-2.5 font-medium text-right">Applied</th>
                  <th className="pb-2.5 font-medium text-right">Readiness</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.map((stu) => {
                  const isSelected = selectedStudent?.id === stu.id;
                  return (
                    <tr
                      key={stu.id}
                      onClick={() => setSelectedStudent(isSelected ? null : stu)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-blue-50/60' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <td className="py-3">
                        <p className="font-semibold text-slate-900">{stu.name}</p>
                        <p className="text-xs text-slate-500">{stu.email}</p>
                      </td>
                      <td className="py-3 text-xs text-slate-700">{stu.branch}</td>
                      <td className="py-3 text-xs text-slate-600">{stu.targetRole}</td>
                      <td className="py-3 text-right font-mono tabular-nums text-slate-800">
                        {stu.cgpa.toFixed(2)}
                      </td>
                      <td className="py-3 text-right font-mono tabular-nums text-slate-600">
                        {stu.appliedDriveIds.length}
                      </td>
                      <td className="py-3 text-right font-mono font-semibold tabular-nums text-blue-600">
                        {stu.readiness.overall}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {selectedStudent && (
            <div className="mt-5 pt-5 border-t border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-5">
              <div className="md:col-span-5 space-y-2">
                <p className="text-xs font-semibold text-violet-700">
                  Student Readiness Detail · {selectedStudent.branch}
                </p>
                <h4 className="font-display text-base font-bold text-slate-900">
                  {selectedStudent.name}
                </h4>
                <p className="text-xs text-slate-600">
                  Target: {selectedStudent.targetRole} · CGPA{' '}
                  <span className="font-mono tabular-nums">{selectedStudent.cgpa.toFixed(2)}</span> ·{' '}
                  Streak{' '}
                  <span className="font-mono tabular-nums">{selectedStudent.streakDays}d</span>
                </p>
                <p className="text-xs text-slate-500">
                  <strong className="text-slate-700">Skills:</strong>{' '}
                  {selectedStudent.skills.join(' · ') || 'None listed'}
                </p>
                <p className="text-xs text-slate-500">
                  <strong className="text-slate-700">Weak Areas:</strong>{' '}
                  {selectedStudent.weakAreas.length > 0
                    ? selectedStudent.weakAreas.join(', ')
                    : 'No weak areas flagged'}
                </p>
              </div>
              <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Aptitude', value: selectedStudent.readiness.aptitude },
                  { label: 'Resume', value: selectedStudent.readiness.resume },
                  { label: 'Interview', value: selectedStudent.readiness.interview },
                  { label: 'Skills', value: selectedStudent.readiness.skills },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-center"
                  >
                    <p className="text-xs text-slate-500">{metric.label}</p>
                    <p className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-1">
                      {metric.value}%
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Manage Drives */}
      {tab === 'drives' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreateDrive}
            className="lg:col-span-5 min-w-0 bg-white border border-slate-200 rounded-xl p-6 space-y-3"
          >
            <h3 className="font-display text-base font-semibold text-slate-900">
              Publish New Placement Drive
            </h3>
            <input
              type="text"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Company Name (e.g. Stripe)"
              required
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="Job Role (e.g. Backend Engineer)"
              required
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={ctc}
                onChange={(e) => setCtc(e.target.value)}
                placeholder="CTC (e.g. 25 LPA)"
                required
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="number"
                step="0.1"
                value={minCgpa}
                onChange={(e) => setMinCgpa(e.target.value)}
                placeholder="Min CGPA"
                className="px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Location"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <select
                value={workMode}
                onChange={(e) => setWorkMode(e.target.value as 'Hybrid' | 'Remote' | 'On-site')}
                className="px-2.5 py-2 text-sm bg-white border border-slate-200 rounded-lg"
              >
                <option value="Hybrid">Hybrid</option>
                <option value="Remote">Remote</option>
                <option value="On-site">On-site</option>
              </select>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                required
                className="px-2.5 py-2 text-xs font-mono border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-700 mb-1.5">Eligible Branches</p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Computer Science & Engineering',
                  'Information Technology',
                  'Electronics & Communication',
                  'Mechanical Engineering',
                ].map((b) => {
                  const selected = eligibleBranches.includes(b);
                  return (
                    <button
                      key={b}
                      type="button"
                      onClick={() =>
                        setEligibleBranches((prev) =>
                          prev.includes(b) ? prev.filter((item) => item !== b) : [...prev, b]
                        )
                      }
                      className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors ${
                        selected
                          ? 'border-blue-600 bg-blue-50 text-blue-700'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {b.split(' ')[0]} {b.includes('Engineering') ? b.split(' ')[1] : 'Tech'}
                    </button>
                  );
                })}
              </div>
            </div>
            <input
              type="text"
              value={skillsStr}
              onChange={(e) => setSkillsStr(e.target.value)}
              placeholder="Required skills (comma-separated)"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Role summary & recruitment notes..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg"
            >
              <Plus className="w-4 h-4" />
              <span>Add Placement Drive</span>
            </button>
          </form>

          <div className="lg:col-span-7 min-w-0 bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Active Drives ({drives.length})
            </h3>
            <div className="divide-y divide-slate-100">
              {drives.map((d) => (
                <div key={d.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {d.company} · {d.role}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {d.ctc} · Min CGPA {d.minCgpa} · Deadline {d.deadline} · {d.applicantsCount}{' '}
                      applicants
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteDrive(d.id)}
                    className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 shrink-0"
                    title="Delete drive"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Question Bank */}
      {tab === 'questions' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreateQuestion}
            className="lg:col-span-5 min-w-0 bg-white border border-slate-200 rounded-xl p-6 space-y-3"
          >
            <h3 className="font-display text-base font-semibold text-slate-900">
              Add Aptitude MCQ
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={qCategory}
                onChange={(e) => setQCategory(e.target.value as AptitudeCategory)}
                className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
              >
                <option value="Quantitative">Quantitative</option>
                <option value="Logical">Logical</option>
                <option value="Verbal">Verbal</option>
              </select>
              <input
                type="text"
                value={qTopic}
                onChange={(e) => setQTopic(e.target.value)}
                placeholder="Topic (e.g. Syllogisms)"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <textarea
              rows={3}
              value={qText}
              onChange={(e) => setQText(e.target.value)}
              placeholder="Enter question statement..."
              required
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={optA}
                onChange={(e) => setOptA(e.target.value)}
                placeholder="Option A"
                required
                className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                value={optB}
                onChange={(e) => setOptB(e.target.value)}
                placeholder="Option B"
                required
                className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                value={optC}
                onChange={(e) => setOptC(e.target.value)}
                placeholder="Option C"
                required
                className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                value={optD}
                onChange={(e) => setOptD(e.target.value)}
                placeholder="Option D"
                required
                className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Correct Option
              </label>
              <select
                value={correctIdx}
                onChange={(e) => setCorrectIdx(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
              >
                <option value={0}>Option A</option>
                <option value={1}>Option B</option>
                <option value={2}>Option C</option>
                <option value={3}>Option D</option>
              </select>
            </div>
            <textarea
              rows={2}
              value={qExplanation}
              onChange={(e) => setQExplanation(e.target.value)}
              placeholder="Step-by-step explanation..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg"
            >
              <Plus className="w-4 h-4" />
              <span>Add Question to Bank</span>
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-3 max-h-[540px] overflow-y-auto">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Question Bank ({questions.length})
            </h3>
            <div className="divide-y divide-slate-100">
              {questions.map((q) => (
                <div key={q.id} className="py-3 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-violet-700">
                      {q.category} · {q.topic} · {q.difficulty}
                    </p>
                    <p className="text-sm text-slate-900 mt-0.5">{q.question}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteQuestion(q.id)}
                    className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 shrink-0"
                    title="Delete question"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
