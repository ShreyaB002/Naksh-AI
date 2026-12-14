import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Columns,
  ExternalLink,
  Globe2,
  LayoutGrid,
  Link2,
  Loader2,
  Search,
  Sparkles,
} from 'lucide-react';
import type {
  CourseCatalogItem,
  CourseEnrollment,
  CourseSuitabilityResult,
  DiscoveryProfile,
  EnrollmentStatus,
  LearningRoadmap,
} from '../types/naksh';

interface CourseExplorerProps {
  discoveryProfile?: DiscoveryProfile | null;
  enrollments: CourseEnrollment[];
  roadmaps: LearningRoadmap[];
  initialQuery?: string;
  onUpdateEnrollment: (course: CourseCatalogItem, status: EnrollmentStatus, roadmapId: string) => Promise<void>;
}

interface UrlVerificationState {
  checking?: boolean;
  reachable?: boolean;
  officialProvider?: boolean;
  note?: string;
}

const PROVIDERS = [
  'All',
  'Coursera',
  'edX',
  'NPTEL',
  'SWAYAM',
  'freeCodeCamp',
  'The Odin Project',
  'MIT OpenCourseWare',
  'Harvard CS50',
  'Khan Academy',
  'Microsoft Learn',
  'Google Skills',
  'AWS Skill Builder',
  'Cisco Networking Academy',
  'Udemy',
  'Udacity',
];

