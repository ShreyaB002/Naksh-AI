import { useState, type FormEvent } from 'react';
import {
  Plus,
  Loader2,
  CheckCircle2,
  Circle,
  Lock,
  SkipForward,
  Award,
  ExternalLink,
  BookOpen,
  Calendar,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AssessmentRecord,
  DiagnosticQuestion,
  DiscoveryProfile,
  LearningRoadmap,
  RoadmapModule,
  RoadmapPhase,
} from '../types/naksh';
import { CharacterStage3D } from './nakshlok/CharacterStage3D';

interface RoadmapBuilderProps {
  profile: DiscoveryProfile | null;
  roadmaps: LearningRoadmap[];
  initialSkill?: string;
  onSaveRoadmap: (roadmap: Omit<LearningRoadmap, 'id' | 'uid' | 'createdAt' | 'updatedAt'>) => Promise<LearningRoadmap>;
  onUpdateRoadmap: (roadmap: LearningRoadmap, xpEarned?: number, achievement?: string) => Promise<void>;
  onDeleteRoadmap: (roadmapId: string) => Promise<void>;
  onFindCourses: (skill: string) => void;
  onOpenTimetable: () => void;
  onSaveAssessment?: (record: Omit<AssessmentRecord, 'id' | 'uid' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onOpenAdaptive?: () => void;
  onOpenMadhav?: (topic: string, context: string) => void;
}

const PRESET_GOALS = [
  'MERN Stack',
  'AI & Machine Learning',
  'Robotics & Embedded Systems',
  'Data Science & Analytics',
  'Cloud & DevOps',
];

function computeProgress(phases: RoadmapPhase[]): number {
  const total = phases.reduce((sum, p) => sum + p.modules.length, 0);
  if (total === 0) return 0;
  const done = phases.reduce(
    (sum, p) => sum + p.modules.filter((m) => m.status === 'completed' || m.status === 'skipped').length,
    0,
  );
  return Math.round((done / total) * 100);
}

function unlockDependentModules(phases: RoadmapPhase[]): RoadmapPhase[] {
  const completedTitles = new Set<string>();
  for (const phase of phases) {
    for (const mod of phase.modules) {
      if (mod.status === 'completed' || mod.status === 'skipped') {
        completedTitles.add(mod.title.toLowerCase().trim());
      }
    }
  }

  return phases.map((phase) => ({
    ...phase,
    modules: phase.modules.map((mod) => {
      if (mod.status !== 'locked') return mod;
      const prereqsMet =
        mod.prerequisites.length === 0 ||
        mod.prerequisites.every((req) => completedTitles.has(req.toLowerCase().trim()));
      return prereqsMet ? { ...mod, status: 'available' } : mod;
    }),
  }));
}

export function RoadmapBuilder({
  profile,
  roadmaps,
  initialSkill = '',
  onSaveRoadmap,
  onUpdateRoadmap,
  onDeleteRoadmap,
  onFindCourses,
  onOpenTimetable,
  onSaveAssessment,
  onOpenAdaptive,
  onOpenMadhav,
}: RoadmapBuilderProps) {
  const [newGoal, setNewGoal] = useState(initialSkill || '');
  const [skipTopicsInput, setSkipTopicsInput] = useState('');
  const [selectedId, setSelectedId] = useState<string>(roadmaps[0]?.id ?? '');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Diagnostic & verification quiz state
  const [quizModule, setQuizModule] = useState<{
    roadmap: LearningRoadmap;
    module: RoadmapModule;
    mode: 'skip' | 'verify';
  } | null>(null);
  const [quizQuestions, setQuizQuestions] = useState<DiagnosticQuestion[]>([]);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [quizLoading, setQuizLoading] = useState(false);

  const activeRoadmap = roadmaps.find((r) => r.id === selectedId) ?? roadmaps[0] ?? null;

  const handleGenerate = async (goalText: string) => {
    const clean = goalText.trim();
    if (!clean || generating) return;
    setGenerating(true);
    setError(null);

    try {
      const skipTopics = skipTopicsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch('/api/ai/generate-roadmap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile: profile ?? {},
          targetSkill: clean,
          skipTopics,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate roadmap');
      }

      const saved = await onSaveRoadmap(data);
      if (saved.id) setSelectedId(saved.id);
      setNewGoal('');
      setSkipTopicsInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate roadmap.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    handleGenerate(newGoal);
  };

  const toggleModuleStatus = async (roadmap: LearningRoadmap, moduleId: string, nextStatus: RoadmapModule['status']) => {
    const targetMod = roadmap.phases.flatMap((p) => p.modules).find((m) => m.id === moduleId);
    const wasDone = targetMod?.status === 'completed' || targetMod?.status === 'skipped';
    const isNowDone = nextStatus === 'completed' || nextStatus === 'skipped';

    const updatedPhases = unlockDependentModules(
      roadmap.phases.map((phase) => ({
        ...phase,
        modules: phase.modules.map((mod) =>
          mod.id === moduleId ? { ...mod, status: nextStatus } : mod,
        ),
      })),
    );

    const progressPercent = computeProgress(updatedPhases);
    const updatedRoadmap: LearningRoadmap = {
      ...roadmap,
      phases: updatedPhases,
      progressPercent,
      status: progressPercent === 100 ? 'completed' : 'active',
    };

    const xpEarned = !wasDone && isNowDone ? targetMod?.xpReward ?? 100 : 0;
    const achievement = progressPercent === 100 ? `Mastered: ${roadmap.targetSkill}` : undefined;
    await onUpdateRoadmap(updatedRoadmap, xpEarned, achievement);
  };

  const openDiagnosticQuiz = async (
    roadmap: LearningRoadmap,
    mod: RoadmapModule,
    mode: 'skip' | 'verify' = 'verify',
  ) => {
    setQuizModule({ roadmap, module: mod, mode });
    setQuizQuestions([]);
    setQuizAnswers({});
    setQuizSubmitted(false);
    setQuizLoading(true);

    try {
      const res = await fetch('/api/ai/diagnostic-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          skillTopic: roadmap.targetSkill,
          moduleTitle: mod.title,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Quiz generation failed');
      setQuizQuestions(data.questions ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load diagnostic quiz.');
      setQuizModule(null);
    } finally {
      setQuizLoading(false);
    }
  };

  const submitDiagnosticQuiz = async () => {
    if (!quizModule || quizQuestions.length === 0) return;
    setQuizSubmitted(true);
    const correctCount = quizQuestions.filter((q) => quizAnswers[q.id] === q.correctIndex).length;
    const score = Math.round((correctCount / quizQuestions.length) * 100);
    const passed = score >= 75;
    const mistakes = quizQuestions
      .filter((q) => quizAnswers[q.id] !== q.correctIndex)
      .map((q) => q.question.slice(0, 110));

    if (onSaveAssessment) {
      await onSaveAssessment({
        roadmapId: quizModule.roadmap.id ?? '',
        moduleId: quizModule.module.id,
        topic: quizModule.module.assessmentTopic || quizModule.module.title,
        assessmentType: quizModule.mode === 'skip' ? 'diagnostic' : 'module_quiz',
        score,
        totalQuestions: quizQuestions.length,
        correctCount,
        passed,
        weakTopics: passed ? [] : [quizModule.module.title.slice(0, 110)],
        mistakes,
      });
    }

    if (passed) {
      await toggleModuleStatus(
        quizModule.roadmap,
        quizModule.module.id,
        quizModule.mode === 'skip' ? 'skipped' : 'completed',
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Add Goal / Generate Roadmap Bar */}
      <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-6">
        <div className="mb-4">
          <p className="text-xs font-mono text-[#26C7E8] mb-1">Dependency-Validated Path Engine</p>
          <h2 className="font-display text-2xl font-semibold text-white">
            Generate or Expand Learning Roadmaps
          </h2>
          <p className="text-sm text-slate-300 mt-1">
            Structured across Foundations, Intermediate, Advanced, and Capstone phases—validating true prerequisites and letting you test out of skills you already know.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <input
            type="text"
            value={newGoal}
            onChange={(e) => setNewGoal(e.target.value)}
            placeholder="Target skill or stack (e.g., MERN Stack, Robotics, AI/ML, Cloud)..."
            className="lg:col-span-5 bg-[#0B1022] border border-[#263D78] rounded-lg px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#26C7E8]"
          />
          <input
            type="text"
            value={skipTopicsInput}
            onChange={(e) => setSkipTopicsInput(e.target.value)}
            placeholder="Optional skills to skip (e.g., HTML, Git, Python basics)"
            className="lg:col-span-4 bg-[#0B1022] border border-[#263D78] rounded-lg px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#26C7E8]"
          />
          <button
            type="submit"
            disabled={generating || !newGoal.trim()}
            className="lg:col-span-3 px-5 py-3 rounded-lg bg-[#26C7E8] text-[#0B1022] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#49D3F0] transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            <span>{generating ? 'Building Path...' : 'Generate Roadmap'}</span>
          </button>
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-400">Validated blueprints:</span>
          {PRESET_GOALS.map((preset) => (
            <button
              key={preset}
              type="button"
              disabled={generating}
              onClick={() => handleGenerate(preset)}
              className="px-3 py-1.5 rounded-lg bg-[#0B1022] border border-[#263D78] text-slate-300 hover:text-white hover:border-[#26C7E8] transition-colors cursor-pointer"
            >
              {preset}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
            {error}
          </div>
        )}
      </div>

      {/* Roadmap Selector Tabs */}
      {roadmaps.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {roadmaps.map((rm) => (
            <button
              key={rm.id}
              type="button"
              onClick={() => setSelectedId(rm.id ?? '')}
              className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors flex items-center gap-2 cursor-pointer ${
                activeRoadmap?.id === rm.id
                  ? 'bg-[#263D78] text-white'
                  : 'bg-[#10172F] border border-[#263D78] text-slate-300 hover:text-white'
              }`}
            >
              <span>{rm.targetSkill}</span>
              <span className="font-mono text-[#F2BB58] tabular-nums">{rm.progressPercent}%</span>
            </button>
          ))}
        </div>
      )}

      {/* Active Roadmap Canvas */}
      {activeRoadmap ? (
        <div className="space-y-6">
          {/* Overview Header + Live 3D Madhav Roadmap Guide */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
            <div className="xl:col-span-8 bg-[#10172F] border border-[#263D78] rounded-xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[#263D78]">
                  <div>
                    <p className="text-xs font-mono text-[#F2BB58] mb-1">
                      {activeRoadmap.status === 'completed' ? 'Completed Trajectory' : 'Active Learning Path'} · {activeRoadmap.progressPercent}% Complete
                    </p>
                    <h3 className="font-display text-2xl font-semibold text-white">{activeRoadmap.title}</h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onFindCourses(activeRoadmap.targetSkill)}
                      className="px-4 py-2 rounded-lg border border-[#263D78] text-xs font-medium text-white hover:border-[#26C7E8] flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-[#26C7E8]" />
                      <span>Find Courses</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenTimetable}
                      className="px-4 py-2 rounded-lg border border-[#263D78] text-xs font-medium text-white hover:border-[#7654DA] flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Calendar className="w-3.5 h-3.5 text-[#7654DA]" />
                      <span>Schedule Sessions</span>
                    </button>
                    {activeRoadmap.id && (
                      <button
                        type="button"
                        onClick={() => onDeleteRoadmap(activeRoadmap.id!)}
                        title="Remove roadmap"
                        className="p-2 rounded-lg border border-[#263D78] text-slate-400 hover:text-rose-300 hover:border-rose-500/60 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-sm text-slate-300 leading-relaxed pt-4">{activeRoadmap.summary}</p>
              </div>
              <div className="mt-4 h-2 w-full rounded-full bg-[#0B1022] overflow-hidden">
                <div
                  className="h-full bg-[#26C7E8] transition-all duration-300"
                  style={{ width: `${activeRoadmap.progressPercent}%` }}
                />
              </div>
            </div>

            <div className="xl:col-span-4">
              <CharacterStage3D
                character="madhav"
                expression={activeRoadmap.progressPercent === 100 ? 'celebrating' : 'talking'}
                subtitle="Module Guide"
                title="Madhav"
                heightClass="h-44"
                showExpressionBar={false}
                speechText={
                  activeRoadmap.progressPercent === 100
                    ? `Constellation mastered for ${activeRoadmap.targetSkill}! Visit Naksh Lok to inspect your illuminated stars.`
                    : `Focus on available modules in ${activeRoadmap.targetSkill}. Verify mastery via quizzes or test out of prerequisites you already know.`
                }
                actionButton={
                  onOpenMadhav ? (
                    <button
                      type="button"
                      onClick={() => onOpenMadhav(activeRoadmap.targetSkill, activeRoadmap.summary)}
                      className="px-2.5 py-1 rounded-lg bg-[#26C7E8] text-[#0B1022] text-[11px] font-bold hover:bg-[#49D3F0] cursor-pointer"
                    >
                      Get Hint
                    </button>
                  ) : undefined
                }
              />
            </div>
          </div>

          {/* Phases & Modules */}
          <div className="space-y-6">
            {activeRoadmap.phases.map((phase) => (
              <div key={phase.id} className="bg-[#10172F] border border-[#263D78] rounded-xl p-6">
                <div className="flex items-center justify-between gap-4 pb-4 mb-5 border-b border-[#263D78]">
                  <h4 className="font-display text-lg font-semibold text-white">
                    0{phase.order}. {phase.name}
                  </h4>
                  <span className="text-xs font-mono text-slate-400 tabular-nums">
                    {phase.modules.filter((m) => m.status === 'completed' || m.status === 'skipped').length} / {phase.modules.length} Modules
                  </span>
                </div>

                <div className="space-y-4">
                  {phase.modules.map((mod) => {
                    const isDone = mod.status === 'completed' || mod.status === 'skipped';
                    const isLocked = mod.status === 'locked';

                    return (
                      <div
                        key={mod.id}
                        className={`p-5 rounded-xl border transition-colors ${
                          isDone
                            ? 'bg-[#0B1022]/60 border-emerald-500/40'
                            : isLocked
                              ? 'bg-[#0B1022]/40 border-[#263D78]/50 opacity-75'
                              : 'bg-[#0B1022] border-[#263D78]'
                        }`}
                      >
                        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                          <div className="space-y-2 flex-1">
                            {/* Zero-pill metadata line */}
                            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
                              <span className={mod.dependencyType === 'mandatory' ? 'text-[#26C7E8]' : 'text-[#F2BB58]'}>
                                {mod.dependencyType}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{mod.estimatedHours} hrs</span>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#F2BB58] tabular-nums">+{mod.xpReward} XP</span>
                              {mod.prerequisites.length > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>Requires: {mod.prerequisites.join(', ')}</span>
                                </>
                              )}
                            </div>

                            <h5 className="text-base font-semibold text-white">{mod.title}</h5>
                            <p className="text-xs text-slate-300 leading-relaxed">{mod.description}</p>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 text-xs">
                              <div>
                                <p className="font-mono text-slate-400 mb-1">Subskills</p>
                                <p className="text-slate-200">{mod.subskills.join(' · ')}</p>
                              </div>
                              <div>
                                <p className="font-mono text-slate-400 mb-1">Practical Project &amp; Assessment</p>
                                <p className="text-slate-200">{mod.projectIdea}</p>
                              </div>
                            </div>

                            {mod.exercises.length > 0 && (
                              <div className="pt-1 text-xs text-slate-400">
                                <span className="font-mono text-slate-300">Exercises: </span>
                                {mod.exercises.join(' · ')}
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap lg:flex-col items-stretch gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                toggleModuleStatus(
                                  activeRoadmap,
                                  mod.id,
                                  isDone ? 'available' : 'completed',
                                )
                              }
                              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                                isDone
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                  : isLocked
                                    ? 'bg-[#10172F] border border-[#263D78] text-slate-300 hover:border-[#26C7E8]'
                                    : 'bg-[#26C7E8] text-[#0B1022] hover:bg-[#49D3F0]'
                              }`}
                            >
                              {mod.status === 'skipped' ? (
                                <SkipForward className="w-3.5 h-3.5" />
                              ) : isDone ? (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              ) : isLocked ? (
                                <Lock className="w-3.5 h-3.5" />
                              ) : (
                                <Circle className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {mod.status === 'skipped'
                                  ? 'Skipped (Mastered)'
                                  : isDone
                                    ? 'Completed'
                                    : isLocked
                                      ? 'Mark Complete Anyway'
                                      : 'Mark Complete'}
                              </span>
                            </button>

                            {!isDone && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openDiagnosticQuiz(activeRoadmap, mod, 'verify')}
                                  className="px-3.5 py-2 rounded-lg border border-[#26C7E8]/60 text-xs font-medium text-[#26C7E8] hover:bg-[#26C7E8]/15 transition-colors whitespace-nowrap cursor-pointer"
                                >
                                  Verify Mastery Quiz
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openDiagnosticQuiz(activeRoadmap, mod, 'skip')}
                                  className="px-3.5 py-2 rounded-lg border border-[#263D78] text-xs font-medium text-slate-200 hover:border-[#F2BB58] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                                >
                                  Test Out &amp; Skip
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Certifications */}
          {activeRoadmap.certifications.length > 0 && (
            <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-6">
              <div className="flex items-center gap-2 text-[#F2BB58] mb-4">
                <Award className="w-4 h-4" />
                <h4 className="font-display text-base font-semibold text-white">
                  Recommended Industry Certifications
                </h4>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeRoadmap.certifications.map((cert, idx) => (
                  <a
                    key={idx}
                    href={cert.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-4 rounded-lg bg-[#0B1022] border border-[#263D78] hover:border-[#26C7E8] transition-colors flex items-start justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs font-mono text-[#26C7E8] mb-1">
                        {cert.provider} · {cert.level}
                      </p>
                      <p className="text-sm font-semibold text-white mb-1">{cert.title}</p>
                      <p className="text-xs text-slate-400">{cert.costNote}</p>
                    </div>
                    <ExternalLink className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-10 text-center">
          <p className="text-sm text-slate-300">
            Generate your first personalized roadmap above using any skill or preset track.
          </p>
        </div>
      )}

      {/* Diagnostic Assessment Modal */}
      {quizModule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060914]/85 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-2xl bg-[#10172F] border border-[#263D78] rounded-xl p-6 max-h-[88vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#263D78]">
              <div>
                <p className="text-xs font-mono text-[#F2BB58] mb-1">Diagnostic Competency Check</p>
                <h3 className="font-display text-xl font-semibold text-white">{quizModule.module.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setQuizModule(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-[#182246] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {quizLoading ? (
              <div className="py-12 flex flex-col items-center gap-3 text-sm text-slate-300">
                <Loader2 className="w-6 h-6 text-[#26C7E8] animate-spin" />
                <span>Preparing targeted assessment questions...</span>
              </div>
            ) : (
              <div className="space-y-6 pt-5">
                {quizQuestions.map((q, qIdx) => (
                  <div key={q.id} className="space-y-2.5">
                    <p className="text-sm font-medium text-white">
                      {qIdx + 1}. {q.question}
                    </p>
                    <div className="space-y-2">
                      {q.options.map((opt, oIdx) => {
                        const chosen = quizAnswers[q.id] === oIdx;
                        const isCorrect = q.correctIndex === oIdx;
                        let style = 'bg-[#0B1022] border-[#263D78] text-slate-200 hover:border-[#26C7E8]';
                        if (quizSubmitted) {
                          if (isCorrect) style = 'bg-emerald-950/60 border-emerald-500 text-emerald-200';
                          else if (chosen) style = 'bg-rose-950/60 border-rose-500 text-rose-200';
                        } else if (chosen) {
                          style = 'bg-[#263D78] border-[#26C7E8] text-white';
                        }

                        return (
                          <button
                            key={oIdx}
                            type="button"
                            disabled={quizSubmitted}
                            onClick={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                            className={`w-full text-left px-4 py-2.5 rounded-lg border text-xs transition-colors cursor-pointer ${style}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {quizSubmitted && (
                      <p className="text-xs text-slate-300 bg-[#0B1022] p-3 rounded-lg border border-[#263D78]/70">
                        {q.explanation}
                      </p>
                    )}
                  </div>
                ))}

                {!quizSubmitted ? (
                  <button
                    type="button"
                    disabled={Object.keys(quizAnswers).length < quizQuestions.length}
                    onClick={submitDiagnosticQuiz}
                    className="w-full py-3 rounded-lg bg-[#26C7E8] text-[#0B1022] font-semibold text-sm hover:bg-[#49D3F0] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {quizModule.mode === 'skip'
                      ? 'Submit Diagnostic (75%+ skips module & earns XP)'
                      : 'Submit Mastery Quiz (75%+ verifies module & earns XP)'}
                  </button>
                ) : (
                  <div className="p-4 rounded-lg bg-[#0B1022] border border-[#263D78] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="text-sm">
                      <span className="font-mono text-[#F2BB58] tabular-nums">
                        Score: {quizQuestions.filter((q) => quizAnswers[q.id] === q.correctIndex).length}/{quizQuestions.length}
                      </span>
                      <p className="text-xs text-slate-300 mt-0.5">
                        {quizQuestions.filter((q) => quizAnswers[q.id] === q.correctIndex).length >=
                        Math.ceil(quizQuestions.length * 0.75)
                          ? `Competency verified! Module marked as ${quizModule.mode === 'skip' ? 'skipped' : 'completed'} and dependent nodes unlocked.`
                          : 'Score below 75%. Passive viewing does not prove mastery—launch the Adaptive Engine for simpler breakdowns & a recovery timetable.'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {quizQuestions.filter((q) => quizAnswers[q.id] === q.correctIndex).length <
                        Math.ceil(quizQuestions.length * 0.75) &&
                        onOpenAdaptive && (
                          <button
                            type="button"
                            onClick={() => {
                              setQuizModule(null);
                              onOpenAdaptive();
                            }}
                            className="px-4 py-2 rounded-lg bg-[#F2BB58] text-[#0B1022] text-xs font-semibold cursor-pointer"
                          >
                            Open Adaptive Recovery
                          </button>
                        )}
                      <button
                        type="button"
                        onClick={() => setQuizModule(null)}
                        className="px-4 py-2 rounded-lg bg-[#263D78] text-white text-xs font-medium cursor-pointer"
                      >
                        Done
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
