import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BrainCircuit,
  Briefcase,
  Compass,
  FileSearch,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Menu,
  MessageSquare,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { AptitudePractice } from './components/AptitudePractice';
import { DashboardOverview, type NavTab } from './components/DashboardOverview';
import { MockInterview } from './components/MockInterview';
import { PlacementDrives } from './components/PlacementDrives';
import { ResumeAnalyzer } from './components/ResumeAnalyzer';
import { ResumeBuilder } from './components/ResumeBuilder';
import { SkillRoadmap } from './components/SkillRoadmap';
import { StudentProfileView } from './components/StudentProfileView';
import { api, getStoredToken, setStoredToken } from './lib/api';
import type {
  AptitudeCategory,
  DailyChallenge,
  InterviewQuestion,
  LearningResource,
  PlacementDrive,
  StudentProfile,
} from './types';

export default function App() {
  const [user, setUser] = useState<StudentProfile | null>(null);
  const [booting, setBooting] = useState(true);
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [aptitudePreselect, setAptitudePreselect] = useState<AptitudeCategory | undefined>(
    undefined
  );
  const [aptitudeResetKey, setAptitudeResetKey] = useState(0);
  const [interviewCompany, setInterviewCompany] = useState<string | undefined>(undefined);
  const [analyzeDraftOnOpen, setAnalyzeDraftOnOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  const [drives, setDrives] = useState<PlacementDrive[]>([]);
  const [interviews, setInterviews] = useState<InterviewQuestion[]>([]);
  const [resources, setResources] = useState<LearningResource[]>([]);
  const [dailyChallenges, setDailyChallenges] = useState<DailyChallenge[]>([]);

  const [bootError, setBootError] = useState<string | null>(null);
  const [switchingRole, setSwitchingRole] = useState(false);

  const loadWorkspaceData = async (currentUser: StudentProfile) => {
    const [drivesRes, catalogRes] = await Promise.all([api.getDrives(), api.getCatalog()]);
    setDrives(drivesRes.drives);
    setInterviews(catalogRes.interviews);
    setResources(catalogRes.resources);
    setDailyChallenges(catalogRes.dailyChallenges);
    setActiveTab(currentUser.role === 'admin' ? 'admin' : 'overview');
  };

  const initWorkspace = async () => {
    setBooting(true);
    setBootError(null);
    try {
      const token = getStoredToken();
      let activeUser: StudentProfile | null = null;
      if (token) {
        try {
          const meRes = await api.me();
          activeUser = meRes.user;
        } catch {
          setStoredToken(null);
        }
      }
      if (!activeUser) {
        const sessionRes = await api.session({ role: 'student' });
        setStoredToken(sessionRes.token);
        activeUser = sessionRes.user;
      }
      setAvatarError(false);
      setUser(activeUser);
      await loadWorkspaceData(activeUser);
    } catch (err) {
      setBootError(err instanceof Error ? err.message : 'Unable to load PlacePrep workspace.');
    } finally {
      setBooting(false);
    }
  };

  useEffect(() => {
    void initWorkspace();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSwitchSession = async (payload: { role?: 'student' | 'admin'; userId?: string }) => {
    setSwitchingRole(true);
    try {
      const res = await api.session(payload);
      setStoredToken(res.token);
      setAvatarError(false);
      setUser(res.user);
      await loadWorkspaceData(res.user);
      setMobileMenuOpen(false);
    } catch {
      // handled gracefully
    } finally {
      setSwitchingRole(false);
    }
  };

  const handleProfileActivated = async (nextUser: StudentProfile, token: string) => {
    setStoredToken(token);
    setAvatarError(false);
    setUser(nextUser);
    await loadWorkspaceData(nextUser);
  };

  const navigateTo = (tab: NavTab, preselectTopic?: AptitudeCategory) => {
    setAptitudePreselect(preselectTopic);
    if (tab !== 'interview') {
      setInterviewCompany(undefined);
    }
    if (tab !== 'analyzer') {
      setAnalyzeDraftOnOpen(false);
    }
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (booting) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-slate-600 text-sm font-medium">
          <GraduationCap className="w-5 h-5 text-blue-600" />
          <span>Loading PlacePrep workspace...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-md text-center space-y-4">
          <GraduationCap className="w-8 h-8 text-blue-600 mx-auto" />
          <h2 className="font-display text-lg font-bold text-slate-900">Unable to reach PlacePrep server</h2>
          <p className="text-sm text-slate-500">{bootError || 'Please verify the server is running and try again.'}</p>
          <button
            type="button"
            onClick={() => void initWorkspace()}
            className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
          >
            Retry Loading
          </button>
        </div>
      </div>
    );
  }

  const eligibleDrivesCount = drives.filter(
    (d) => user.cgpa >= d.minCgpa && d.eligibleBranches.includes(user.branch)
  ).length;

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    adminOnly?: boolean;
    meta?: string;
  }> = [
    ...(user.role === 'admin'
      ? [{ id: 'admin' as NavTab, label: 'Coordinator Hub', icon: ShieldCheck, adminOnly: true }]
      : []),
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'analyzer', label: 'AI Resume Analyzer', icon: FileSearch },
    { id: 'builder', label: 'Resume Builder', icon: FileText },
    {
      id: 'aptitude',
      label: 'Aptitude Practice',
      icon: BrainCircuit,
      meta: user.weakAreas.length > 0 ? `${user.weakAreas.length} weak` : undefined,
    },
    { id: 'interview', label: 'Mock Interview', icon: MessageSquare },
    {
      id: 'drives',
      label: 'Placement Drives',
      icon: Briefcase,
      meta: user.role === 'student' && eligibleDrivesCount > 0 ? `${eligibleDrivesCount}` : undefined,
    },
    { id: 'skills', label: 'Skill Roadmap', icon: Compass },
    { id: 'profile', label: 'My Profile', icon: User },
  ];

  const activeTitle = navItems.find((item) => item.id === activeTab)?.label || 'Overview';

  const initials = user.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="no-print fixed inset-0 bg-slate-900/35 backdrop-blur-[1px] z-40 lg:hidden"
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-50 h-screen w-[256px] shrink-0 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="overflow-y-auto">
          <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
            <button
              type="button"
              onClick={() => navigateTo(user.role === 'admin' ? 'admin' : 'overview')}
              className="flex items-center gap-2.5 text-left"
            >
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center text-white shrink-0">
                <GraduationCap className="w-4 h-4" />
              </div>
              <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
                PlacePrep
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-3 space-y-5" aria-label="Workspace navigation">
            <div>
              <p className="px-3.5 mb-1.5 text-[11px] font-semibold tracking-wider uppercase text-slate-400">
                Preparation
              </p>
              <div className="space-y-0.5">
                {navItems
                  .filter((i) =>
                    ['admin', 'overview', 'analyzer', 'builder', 'aptitude', 'interview'].includes(
                      i.id
                    )
                  )
                  .map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigateTo(item.id)}
                        className={`w-full flex items-center justify-between gap-2 px-3.5 py-2 rounded-lg text-sm transition-colors whitespace-nowrap ${
                          isActive
                            ? 'bg-blue-50/90 text-blue-700 font-semibold'
                            : 'text-slate-600 font-medium hover:bg-slate-50 hover:text-slate-900'
                        }`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              isActive ? 'text-blue-600' : 'text-slate-400'
                            }`}
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.meta && (
                          <span
                            className={`font-mono text-[11px] tabular-nums shrink-0 ${
                              isActive ? 'text-blue-600' : 'text-violet-600'
                            }`}
                          >
                            {item.meta}
                          </span>
                        )}
                      </button>
                    );
                  })}
              </div>
            </div>

            <div>
              <p className="px-3.5 mb-1.5 text-[11px] font-semibold tracking-wider uppercase text-slate-400">
                Career &amp; Campus
              </p>
              <div className="space-y-0.5">
                {navItems
                  .filter((i) => ['drives', 'skills', 'profile'].includes(i.id))
                  .map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigateTo(item.id)}
                        className={`w-full flex items-center justify-between gap-2 px-3.5 py-2 rounded-lg text-sm transition-colors whitespace-nowrap ${
                          isActive
                            ? 'bg-blue-50/90 text-blue-700 font-semibold'
                            : 'text-slate-600 font-medium hover:bg-slate-50 hover:text-slate-900'
                        }`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              isActive ? 'text-blue-600' : 'text-slate-400'
                            }`}
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.meta && (
                          <span
                            className={`font-mono text-[11px] tabular-nums shrink-0 ${
                              isActive ? 'text-blue-600' : 'text-slate-500'
                            }`}
                          >
                            {item.meta}
                          </span>
                        )}
                      </button>
                    );
                  })}
              </div>
            </div>
          </nav>
        </div>

        {/* Bottom Readiness Summary & Account */}
        <div className="p-4 border-t border-slate-200 space-y-3 bg-white">
          {user.role === 'student' && (
            <button
              type="button"
              onClick={() => navigateTo('overview')}
              className="w-full text-left p-3 rounded-lg bg-slate-50 hover:bg-slate-100/80 border border-slate-200/90 transition-colors"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600">Readiness Index</span>
                <span className="font-mono font-bold text-blue-600 tabular-nums">
                  {user.readiness.overall}%
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mt-2">
                <div
                  className="h-full bg-gradient-to-r from-blue-600 to-violet-600 rounded-full transition-all duration-300"
                  style={{ width: `${user.readiness.overall}%` }}
                />
              </div>
            </button>
          )}

          <button
            type="button"
            onClick={() => navigateTo('profile')}
            className="w-full flex items-center gap-2.5 min-w-0 text-left hover:opacity-85 transition-opacity"
          >
            {user.avatarUrl && !avatarError ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                referrerPolicy="no-referrer"
                onError={() => setAvatarError(true)}
                className="w-8 h-8 rounded-lg object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-lg bg-violet-100 text-violet-700 font-display font-bold text-xs flex items-center justify-center shrink-0">
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate">{user.name}</p>
              <p className="text-[11px] text-slate-500 truncate">
                {user.role === 'admin' ? 'Placement Officer' : `CGPA ${user.cgpa.toFixed(2)}`}
              </p>
            </div>
          </button>

          <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              disabled={switchingRole}
              onClick={() => void handleSwitchSession({ role: 'student' })}
              className={`py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                user.role === 'student'
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Student
            </button>
            <button
              type="button"
              disabled={switchingRole}
              onClick={() => void handleSwitchSession({ role: 'admin' })}
              className={`py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                user.role === 'admin'
                  ? 'bg-white text-violet-700 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Coordinator
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <button
                type="button"
                onClick={() => navigateTo(user.role === 'admin' ? 'admin' : 'overview')}
                className="text-slate-400 hover:text-slate-700 hidden sm:inline whitespace-nowrap transition-colors"
              >
                PlacePrep
              </button>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-display font-bold text-slate-900 truncate">{activeTitle}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {user.role === 'student' ? (
              <button
                type="button"
                onClick={() => {
                  setAptitudeResetKey((k) => k + 1);
                  navigateTo('aptitude');
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Quick Aptitude Drill
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigateTo('admin')}
                className="px-4 py-2 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Coordinator Controls
              </button>
            )}
          </div>
        </header>

        {/* Active Workspace View */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1280px] w-full mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeTab === 'overview' && (
                <DashboardOverview
                  user={user}
                  drives={drives}
                  dailyChallenges={dailyChallenges}
                  onNavigate={navigateTo}
                  onUserUpdated={setUser}
                />
              )}
              {activeTab === 'analyzer' && (
                <ResumeAnalyzer
                  user={user}
                  autoLoadDraft={analyzeDraftOnOpen}
                  onOpenBuilder={() => navigateTo('builder')}
                  onUserUpdated={setUser}
                />
              )}
              {activeTab === 'builder' && (
                <ResumeBuilder
                  user={user}
                  onUserUpdated={setUser}
                  onAnalyzeDraft={() => {
                    setAnalyzeDraftOnOpen(true);
                    setActiveTab('analyzer');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              )}
              {activeTab === 'aptitude' && (
                <AptitudePractice
                  user={user}
                  initialCategory={aptitudePreselect}
                  resetKey={aptitudeResetKey}
                  onUserUpdated={setUser}
                />
              )}
              {activeTab === 'interview' && (
                <MockInterview
                  user={user}
                  questions={interviews}
                  initialCompany={interviewCompany}
                  onUserUpdated={setUser}
                />
              )}
              {activeTab === 'drives' && (
                <PlacementDrives
                  user={user}
                  drives={drives}
                  onUserUpdated={setUser}
                  onDrivesUpdated={setDrives}
                  onPracticeCompany={(companyName) => {
                    setInterviewCompany(companyName);
                    setActiveTab('interview');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              )}
              {activeTab === 'skills' && (
                <SkillRoadmap
                  user={user}
                  resources={resources}
                  onUserUpdated={setUser}
                />
              )}
              {activeTab === 'profile' && (
                <StudentProfileView
                  user={user}
                  onUserUpdated={setUser}
                  onProfileActivated={handleProfileActivated}
                />
              )}
              {activeTab === 'admin' && user.role === 'admin' && (
                <AdminDashboard onDrivesChanged={setDrives} />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