const STATUS_OPTIONS: Array<{ value: EnrollmentStatus; label: string }> = [
  { value: 'interested', label: 'Interested' },
  { value: 'enrolled', label: 'Enrolled' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
];

export function CourseExplorer({
  discoveryProfile = null,
  enrollments,
  roadmaps,
  initialQuery = '',
  onUpdateEnrollment,
}: CourseExplorerProps) {
  const [queryText, setQueryText] = useState(initialQuery);
  const [provider, setProvider] = useState('All');
  const [freeOnly, setFreeOnly] = useState(false);
  const [beginnerOnly, setBeginnerOnly] = useState(false);
  const [certOnly, setCertOnly] = useState(false);
  const [viewMode, setViewMode] = useState<'cards' | 'compare'>('cards');
  const [courses, setCourses] = useState<CourseCatalogItem[]>([]);
  const [grounded, setGrounded] = useState<{
    summary: string;
    groundedLinks: Array<{ title: string; url: string; provider: string }>;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [useWebGrounding, setUseWebGrounding] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);

  const [suitability, setSuitability] = useState<CourseSuitabilityResult | null>(null);
  const [suitabilityLoading, setSuitabilityLoading] = useState(false);
  const [suitabilityError, setSuitabilityError] = useState<string | null>(null);
  const [urlChecks, setUrlChecks] = useState<Record<string, UrlVerificationState>>({});

  const enrollmentMap = new Map(enrollments.map((e) => [e.courseId, e]));

  const fetchCourses = async (q: string, prov: string, webSearch: boolean) => {
    setLoading(true);
    setSuitability(null);
    try {
      const res = await fetch('/api/ai/discover-courses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: q,
          provider: prov,
          useWebGrounding: webSearch,
        }),
      });
      const data = await res.json();
      setCourses(data.courses ?? []);
      setGrounded(data.grounded ?? null);
    } catch (err) {
      console.error('Course discovery error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourses(initialQuery, 'All', false);
  }, [initialQuery]);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    fetchCourses(queryText, provider, useWebGrounding);
  };

  const displayedCourses = courses.filter((c) => {
    if (freeOnly && !c.isFree) return false;
    if (beginnerOnly && !c.difficulty.toLowerCase().includes('beginner')) return false;
    if (certOnly && !c.hasCertificate) return false;
    return true;
  });

  const freeCount = displayedCourses.filter((c) => c.isFree).length;
  const paidCount = displayedCourses.filter((c) => !c.isFree).length;
  const certCount = displayedCourses.filter((c) => c.hasCertificate).length;

  const suitabilityMap = new Map((suitability?.items ?? []).map((item) => [item.courseId, item]));

  const handleAnalyzeSuitability = async () => {
    if (displayedCourses.length === 0 || suitabilityLoading) return;
    setSuitabilityLoading(true);
    setSuitabilityError(null);
    try {
      const res = await fetch('/api/ai/course-suitability', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          discoveryProfile,
          targetSkill: queryText || roadmaps[0]?.targetSkill || 'Career & Technical Skills',
          courses: displayedCourses.slice(0, 8),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not evaluate course fit');
      setSuitability(data as CourseSuitabilityResult);
    } catch (err) {
      setSuitabilityError(err instanceof Error ? err.message : 'Unable to evaluate resource fit.');
    } finally {
      setSuitabilityLoading(false);
    }
  };

  const handleVerifyUrl = async (course: CourseCatalogItem) => {
    setUrlChecks((prev) => ({ ...prev, [course.courseId]: { checking: true } }));
    try {
      const res = await fetch('/api/courses/verify-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: course.officialUrl }),
      });
      const data = await res.json();
      setUrlChecks((prev) => ({
        ...prev,
        [course.courseId]: {
          checking: false,
          reachable: Boolean(data.reachable),
          officialProvider: Boolean(data.officialProvider),
          note: String(data.note || 'Official URL checked'),
        },
      }));
    } catch {
      setUrlChecks((prev) => ({
        ...prev,
        [course.courseId]: {
          checking: false,
          reachable: false,
          note: 'Unable to check link right now.',
        },
      }));
    }
  };

  const handleStatusChange = async (course: CourseCatalogItem, status: EnrollmentStatus) => {
    setSavingId(course.courseId);
    try {
      await onUpdateEnrollment(course, status, roadmaps[0]?.id ?? '');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Filter & Search Bar */}
      <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-4">
          <div>
            <p className="text-xs font-mono text-[#26C7E8] mb-1">Smart Resource Recommendations</p>
            <h2 className="font-display text-2xl font-semibold text-white">
              Verified Courses, Certifications &amp; Fit Analysis
            </h2>
            <p className="text-sm text-slate-300 mt-1">
              Compare free vs paid tracks, durations, and certifications across credible official providers—never fabricated prices or ratings.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={suitabilityLoading || displayedCourses.length === 0}
              onClick={handleAnalyzeSuitability}
              className="px-4 py-2 rounded-lg bg-[#7654DA] text-white font-semibold text-xs flex items-center gap-1.5 hover:bg-[#8766E5] disabled:opacity-50 cursor-pointer"
            >
              {suitabilityLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>{suitabilityLoading ? 'Matching Profile...' : 'Why These Fit You'}</span>
            </button>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B1022] border border-[#263D78]">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`px-2.5 py-1.5 rounded text-xs flex items-center gap-1 cursor-pointer ${
                  viewMode === 'cards' ? 'bg-[#263D78] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Cards</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('compare')}
                className={`px-2.5 py-1.5 rounded text-xs flex items-center gap-1 cursor-pointer ${
                  viewMode === 'compare' ? 'bg-[#263D78] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Columns className="w-3.5 h-3.5" />
                <span>Compare</span>
              </button>
            </div>
          </div>
        </div>

        <form onSubmit={handleSearch} className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search topic (e.g., Python, MERN, Robotics, AI, Linear Algebra)..."
              className="w-full bg-[#0B1022] border border-[#263D78] rounded-lg pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#26C7E8]"
            />
          </div>

          <select
            value={provider}
            onChange={(e) => {
              setProvider(e.target.value);
              fetchCourses(queryText, e.target.value, false);
            }}
            className="lg:col-span-4 bg-[#0B1022] border border-[#263D78] rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#26C7E8]"
          >
            {PROVIDERS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <button
            type="submit"
            disabled={loading}
            className="lg:col-span-2 px-4 py-2.5 rounded-lg bg-[#26C7E8] text-[#0B1022] font-semibold text-sm flex items-center justify-center gap-1.5 hover:bg-[#49D3F0] transition-colors cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe2 className="w-4 h-4" />}
            <span>Search</span>
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={freeOnly}
                onChange={(e) => setFreeOnly(e.target.checked)}
                className="accent-[#26C7E8]"
              />
              <span>Free Only</span>
            </label>
            <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={beginnerOnly}
                onChange={(e) => setBeginnerOnly(e.target.checked)}
                className="accent-[#26C7E8]"
              />
              <span>Beginner-Friendly</span>
            </label>
            <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={certOnly}
                onChange={(e) => setCertOnly(e.target.checked)}
                className="accent-[#F2BB58]"
              />
              <span>Certificate Option</span>
            </label>
            <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={useWebGrounding}
                onChange={(e) => setUseWebGrounding(e.target.checked)}
                className="accent-[#7654DA]"
              />
              <span>Live Web Search Grounding</span>
            </label>
          </div>

          <span className="font-mono text-slate-400 tabular-nums">
            {displayedCourses.length} shown ({freeCount} free · {paidCount} paid · {certCount} w/ cert) · {enrollments.length} tracked
          </span>
        </div>

        {suitabilityError && (
          <div className="mt-3 p-3 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
            {suitabilityError}
          </div>
        )}
      </div>

      {/* Personalized Suitability Overview */}
      {suitability && (
        <div className="bg-[#10172F] border border-[#7654DA]/70 rounded-xl p-5 space-y-1.5">
          <p className="text-xs font-mono text-[#F2BB58]">Personalized Free vs Paid Suitability Analysis</p>
          <p className="text-sm text-slate-200 leading-relaxed">{suitability.summary}</p>
        </div>
      )}

      {/* Live Grounded Web Results (when requested) */}
      {grounded && grounded.groundedLinks.length > 0 && (
        <div className="bg-[#10172F] border border-[#7654DA]/70 rounded-xl p-6 space-y-4">
          <div>
            <p className="text-xs font-mono text-[#F2BB58] mb-1">Live Search Grounded Results</p>
            <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line">{grounded.summary}</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {grounded.groundedLinks.map((link) => (
              <a
                key={link.url}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-3.5 rounded-lg bg-[#0B1022] border border-[#263D78] hover:border-[#26C7E8] flex items-center justify-between gap-3 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-xs font-mono text-[#26C7E8] truncate">{link.provider}</p>
                  <p className="text-sm font-medium text-white truncate">{link.title}</p>
                </div>
                <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" />
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Side-by-Side Comparison View */}
      {viewMode === 'compare' && displayedCourses.length > 0 && (
        <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-6 overflow-x-auto">
          <div className="mb-4">
            <h3 className="font-display text-lg font-semibold text-white">
              Free vs Paid Course Comparison Matrix
            </h3>
            <p className="text-xs text-slate-400">
              Compare duration, transparent pricing notes, certificate availability, and prerequisites side by side.
            </p>
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#263D78] font-mono text-slate-400">
                <th className="py-2.5 pr-4">Course &amp; Provider</th>
                <th className="py-2.5 pr-4">Cost Model</th>
                <th className="py-2.5 pr-4">Duration</th>
                <th className="py-2.5 pr-4">Difficulty</th>
                <th className="py-2.5 pr-4">Certificate</th>
                <th className="py-2.5 pr-4">Prerequisites</th>
                <th className="py-2.5">Official Link</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#263D78]/60">
              {displayedCourses.map((course) => (
                <tr key={course.courseId} className="text-slate-200 align-top">
                  <td className="py-3 pr-4">
                    <p className="font-semibold text-white">{course.title}</p>
                    <p className="font-mono text-[#26C7E8]">{course.provider}</p>
                  </td>
                  <td className="py-3 pr-4">
                    <span className={`font-mono ${course.isFree ? 'text-emerald-400' : 'text-[#F2BB58]'}`}>
                      {course.isFree ? 'Free' : 'Paid'}
                    </span>
                    <p className="text-slate-400 mt-0.5 max-w-[190px]">{course.priceInfo}</p>
                  </td>
                  <td className="py-3 pr-4 font-mono tabular-nums">{course.duration}</td>
                  <td className="py-3 pr-4">{course.difficulty}</td>
                  <td className="py-3 pr-4">
                    {course.hasCertificate ? 'Certificate Available' : 'Self-study (No cert)'}
                  </td>
                  <td className="py-3 pr-4 text-slate-400">
                    {course.prerequisites.length > 0 ? course.prerequisites.join(', ') : 'None'}
                  </td>
                  <td className="py-3">
                    <a
                      href={course.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#26C7E8] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <span>Open</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Course Catalog Cards */}
      {viewMode === 'cards' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {displayedCourses.map((course) => {
            const currentEnrollment = enrollmentMap.get(course.courseId);
            const fit = suitabilityMap.get(course.courseId);
            const linkCheck = urlChecks[course.courseId];
            return (
              <div
                key={course.courseId}
                className="bg-[#10172F] border border-[#263D78] rounded-xl p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3 text-xs font-mono text-slate-400">
                    <span className="text-[#26C7E8]">{course.provider}</span>
                    <span>
                      {course.isFree ? 'Free' : 'Paid'} · {course.difficulty}
                    </span>
                  </div>

                  <h3 className="font-display text-lg font-semibold text-white">{course.title}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{course.description}</p>

                  {fit && (
                    <div className="p-3 rounded-lg bg-[#0B1022] border border-[#7654DA]/60 text-xs space-y-1">
                      <p className="font-mono text-[#F2BB58]">
                        {fit.fitTag} · Best for {fit.bestFor}
                      </p>
                      <p className="text-slate-200 leading-relaxed">{fit.whySuitable}</p>
                    </div>
                  )}

                  <div className="pt-2 space-y-1 text-xs text-slate-400">
                    <div>
                      <span className="text-slate-300 font-medium">Duration:</span> {course.duration} ·{' '}
                      <span className="text-slate-300 font-medium">Certificate:</span>{' '}
                      {course.hasCertificate ? 'Available' : 'Self-study (No certificate)'}
                    </div>
                    <div>
                      <span className="text-slate-300 font-medium">Pricing:</span> {course.priceInfo}
                    </div>
                    <div>
                      <span className="text-slate-300 font-medium">Prerequisites:</span>{' '}
                      {course.prerequisites.length > 0 ? course.prerequisites.join(', ') : 'None required'}
                    </div>
                  </div>

                  {linkCheck && !linkCheck.checking && linkCheck.note && (
                    <p className={`text-[11px] font-mono ${linkCheck.reachable ? 'text-emerald-300' : 'text-[#F2BB58]'}`}>
                      {linkCheck.note}
                    </p>
                  )}
                </div>

                <div className="pt-4 border-t border-[#263D78] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <a
                      href={course.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-[#26C7E8] hover:underline flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <span>Visit Official Course</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>

                    <button
                      type="button"
                      disabled={linkCheck?.checking}
                      onClick={() => handleVerifyUrl(course)}
                      className="text-[11px] font-mono text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
                    >
                      {linkCheck?.checking ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Link2 className="w-3 h-3" />
                      )}
                      <span>Verify Link</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {currentEnrollment?.status === 'completed' && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    )}
                    <select
                      aria-label={`Track status for ${course.title}`}
                      disabled={savingId === course.courseId}
                      value={currentEnrollment?.status ?? ''}
                      onChange={(e) => {
                        const val = e.target.value as EnrollmentStatus;
                        if (val) handleStatusChange(course, val);
                      }}
                      className="bg-[#0B1022] border border-[#263D78] rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#26C7E8]"
                    >
                      <option value="">Track Course...</option>
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {displayedCourses.length === 0 && !loading && (
        <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-10 text-center text-sm text-slate-300">
          No matching courses found for your active filters. Adjust filters or enable live web search grounding and click Search.
        </div>
      )}
    </div>
  );
}
