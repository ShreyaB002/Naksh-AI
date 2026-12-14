import { useState, type FormEvent } from 'react';
import { ArrowRight, Compass, Loader2, Sparkles, Clock, Layers } from 'lucide-react';
import type { DiscoveryProfile, FeasibilityAnalysis } from '../types/naksh';

interface FeasibilityAnalyzerProps {
  profile: DiscoveryProfile | null;
  savedAnalyses: FeasibilityAnalysis[];
  initialTarget?: string;
  onSaveAnalysis: (analysis: Omit<FeasibilityAnalysis, 'id' | 'uid' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onGenerateRoadmap: (targetSkill: string) => void;
}

const EXAMPLE_SCENARIOS = [
  'Robotics & Embedded AI (from Mechanical Engineering)',
  'MERN Stack Full-Stack Development',
  'AI & Machine Learning Engineering',
  'Simulation & Autonomous Systems',
];

export function FeasibilityAnalyzer({
  profile,
  savedAnalyses,
  initialTarget = '',
  onSaveAnalysis,
  onGenerateRoadmap,
}: FeasibilityAnalyzerProps) {
  const [targetSkill, setTargetSkill] = useState(
    initialTarget || profile?.targetSkills?.[0] || 'Robotics & Coding',
  );
  const [activeAnalysis, setActiveAnalysis] = useState<FeasibilityAnalysis | null>(
    savedAnalyses[0] ?? null,
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runAnalysis = async (skillInput: string) => {
    const clean = skillInput.trim();
    if (!clean || loading) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/ai/feasibility', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile: profile ?? {},
          targetSkill: clean,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to analyze skill feasibility');
      }

      const full: FeasibilityAnalysis = {
        uid: profile?.uid ?? '',
        ...data,
      };
      setActiveAnalysis(full);
      await onSaveAnalysis(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete feasibility analysis.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    runAnalysis(targetSkill);
  };

  return (
    <div className="space-y-6">
      {/* Query Bar */}
      <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-5">
          <div>
            <p className="text-xs font-mono text-[#26C7E8] mb-1">Skill Feasibility &amp; Cross-Disciplinary Bridge</p>
            <h2 className="font-display text-2xl font-semibold text-white">
              Evaluate any career path against your real background
            </h2>
            <p className="text-sm text-slate-300 mt-1">
              Discover transferable strengths, realistic time investment, and hidden interdisciplinary opportunities—never limited by your degree title.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={targetSkill}
            onChange={(e) => setTargetSkill(e.target.value)}
            placeholder="Enter a skill or career path (e.g., Coding, Robotics, AI, MERN Stack, Cloud)..."
            className="flex-1 bg-[#0B1022] border border-[#263D78] rounded-lg px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#26C7E8]"
          />
          <button
            type="submit"
            disabled={loading || !targetSkill.trim()}
            className="px-6 py-3 rounded-lg bg-[#26C7E8] text-[#0B1022] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#49D3F0] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Compass className="w-4 h-4" />}
            <span>{loading ? 'Analyzing...' : 'Run Feasibility Analysis'}</span>
          </button>
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-400">Quick scenarios:</span>
          {EXAMPLE_SCENARIOS.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => {
                setTargetSkill(example);
                runAnalysis(example);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#0B1022] border border-[#263D78] text-slate-300 hover:text-white hover:border-[#26C7E8] transition-colors cursor-pointer"
            >
              {example}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
            {error}
          </div>
        )}
      </div>

      {/* Saved Analyses Switcher */}
      {savedAnalyses.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono text-slate-400 mr-1">Saved Briefs:</span>
          {savedAnalyses.map((item) => (
            <button
              key={item.id || item.targetSkill}
              type="button"
              onClick={() => setActiveAnalysis(item)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                activeAnalysis?.targetSkill === item.targetSkill
                  ? 'bg-[#263D78] text-white'
                  : 'bg-[#10172F] border border-[#263D78] text-slate-300 hover:text-white'
              }`}
            >
              {item.targetSkill}
            </button>
          ))}
        </div>
      )}

      {/* Results View */}
      {activeAnalysis ? (
        <div className="space-y-6">
          {/* Summary Header */}
          <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[#263D78]">
              <div>
                <p className="text-xs font-mono text-[#F2BB58] mb-1">
                  {activeAnalysis.fitLevel}
                </p>
                <h3 className="font-display text-2xl font-semibold text-white">
                  {activeAnalysis.targetSkill}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-6">
                <div>
                  <p className="text-[11px] font-mono text-slate-400">Estimated Effort</p>
                  <p className="font-mono text-lg font-semibold text-[#26C7E8] tabular-nums">
                    {activeAnalysis.estimatedHours} hrs · {activeAnalysis.estimatedWeeks} wks
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onGenerateRoadmap(activeAnalysis.targetSkill)}
                  className="px-5 py-2.5 rounded-lg bg-[#26C7E8] text-[#0B1022] font-semibold text-sm flex items-center gap-2 hover:bg-[#49D3F0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Build This Roadmap</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <p className="text-sm text-slate-200 leading-relaxed pt-5">
              {activeAnalysis.suitabilitySummary}
            </p>
          </div>

          {/* Transferable Skills & Missing Prerequisites */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-6">
              <div className="flex items-center gap-2 text-[#F2BB58] mb-4">
                <Sparkles className="w-4 h-4" />
                <h4 className="font-display text-base font-semibold text-white">
                  Existing Transferable Strengths
                </h4>
              </div>
              <ul className="space-y-2.5 text-sm text-slate-200">
                {activeAnalysis.transferableSkills.map((skill, idx) => (
                  <li key={idx} className="py-2 border-b border-[#263D78]/50 last:border-b-0">
                    {skill}
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-6">
              <div className="flex items-center gap-2 text-[#26C7E8] mb-4">
                <Clock className="w-4 h-4" />
                <h4 className="font-display text-base font-semibold text-white">
                  Prerequisites &amp; Bridge Plan
                </h4>
              </div>
              <div className="space-y-3">
                {activeAnalysis.missingPrerequisites.map((gap, idx) => (
                  <div key={idx} className="pb-3 border-b border-[#263D78]/50 last:border-b-0">
                    <div className="flex items-center justify-between gap-3 mb-1">
                      <span className="text-sm font-medium text-white">{gap.skill}</span>
                      <span className="text-xs font-mono text-slate-400 tabular-nums shrink-0">
                        {gap.priority} · {gap.estimatedHours}h
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{gap.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Interdisciplinary Career Applications */}
          <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-6">
            <div className="flex items-center gap-2 text-[#7654DA] mb-4">
              <Layers className="w-4 h-4" />
              <h4 className="font-display text-base font-semibold text-white">
                Cross-Disciplinary Career Applications
              </h4>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeAnalysis.careerApplications.map((app, idx) => (
                <div key={idx} className="p-4 rounded-lg bg-[#0B1022] border border-[#263D78]">
                  <p className="text-xs font-mono text-[#26C7E8] mb-1">{app.field}</p>
                  <p className="text-sm font-semibold text-white mb-2">{app.roleTitle}</p>
                  <p className="text-xs text-slate-300 leading-relaxed mb-2">{app.description}</p>
                  <p className="text-xs text-[#F2BB58] leading-relaxed">{app.bridgeReason}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Alternative Recommendations */}
          {activeAnalysis.alternativeRecommendations.length > 0 && (
            <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-6">
              <h4 className="font-display text-base font-semibold text-white mb-3">
                Adjacent &amp; Alternative Paths Worth Exploring
              </h4>
              <div className="flex flex-wrap gap-2.5">
                {activeAnalysis.alternativeRecommendations.map((alt) => (
                  <button
                    key={alt}
                    type="button"
                    onClick={() => {
                      setTargetSkill(alt);
                      runAnalysis(alt);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#0B1022] border border-[#263D78] text-xs text-slate-200 hover:border-[#26C7E8] hover:text-white transition-colors cursor-pointer"
                  >
                    {alt}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-10 text-center">
          <p className="text-sm text-slate-300 mb-2">
            No feasibility brief generated yet. Enter any skill or select a scenario above to map transferable skills and career crossovers.
          </p>
        </div>
      )}
    </div>
  );
}
