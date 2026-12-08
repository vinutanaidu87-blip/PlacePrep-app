import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Eye, EyeOff, GraduationCap, ShieldCheck } from 'lucide-react';
import { api, setStoredToken } from '../lib/api';
import type { StudentProfile } from '../types';

interface AuthScreenProps {
  onAuthenticated: (user: StudentProfile) => void;
}

const BRANCH_OPTIONS = [
  'Computer Science & Engineering',
  'Information Technology',
  'Electronics & Communication',
  'Electrical Engineering',
  'Mechanical Engineering',
];

const ROLE_OPTIONS = [
  'Full-Stack Software Engineer',
  'Software Development Engineer',
  'Backend & Cloud Engineer',
  'Data Scientist & ML Engineer',
  'Product & Analytics Engineer',
];

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  // Login fields
  const [email, setEmail] = useState('ananya.sharma@campus.edu');
  const [password, setPassword] = useState('student123');

  // Register extra fields
  const [name, setName] = useState('');
  const [branch, setBranch] = useState(BRANCH_OPTIONS[0]);
  const [graduationYear, setGraduationYear] = useState('2027');
  const [cgpa, setCgpa] = useState('8.50');
  const [targetRole, setTargetRole] = useState(ROLE_OPTIONS[0]);
  const [college, setCollege] = useState('National Institute of Technology');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Please enter both email and password.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await api.login(email.trim(), password);
        setStoredToken(res.token);
        onAuthenticated(res.user);
      } else {
        if (name.trim().length < 2) {
          throw new Error('Please enter your full name.');
        }
        const parsedCgpa = Number(cgpa);
        if (Number.isNaN(parsedCgpa) || parsedCgpa < 0 || parsedCgpa > 10) {
          throw new Error('CGPA must be between 0.0 and 10.0.');
        }
        const parsedYear = Number(graduationYear);
        if (Number.isNaN(parsedYear) || parsedYear < 2024 || parsedYear > 2032) {
          throw new Error('Graduation year must be between 2024 and 2032.');
        }
        const res = await api.register({
          name: name.trim(),
          email: email.trim(),
          password,
          branch,
          graduationYear: parsedYear,
          cgpa: parsedCgpa,
          targetRole,
          college: college.trim() || 'National Institute of Technology',
        });
        setStoredToken(res.token);
        onAuthenticated(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = async (role: 'student' | 'admin') => {
    setMode('login');
    setError(null);
    const demoEmail = role === 'student' ? 'ananya.sharma@campus.edu' : 'coordinator@campus.edu';
    const demoPass = role === 'student' ? 'student123' : 'admin123';
    setEmail(demoEmail);
    setPassword(demoPass);
    setLoading(true);
    try {
      const res = await api.login(demoEmail, demoPass);
      setStoredToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Left Brand & Editorial Visual Panel */}
      <div className="lg:w-[54%] bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col justify-between p-8 lg:p-14">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center text-white shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <span className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap">
              PlacePrep
            </span>
          </div>
          <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
            Campus Placement Ecosystem
          </span>
        </div>

        <div className="my-8 lg:my-10 space-y-6 max-w-xl">
          <p className="text-sm font-medium text-violet-700">
            AI Resume Review · Timed Aptitude · Mock Interviews · Drive Tracking
          </p>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-slate-900 leading-[1.15] [text-wrap:balance]">
            Turn campus preparation into verified placement readiness.
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">
            One unified workspace where final-year students sharpen quantitative and technical skills, optimize resumes for ATS shortlisting, practice company-specific interviews, and apply to eligible campus drives.
          </p>

          <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[16/9]">
            {!imgError ? (
              <img
                src="/src/assets/images/hero_campus_career_1796705791725.jpg"
                alt="University career center and technology studio"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-blue-50 via-white to-violet-50 flex items-center justify-center p-8 text-center">
                <div>
                  <GraduationCap className="w-10 h-10 text-blue-600 mx-auto mb-2" />
                  <p className="font-display font-semibold text-slate-800">PlacePrep Career Hub</p>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-slate-200">
          <div>
            <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums">4-Pillar</p>
            <p className="text-xs text-slate-500 mt-0.5">Weighted Readiness Index</p>
          </div>
          <div>
            <p className="font-mono text-lg font-semibold text-blue-600 tabular-nums">ATS + PDF</p>
            <p className="text-xs text-slate-500 mt-0.5">AI Analyzer &amp; Resume Builder</p>
          </div>
          <div>
            <p className="font-mono text-lg font-semibold text-violet-700 tabular-nums">Live RBAC</p>
            <p className="text-xs text-slate-500 mt-0.5">Student &amp; Coordinator Portals</p>
          </div>
        </div>
      </div>

      {/* Right Authentication Form Panel */}
      <div className="lg:w-[46%] flex items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          {/* Segmented Mode Switcher */}
          <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-lg mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
                if (email === 'ananya.sharma@campus.edu' || email === 'coordinator@campus.edu') {
                  setEmail('');
                  setPassword('');
                }
              }}
              className={`py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Student Register
            </button>
          </div>

          <h2 className="font-display text-xl font-bold text-slate-900">
            {mode === 'login' ? 'Sign in to your workspace' : 'Create your student account'}
          </h2>
          <p className="text-sm text-slate-500 mt-1 mb-5">
            {mode === 'login'
              ? 'Access your readiness analytics, practice tests, and campus drives.'
              : 'Enter your academic profile to calculate drive eligibility automatically.'}
          </p>

          {error && (
            <div className="mb-4 p-3 rounded-lg border border-red-200 bg-red-50 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Aarav Patel"
                  required
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@campus.edu"
                required
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  required
                  className="w-full px-3.5 py-2.5 pr-10 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Branch</label>
                    <select
                      value={branch}
                      onChange={(e) => setBranch(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    >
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
                      required
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Target Role</label>
                    <select
                      value={targetRole}
                      onChange={(e) => setTargetRole(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    >
                      {ROLE_OPTIONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Graduation Year</label>
                    <input
                      type="number"
                      min="2024"
                      max="2032"
                      value={graduationYear}
                      onChange={(e) => setGraduationYear(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Institution</label>
                  <input
                    type="text"
                    value={college}
                    onChange={(e) => setCollege(e.target.value)}
                    placeholder="University or Institute name"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
            >
              <span>
                {loading
                  ? 'Please wait...'
                  : mode === 'login'
                  ? 'Sign In to Dashboard'
                  : 'Create Student Account'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Quick-Fill Demo Accounts */}
          <div className="mt-6 pt-5 border-t border-slate-200">
            <p className="text-xs font-medium text-slate-500 mb-2.5">
              Quick Demo Access
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => fillDemo('student')}
                className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span>Student Demo</span>
              </button>
              <button
                type="button"
                onClick={() => fillDemo('admin')}
                className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-violet-600 shrink-0" />
                <span>Coordinator Admin</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
