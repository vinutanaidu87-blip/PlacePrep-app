import React, { useEffect, useState } from 'react';
import { jsPDF } from 'jspdf';
import { Check, Download, Plus, Printer, Save, Sparkles, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import type { ResumeDraft, StudentProfile } from '../types';

interface ResumeBuilderProps {
  user: StudentProfile;
  onUserUpdated: (user: StudentProfile) => void;
  onAnalyzeDraft?: () => void;
}

export const ResumeBuilder: React.FC<ResumeBuilderProps> = ({
  user,
  onUserUpdated,
  onAnalyzeDraft,
}) => {
  const [draft, setDraft] = useState<ResumeDraft>(user.resumeDraft);
  const [mobileView, setMobileView] = useState<'edit' | 'preview'>('edit');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [pdfNotice, setPdfNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newSkill, setNewSkill] = useState('');
  const [newAchievement, setNewAchievement] = useState('');

  useEffect(() => {
    setDraft(user.resumeDraft);
  }, [user.id, user.resumeDraft]);

  const completedSections = [
    Boolean(draft.fullName.trim() && draft.email.trim()),
    draft.summary.trim().length >= 40,
    draft.education.length > 0,
    draft.experience.length > 0,
    draft.projects.length > 0,
    draft.skills.length >= 4,
  ].filter(Boolean).length;
  const completenessPct = Math.round((completedSections / 6) * 100);

  const handleSave = async (): Promise<boolean> => {
    if (!draft.fullName.trim()) {
      setError('Full name is required before saving.');
      return false;
    }
    setError(null);
    setSaving(true);
    try {
      const res = await api.saveResumeDraft(draft);
      onUserUpdated(res.user);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save resume draft.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const toPdfSafeText = (value: string): string =>
    value
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/\u2192/g, '->')
      .replace(/\u2265/g, '>=')
      .replace(/\u2264/g, '<=')
      .replace(/[^\x20-\x7E\xA0-\xFF\u2013\u2014\u2022]/g, '');

  const handleDownloadPdf = () => {
    if (!draft.fullName.trim()) {
      setError('Please enter your full name before exporting PDF.');
      return;
    }
    setError(null);

    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const marginX = 44;
    const maxWidth = pageWidth - marginX * 2;
    const accentColor: [number, number, number] =
      draft.template === 'modern' ? [37, 99, 235] : [15, 23, 42];
    let y = 48;

    const ensureSpace = (needed: number) => {
      if (y + needed > pageHeight - 44) {
        doc.addPage();
        y = 48;
      }
    };

    const drawSectionHeading = (title: string) => {
      ensureSpace(28);
      y += 10;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...accentColor);
      doc.text(toPdfSafeText(title.toUpperCase()), marginX, y);
      y += 4;
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.75);
      doc.line(marginX, y, pageWidth - marginX, y);
      y += 13;
    };

    const writeWrapped = (text: string, fontSize = 9.5, isBold = false, indent = 0) => {
      doc.setFont('helvetica', isBold ? 'bold' : 'normal');
      doc.setFontSize(fontSize);
      doc.setTextColor(51, 65, 85);
      const lines = doc.splitTextToSize(toPdfSafeText(text), maxWidth - indent) as string[];
      for (const line of lines) {
        ensureSpace(14);
        doc.text(line, marginX + indent, y);
        y += fontSize * 1.38;
      }
    };

    // Header
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(15, 23, 42);
    doc.text(toPdfSafeText(draft.fullName), marginX, y);
    y += 16;

    if (draft.headline.trim()) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(...accentColor);
      doc.text(toPdfSafeText(draft.headline), marginX, y);
      y += 14;
    }

    const contactLine = [draft.email, draft.phone, draft.location, draft.linkedin, draft.github]
      .filter((v) => v && v.trim().length > 0)
      .join('  ·  ');
    if (contactLine) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      const contactLines = doc.splitTextToSize(contactLine, maxWidth) as string[];
      for (const cl of contactLines) {
        doc.text(cl, marginX, y);
        y += 12;
      }
    }

    y += 4;
    doc.setDrawColor(...accentColor);
    doc.setLineWidth(1.5);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 8;

    if (draft.summary.trim()) {
      drawSectionHeading('Summary');
      writeWrapped(draft.summary.trim(), 9.5);
    }

    if (draft.education.length > 0) {
      drawSectionHeading('Education');
      for (const edu of draft.education) {
        ensureSpace(28);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(15, 23, 42);
        doc.text(edu.institution || 'Institution', marginX, y);
        if (edu.duration) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(100, 116, 139);
          doc.text(edu.duration, pageWidth - marginX, y, { align: 'right' });
        }
        y += 13;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(51, 65, 85);
        doc.text(edu.degree || '', marginX, y);
        if (edu.score) {
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(15, 23, 42);
          doc.text(edu.score, pageWidth - marginX, y, { align: 'right' });
        }
        y += 15;
      }
    }

    if (draft.experience.length > 0) {
      drawSectionHeading('Experience');
      for (const exp of draft.experience) {
        ensureSpace(32);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(15, 23, 42);
        doc.text(`${exp.role || 'Role'} · ${exp.company || 'Company'}`, marginX, y);
        if (exp.duration) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(100, 116, 139);
          doc.text(exp.duration, pageWidth - marginX, y, { align: 'right' });
        }
        y += 14;
        for (const h of exp.highlights.filter((item) => item.trim().length > 0)) {
          writeWrapped(`•  ${h.trim()}`, 9.2, false, 8);
        }
        y += 4;
      }
    }

    if (draft.projects.length > 0) {
      drawSectionHeading('Technical Projects');
      for (const proj of draft.projects) {
        ensureSpace(32);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(15, 23, 42);
        const titleText = proj.techStack ? `${proj.name} (${proj.techStack})` : proj.name;
        doc.text(titleText || 'Project', marginX, y);
        if (proj.link) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8.5);
          doc.setTextColor(100, 116, 139);
          doc.text(proj.link, pageWidth - marginX, y, { align: 'right' });
        }
        y += 14;
        for (const h of proj.highlights.filter((item) => item.trim().length > 0)) {
          writeWrapped(`•  ${h.trim()}`, 9.2, false, 8);
        }
        y += 4;
      }
    }

    if (draft.skills.length > 0) {
      drawSectionHeading('Technical Skills');
      writeWrapped(draft.skills.join('  ·  '), 9.5);
    }

    if (draft.achievements.length > 0) {
      drawSectionHeading('Achievements');
      for (const ach of draft.achievements.filter((a) => a.trim().length > 0)) {
        writeWrapped(`•  ${ach.trim()}`, 9.2, false, 8);
      }
    }

    const safeFile = `${draft.fullName.trim().replace(/[^a-zA-Z0-9]+/g, '_')}_Resume.pdf`;
    doc.save(safeFile);
    setPdfNotice(true);
    setTimeout(() => setPdfNotice(false), 2500);
  };

  const addSkill = () => {
    const trimmed = newSkill.trim();
    if (!trimmed || draft.skills.includes(trimmed)) return;
    setDraft((prev) => ({ ...prev, skills: [...prev.skills, trimmed] }));
    setNewSkill('');
  };

  const addAchievement = () => {
    const trimmed = newAchievement.trim();
    if (!trimmed) return;
    setDraft((prev) => ({ ...prev, achievements: [...prev.achievements, trimmed] }));
    setNewAchievement('');
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="no-print bg-white border border-slate-200/90 shadow-2xs rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">Resume Builder</h2>
            <p className="text-xs text-slate-500">
              Section completeness:{' '}
              <span className="font-mono font-semibold text-blue-600 tabular-nums">
                {completenessPct}%
              </span>{' '}
              ({completedSections}/6 sections)
            </p>
          </div>
          <div className="flex items-center p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setDraft((d) => ({ ...d, template: 'modern' }))}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                draft.template === 'modern'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Modern Technical
            </button>
            <button
              type="button"
              onClick={() => setDraft((d) => ({ ...d, template: 'classic' }))}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                draft.template === 'classic'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Classic Executive
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex lg:hidden p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setMobileView('edit')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                mobileView === 'edit' ? 'bg-white text-slate-900' : 'text-slate-600'
              }`}
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => setMobileView('preview')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                mobileView === 'preview' ? 'bg-white text-slate-900' : 'text-slate-600'
              }`}
            >
              Preview
            </button>
          </div>

          {onAnalyzeDraft && (
            <button
              type="button"
              onClick={async () => {
                const ok = await handleSave();
                if (ok) onAnalyzeDraft();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-violet-700 bg-violet-50 hover:bg-violet-100 border border-violet-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Analyze Draft</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
          >
            {savedNotice ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? 'Saving...' : savedNotice ? 'Saved' : 'Save Draft'}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
          >
            {pdfNotice ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
            <span>{pdfNotice ? 'PDF Downloaded' : 'Download PDF'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="no-print p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Split Editor + Live A4 Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Editor Form */}
        <div
          className={`no-print lg:col-span-6 min-w-0 bg-white border border-slate-200/90 shadow-2xs rounded-xl p-6 space-y-6 ${
            mobileView === 'preview' ? 'hidden lg:block' : ''
          }`}
        >
          {/* Personal Info */}
          <div className="space-y-3">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Personal Details
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={draft.fullName}
                onChange={(e) => setDraft({ ...draft, fullName: e.target.value })}
                placeholder="Full Name"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                value={draft.headline}
                onChange={(e) => setDraft({ ...draft, headline: e.target.value })}
                placeholder="Headline (e.g. B.Tech CSE · SDE Candidate)"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="email"
                value={draft.email}
                onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                placeholder="Email"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                value={draft.phone}
                onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                placeholder="Phone"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                value={draft.location}
                onChange={(e) => setDraft({ ...draft, location: e.target.value })}
                placeholder="Location"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                value={draft.linkedin}
                onChange={(e) => setDraft({ ...draft, linkedin: e.target.value })}
                placeholder="LinkedIn URL"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <input
              type="text"
              value={draft.github}
              onChange={(e) => setDraft({ ...draft, github: e.target.value })}
              placeholder="GitHub / Portfolio URL"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <textarea
              rows={3}
              value={draft.summary}
              onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
              placeholder="Concise career summary highlighting strengths and placement focus..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          {/* Education */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-900">Education</h3>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    education: [
                      ...draft.education,
                      { institution: '', degree: '', duration: '', score: '' },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600"
              >
                <Plus className="w-3.5 h-3.5" /> Add Education
              </button>
            </div>
            {draft.education.map((edu, idx) => (
              <div key={idx} className="p-3 bg-slate-50 rounded-lg space-y-2 relative">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={edu.institution}
                    onChange={(e) => {
                      const next = [...draft.education];
                      next[idx] = { ...edu, institution: e.target.value };
                      setDraft({ ...draft, education: next });
                    }}
                    placeholder="Institution"
                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                  />
                  <input
                    type="text"
                    value={edu.degree}
                    onChange={(e) => {
                      const next = [...draft.education];
                      next[idx] = { ...edu, degree: e.target.value };
                      setDraft({ ...draft, education: next });
                    }}
                    placeholder="Degree & Branch"
                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                  />
                  <input
                    type="text"
                    value={edu.duration}
                    onChange={(e) => {
                      const next = [...draft.education];
                      next[idx] = { ...edu, duration: e.target.value };
                      setDraft({ ...draft, education: next });
                    }}
                    placeholder="Duration (e.g. 2023 – 2027)"
                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={edu.score}
                      onChange={(e) => {
                        const next = [...draft.education];
                        next[idx] = { ...edu, score: e.target.value };
                        setDraft({ ...draft, education: next });
                      }}
                      placeholder="CGPA / %"
                      className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          education: draft.education.filter((_, i) => i !== idx),
                        })
                      }
                      className="p-1.5 text-slate-400 hover:text-red-600"
                      aria-label="Remove education"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Experience */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Experience & Internships
              </h3>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    experience: [
                      ...draft.experience,
                      { role: '', company: '', duration: '', highlights: [''] },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600"
              >
                <Plus className="w-3.5 h-3.5" /> Add Experience
              </button>
            </div>
            {draft.experience.map((exp, idx) => (
              <div key={idx} className="p-3 bg-slate-50 rounded-lg space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={exp.role}
                    onChange={(e) => {
                      const next = [...draft.experience];
                      next[idx] = { ...exp, role: e.target.value };
                      setDraft({ ...draft, experience: next });
                    }}
                    placeholder="Role Title"
                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                  />
                  <input
                    type="text"
                    value={exp.company}
                    onChange={(e) => {
                      const next = [...draft.experience];
                      next[idx] = { ...exp, company: e.target.value };
                      setDraft({ ...draft, experience: next });
                    }}
                    placeholder="Company"
                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={exp.duration}
                      onChange={(e) => {
                        const next = [...draft.experience];
                        next[idx] = { ...exp, duration: e.target.value };
                        setDraft({ ...draft, experience: next });
                      }}
                      placeholder="Duration"
                      className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          experience: draft.experience.filter((_, i) => i !== idx),
                        })
                      }
                      className="p-1.5 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={exp.highlights.join('\n')}
                  onChange={(e) => {
                    const next = [...draft.experience];
                    next[idx] = { ...exp, highlights: e.target.value.split('\n') };
                    setDraft({ ...draft, experience: next });
                  }}
                  placeholder="One achievement bullet per line (include measurable impact)..."
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                />
              </div>
            ))}
          </div>

          {/* Projects */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-900">Projects</h3>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    projects: [
                      ...draft.projects,
                      { name: '', techStack: '', link: '', highlights: [''] },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600"
              >
                <Plus className="w-3.5 h-3.5" /> Add Project
              </button>
            </div>
            {draft.projects.map((proj, idx) => (
              <div key={idx} className="p-3 bg-slate-50 rounded-lg space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={proj.name}
                    onChange={(e) => {
                      const next = [...draft.projects];
                      next[idx] = { ...proj, name: e.target.value };
                      setDraft({ ...draft, projects: next });
                    }}
                    placeholder="Project Name"
                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                  />
                  <input
                    type="text"
                    value={proj.techStack}
                    onChange={(e) => {
                      const next = [...draft.projects];
                      next[idx] = { ...proj, techStack: e.target.value };
                      setDraft({ ...draft, projects: next });
                    }}
                    placeholder="Tech Stack"
                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={proj.link}
                      onChange={(e) => {
                        const next = [...draft.projects];
                        next[idx] = { ...proj, link: e.target.value };
                        setDraft({ ...draft, projects: next });
                      }}
                      placeholder="Repo / Demo Link"
                      className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          projects: draft.projects.filter((_, i) => i !== idx),
                        })
                      }
                      className="p-1.5 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={proj.highlights.join('\n')}
                  onChange={(e) => {
                    const next = [...draft.projects];
                    next[idx] = { ...proj, highlights: e.target.value.split('\n') };
                    setDraft({ ...draft, projects: next });
                  }}
                  placeholder="One bullet per line..."
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                />
              </div>
            ))}
          </div>

          {/* Skills & Achievements */}
          <div className="pt-4 border-t border-slate-100 space-y-4">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 mb-2">
                Technical Skills
              </h3>
              <div className="flex gap-2 mb-2">
                <input
                  type="text"
                  value={newSkill}
                  onChange={(e) => setNewSkill(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSkill())}
                  placeholder="Add a skill (e.g. Docker)"
                  className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                />
                <button
                  type="button"
                  onClick={addSkill}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg"
                >
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {draft.skills.map((skill, idx) => (
                  <button
                    key={`${skill}-${idx}`}
                    type="button"
                    onClick={() =>
                      setDraft({ ...draft, skills: draft.skills.filter((_, i) => i !== idx) })
                    }
                    className="px-2.5 py-1 text-xs bg-slate-100 hover:bg-red-50 hover:text-red-700 text-slate-700 rounded-md transition-colors"
                    title="Click to remove"
                  >
                    {skill} ×
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 mb-2">
                Achievements & Certifications
              </h3>
              <div className="flex gap-2 mb-2">
                <input
                  type="text"
                  value={newAchievement}
                  onChange={(e) => setNewAchievement(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addAchievement())}
                  placeholder="Add an achievement or award..."
                  className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                />
                <button
                  type="button"
                  onClick={addAchievement}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg"
                >
                  Add
                </button>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-700">
                {draft.achievements.map((ach, idx) => (
                  <li key={idx} className="flex items-center justify-between gap-2 bg-slate-50 px-2.5 py-1.5 rounded-md">
                    <span>{ach}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          achievements: draft.achievements.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Live Printable A4 Resume Sheet */}
        <div
          id="resume-print-area"
          className={`lg:col-span-6 min-w-0 bg-white border border-slate-200 rounded-xl p-6 sm:p-10 text-slate-900 ${
            mobileView === 'edit' ? 'hidden lg:block' : ''
          }`}
        >
          {/* Header */}
          <div
            className={`pb-4 border-b ${
              draft.template === 'modern' ? 'border-blue-600' : 'border-slate-900'
            }`}
          >
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              {draft.fullName || 'Your Name'}
            </h1>
            {draft.headline && (
              <p
                className={`text-sm font-medium mt-0.5 ${
                  draft.template === 'modern' ? 'text-blue-700' : 'text-slate-700'
                }`}
              >
                {draft.headline}
              </p>
            )}
            <p className="text-xs text-slate-600 mt-2">
              {[draft.email, draft.phone, draft.location, draft.linkedin, draft.github]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>

          {/* Summary */}
          {draft.summary.trim() && (
            <section className="mt-4">
              <h2
                className={`text-xs font-bold tracking-wider uppercase mb-1.5 ${
                  draft.template === 'modern' ? 'text-blue-700' : 'text-slate-800'
                }`}
              >
                Summary
              </h2>
              <p className="text-xs leading-relaxed text-slate-700">{draft.summary}</p>
            </section>
          )}

          {/* Education */}
          {draft.education.length > 0 && (
            <section className="mt-4">
              <h2
                className={`text-xs font-bold tracking-wider uppercase mb-2 ${
                  draft.template === 'modern' ? 'text-blue-700' : 'text-slate-800'
                }`}
              >
                Education
              </h2>
              <div className="space-y-2">
                {draft.education.map((edu, i) => (
                  <div key={i} className="flex items-start justify-between gap-4 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">{edu.institution || 'Institution'}</p>
                      <p className="text-slate-700">{edu.degree}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-slate-600 tabular-nums">{edu.duration}</p>
                      <p className="font-mono font-semibold text-slate-900 tabular-nums">{edu.score}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Experience */}
          {draft.experience.length > 0 && (
            <section className="mt-4">
              <h2
                className={`text-xs font-bold tracking-wider uppercase mb-2 ${
                  draft.template === 'modern' ? 'text-blue-700' : 'text-slate-800'
                }`}
              >
                Experience
              </h2>
              <div className="space-y-3">
                {draft.experience.map((exp, i) => (
                  <div key={i} className="text-xs">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="font-semibold text-slate-900">
                        {exp.role || 'Role'} · {exp.company || 'Company'}
                      </p>
                      <span className="font-mono text-slate-500 shrink-0">{exp.duration}</span>
                    </div>
                    <ul className="list-disc pl-4 mt-1 space-y-0.5 text-slate-700">
                      {exp.highlights
                        .filter((h) => h.trim().length > 0)
                        .map((h, j) => (
                          <li key={j}>{h}</li>
                        ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Projects */}
          {draft.projects.length > 0 && (
            <section className="mt-4">
              <h2
                className={`text-xs font-bold tracking-wider uppercase mb-2 ${
                  draft.template === 'modern' ? 'text-blue-700' : 'text-slate-800'
                }`}
              >
                Technical Projects
              </h2>
              <div className="space-y-3">
                {draft.projects.map((proj, i) => (
                  <div key={i} className="text-xs">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="font-semibold text-slate-900">
                        {proj.name || 'Project'}{' '}
                        {proj.techStack && (
                          <span className="font-normal text-slate-500">· {proj.techStack}</span>
                        )}
                      </p>
                      {proj.link && <span className="text-slate-500 shrink-0">{proj.link}</span>}
                    </div>
                    <ul className="list-disc pl-4 mt-1 space-y-0.5 text-slate-700">
                      {proj.highlights
                        .filter((h) => h.trim().length > 0)
                        .map((h, j) => (
                          <li key={j}>{h}</li>
                        ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Skills */}
          {draft.skills.length > 0 && (
            <section className="mt-4">
              <h2
                className={`text-xs font-bold tracking-wider uppercase mb-1.5 ${
                  draft.template === 'modern' ? 'text-blue-700' : 'text-slate-800'
                }`}
              >
                Skills
              </h2>
              <p className="text-xs text-slate-700 leading-relaxed">{draft.skills.join(' · ')}</p>
            </section>
          )}

          {/* Achievements */}
          {draft.achievements.length > 0 && (
            <section className="mt-4">
              <h2
                className={`text-xs font-bold tracking-wider uppercase mb-1.5 ${
                  draft.template === 'modern' ? 'text-blue-700' : 'text-slate-800'
                }`}
              >
                Achievements
              </h2>
              <ul className="list-disc pl-4 text-xs space-y-0.5 text-slate-700">
                {draft.achievements.map((ach, i) => (
                  <li key={i}>{ach}</li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
