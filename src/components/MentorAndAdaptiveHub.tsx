import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Brain,
  CalendarPlus,
  CheckCircle2,
  Compass,
  FastForward,
  HelpCircle,
  Loader2,
  Send,
  ShieldAlert,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import type {
  AdaptiveAnalysisResult,
  AdaptiveTimetableSlot,
  AssessmentRecord,
  CourseEnrollment,
  DiagnosticQuestion,
  DiscoveryProfile,
  LearningRoadmap,
  MentorResponse,
  ScheduleTask,
  UserProfile,
  WorkspaceSection,
} from '../types/naksh';
import { CharacterStage3D } from './nakshlok/CharacterStage3D';

interface MentorAndAdaptiveHubProps {
  userProfile: UserProfile;
  discoveryProfile: DiscoveryProfile | null;
  roadmaps: LearningRoadmap[];
  enrollments: CourseEnrollment[];
  assessments: AssessmentRecord[];
  tasks: ScheduleTask[];
  initialTab?: 'mentor' | 'adaptive';
  onNavigate: (section: WorkspaceSection) => void;
  onApplyTimetableAdjustments: (slots: AdaptiveTimetableSlot[]) => Promise<void>;
  onSaveAssessment: (record: Omit<AssessmentRecord, 'id' | 'uid' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onAccelerateModules: (moduleIds: string[]) => Promise<void>;
}

interface MentorChatMessage {
  role: 'assistant' | 'user';
  text: string;
  meta?: MentorResponse;
}

const QUICK_PROMPTS = [
  { label: 'Explain My Next Concept', prompt: 'Explain the key concept in my current roadmap module simply and give a practical example.' },
  { label: 'Career Opportunities', prompt: 'How do my current skills and degree connect to high-growth careers?' },
  { label: 'Check Prerequisites', prompt: 'Am I missing any prerequisites before tackling the next phase of my roadmap?' },
  { label: 'Course & Project Advice', prompt: 'Which verified course and hands-on project should I focus on next?' },
  { label: 'Optimize My Schedule', prompt: 'How should I pace my study hours this week without burning out?' },
  { label: 'Review Weak Areas', prompt: 'Review my recent assessment scores and mistakes and tell me what to fix first.' },
];

export function MentorAndAdaptiveHub({
  userProfile,
  discoveryProfile,
  roadmaps,
  enrollments,
  assessments,
  tasks,
  initialTab = 'mentor',
  onNavigate,
  onApplyTimetableAdjustments,
  onSaveAssessment,
  onAccelerateModules,
}: MentorAndAdaptiveHubProps) {
  const [activeTab, setActiveTab] = useState<'mentor' | 'adaptive'>(initialTab);

  // Mentor chat state
  const [messages, setMessages] = useState<MentorChatMessage[]>([
    {
      role: 'assistant',
      text: `Welcome back, ${userProfile.displayName}. I have reviewed your ${
        discoveryProfile?.degree ? `${discoveryProfile.degree} ${discoveryProfile.specialization || ''}`.trim() : 'learner profile'
      }, ${roadmaps.length} active roadmap(s), ${enrollments.length} tracked course(s), and ${assessments.length} logged assessment(s). Ask me about any concept, career pathway, prerequisite gap, project idea, or study adjustment.`,
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [mentorLoading, setMentorLoading] = useState(false);
  const [mentorError, setMentorError] = useState<string | null>(null);

  // Adaptive engine state
  const [adaptiveResult, setAdaptiveResult] = useState<AdaptiveAnalysisResult | null>(null);
  const [adaptiveLoading, setAdaptiveLoading] = useState(false);
  const [adaptiveError, setAdaptiveError] = useState<string | null>(null);
  const [applyingSchedule, setApplyingSchedule] = useState(false);
  const [scheduleAppliedMsg, setScheduleAppliedMsg] = useState<string | null>(null);
  const [accelerating, setAccelerating] = useState(false);
  const [acceleratedMsg, setAcceleratedMsg] = useState<string | null>(null);
  const [completedExerciseIdx, setCompletedExerciseIdx] = useState<number[]>([]);

  // Reassessment modal state
  const [reassessTopic, setReassessTopic] = useState<string | null>(null);
  const [reassessQuestions, setReassessQuestions] = useState<DiagnosticQuestion[]>([]);
  const [reassessAnswers, setReassessAnswers] = useState<Record<string, number>>({});
  const [reassessLoading, setReassessLoading] = useState(false);
  const [reassessSubmitted, setReassessSubmitted] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const buildCompactRoadmaps = () =>
    roadmaps.slice(0, 6).map((rm) => {
      const modules = rm.phases.flatMap((p) => p.modules);
      return {
        id: rm.id ?? '',
        title: rm.title,
        targetSkill: rm.targetSkill,
        progressPercent: rm.progressPercent,
        completedModules: modules.filter((m) => m.status === 'completed' || m.status === 'skipped').map((m) => m.title),
        activeModules: modules.filter((m) => m.status === 'available' || m.status === 'in_progress').map((m) => m.title),
        lockedModules: modules.filter((m) => m.status === 'locked').map((m) => m.title),
        modules: modules.map((m) => ({
          id: m.id,
          title: m.title,
          status: m.status,
          estimatedHours: m.estimatedHours,
          assessmentTopic: m.assessmentTopic,
        })),
      };
    });

  const sendMentorMessage = async (text: string) => {
    const clean = text.trim();
    if (!clean || mentorLoading) return;

    const nextMessages: MentorChatMessage[] = [...messages, { role: 'user', text: clean }];
    setMessages(nextMessages);
    setInputText('');
    setMentorLoading(true);
    setMentorError(null);

    try {
      const res = await fetch('/api/ai/mentor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          learnerName: userProfile.displayName,
          xp: userProfile.xp,
          level: userProfile.level,
          streak: userProfile.streak,
          discoveryProfile,
          roadmaps: buildCompactRoadmaps().map(({ modules: _m, ...rest }) => rest),
          enrollments: enrollments.slice(0, 15).map((e) => ({
            title: e.title,
            provider: e.provider,
            status: e.status,
          })),
          assessments: assessments.slice(0, 15).map((a) => ({
            topic: a.topic,
            score: a.score,
            passed: a.passed,
            weakTopics: a.weakTopics,
            mistakes: a.mistakes,
            assessmentType: a.assessmentType,
          })),
          tasksSummary: {
            total: tasks.length,
            completed: tasks.filter((t) => t.status === 'completed').length,
            pendingTitles: tasks.filter((t) => t.status !== 'completed').map((t) => t.title),
          },
          messages: nextMessages.map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Mentor request failed');
      const mentorResp = data as MentorResponse;
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: mentorResp.reply,
          meta: mentorResp,
        },
      ]);
    } catch (err) {
      setMentorError(err instanceof Error ? err.message : 'Unable to reach AI Mentor.');
    } finally {
      setMentorLoading(false);
    }
  };

  const handleMentorSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendMentorMessage(inputText);
  };

  const runAdaptiveEngine = async () => {
    setAdaptiveLoading(true);
    setAdaptiveError(null);
    setScheduleAppliedMsg(null);
    setAcceleratedMsg(null);
    try {
      const res = await fetch('/api/ai/adaptive-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          discoveryProfile,
          roadmaps: buildCompactRoadmaps().map((r) => ({
            id: r.id,
            title: r.title,
            targetSkill: r.targetSkill,
            progressPercent: r.progressPercent,
            modules: r.modules,
          })),
          assessments: assessments.slice(0, 20).map((a) => ({
            topic: a.topic,
            score: a.score,
            passed: a.passed,
            weakTopics: a.weakTopics,
            mistakes: a.mistakes,
            assessmentType: a.assessmentType,
          })),
          enrollmentsCount: enrollments.length,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Adaptive analysis failed');
      setAdaptiveResult(data as AdaptiveAnalysisResult);
    } catch (err) {
      setAdaptiveError(err instanceof Error ? err.message : 'Failed to run adaptive diagnosis.');
    } finally {
      setAdaptiveLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'adaptive' && !adaptiveResult && !adaptiveLoading) {
      runAdaptiveEngine();
    }
  }, [activeTab]);

  const handleApplySchedule = async () => {
    if (!adaptiveResult || adaptiveResult.recommendedTimetableAdjustments.length === 0) return;
    setApplyingSchedule(true);
    try {
      await onApplyTimetableAdjustments(adaptiveResult.recommendedTimetableAdjustments);
      setScheduleAppliedMsg(
        `Added ${adaptiveResult.recommendedTimetableAdjustments.length} adaptive revision/practice blocks to your Timetable.`,
      );
    } finally {
      setApplyingSchedule(false);
    }
  };

  const handleAccelerate = async () => {
    if (!adaptiveResult || adaptiveResult.skippableModuleIds.length === 0) return;
    setAccelerating(true);
    try {
      await onAccelerateModules(adaptiveResult.skippableModuleIds);
      setAcceleratedMsg(
        `Accelerated ${adaptiveResult.skippableModuleIds.length} foundational module(s) and unlocked advanced stages.`,
      );
    } finally {
      setAccelerating(false);
    }
  };

  const openReassessment = async (topic: string) => {
    setReassessTopic(topic);
    setReassessQuestions([]);
    setReassessAnswers({});
    setReassessSubmitted(false);
    setReassessLoading(true);
    try {
      const res = await fetch('/api/ai/diagnostic-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          skillTopic: roadmaps[0]?.targetSkill || topic,
          moduleTitle: topic,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to prepare reassessment');
      setReassessQuestions(data.questions ?? []);
    } catch (err) {
      setAdaptiveError(err instanceof Error ? err.message : 'Unable to load reassessment quiz.');
      setReassessTopic(null);
    } finally {
      setReassessLoading(false);
    }
  };

  const submitReassessment = async () => {
    if (!reassessTopic || reassessQuestions.length === 0) return;
    setReassessSubmitted(true);
    const correctCount = reassessQuestions.filter((q) => reassessAnswers[q.id] === q.correctIndex).length;
    const score = Math.round((correctCount / reassessQuestions.length) * 100);
    const passed = score >= 75;
    const mistakes = reassessQuestions
      .filter((q) => reassessAnswers[q.id] !== q.correctIndex)
      .map((q) => q.question.slice(0, 110));

    await onSaveAssessment({
      roadmapId: roadmaps[0]?.id ?? '',
      moduleId: '',
      topic: reassessTopic,
      assessmentType: 'reassessment',
      score,
      totalQuestions: reassessQuestions.length,
      correctCount,
      passed,
      weakTopics: passed ? [] : [reassessTopic],
      mistakes,
    });
  };

  const weakCount = assessments.filter((a) => !a.passed || a.score < 75).length;

  return (
    <div className="space-y-6">
      {/* Header & Mode Tabs */}
      <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-[#26C7E8] mb-1">
            Context-Aware AI Guidance · Verification via Assessments &amp; Projects
          </p>
          <h2 className="font-display text-2xl font-semibold text-white">
            AI Personal Mentor &amp; Adaptive Learning Engine
          </h2>
          <p className="text-sm text-slate-300 mt-1">
            Personalized guidance grounded in your {discoveryProfile?.dailyHours ?? 2}h/day budget, roadmaps, course enrollments, and assessment history.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B1022] border border-[#263D78] shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('mentor')}
            className={`px-4 py-2 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'mentor' ? 'bg-[#263D78] text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#26C7E8]" />
            <span>Personal Mentor</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('adaptive')}
            className={`px-4 py-2 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'adaptive' ? 'bg-[#7654DA] text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Brain className="w-3.5 h-3.5 text-[#F2BB58]" />
            <span>Adaptive Engine{weakCount > 0 ? ` (${weakCount} Alerts)` : ''}</span>
          </button>
        </div>
      </div>

      {/* Learner Context Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="bg-[#10172F] border border-[#263D78] rounded-lg p-3.5">
          <p className="font-mono text-slate-400">Academic Background</p>
          <p className="text-white font-medium mt-0.5 truncate">
            {discoveryProfile?.degree || discoveryProfile?.educationalBackground || 'Not set yet'}
          </p>
        </div>
        <div className="bg-[#10172F] border border-[#263D78] rounded-lg p-3.5">
          <p className="font-mono text-slate-400">Active Roadmaps</p>
          <p className="text-[#26C7E8] font-mono font-semibold mt-0.5 tabular-nums">
            {roadmaps.length} Paths · {roadmaps[0]?.progressPercent ?? 0}% Top Progress
          </p>
        </div>
        <div className="bg-[#10172F] border border-[#263D78] rounded-lg p-3.5">
          <p className="font-mono text-slate-400">Verified Assessments</p>
          <p className="text-[#F2BB58] font-mono font-semibold mt-0.5 tabular-nums">
            {assessments.length} Logged · {weakCount} Needs Review
          </p>
        </div>
        <div className="bg-[#10172F] border border-[#263D78] rounded-lg p-3.5">
          <p className="font-mono text-slate-400">Study Availability</p>
          <p className="text-white font-mono font-semibold mt-0.5 tabular-nums">
            {discoveryProfile?.dailyHours ?? 2} hrs/day · {enrollments.length} Courses
          </p>
        </div>
      </div>

      {activeTab === 'mentor' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Chat Thread */}
          <div className="lg:col-span-8 bg-[#10172F] border border-[#263D78] rounded-xl flex flex-col min-h-[520px]">
            <div className="p-4 border-b border-[#263D78] flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-mono text-[#26C7E8]">
                <Compass className="w-4 h-4" />
                <span>Personalized Educational Guide</span>
              </div>
              <span className="text-[11px] font-mono text-slate-400">
                Grounded in your live Firestore record
              </span>
            </div>

            <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[460px]">
              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                      msg.role === 'user'
                        ? 'bg-[#263D78] text-white'
                        : 'bg-[#0B1022] border border-[#263D78] text-slate-200'
                    }`}
                  >
                    {msg.meta && (
                      <p className="text-[11px] font-mono text-[#F2BB58] mb-1.5 uppercase">
                        Focus · {msg.meta.category.replace('_', ' ')}
                      </p>
                    )}
                    {msg.text}

                    {msg.meta && msg.meta.recommendedTopics.length > 0 && (
                      <p className="text-xs font-mono text-slate-400 mt-3 pt-2 border-t border-[#263D78]/70">
                        Key topics: {msg.meta.recommendedTopics.join(' · ')}
                      </p>
                    )}

                    {msg.meta && msg.meta.suggestedActions.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {msg.meta.suggestedActions.map((act, aIdx) => (
                          <button
                            key={aIdx}
                            type="button"
                            onClick={() => onNavigate(act.targetSection)}
                            className="px-3 py-1.5 rounded-lg bg-[#10172F] border border-[#26C7E8]/50 text-xs font-medium text-[#26C7E8] hover:bg-[#26C7E8]/15 flex items-center gap-1 cursor-pointer"
                          >
                            <span>{act.label}</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {msg.meta && msg.meta.followUpQuestions.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5 max-w-[88%]">
                      {msg.meta.followUpQuestions.map((fq, fIdx) => (
                        <button
                          key={fIdx}
                          type="button"
                          onClick={() => sendMentorMessage(fq)}
                          className="px-2.5 py-1 rounded-md bg-[#0B1022] border border-[#263D78] text-[11px] text-slate-300 hover:border-[#26C7E8] hover:text-white cursor-pointer"
                        >
                          {fq}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {mentorLoading && (
                <div className="flex items-center gap-2 text-xs text-slate-300 bg-[#0B1022] border border-[#263D78] rounded-lg px-4 py-3 w-fit">
                  <Loader2 className="w-4 h-4 text-[#26C7E8] animate-spin" />
                  <span>Analyzing your roadmap, assessments &amp; study budget...</span>
                </div>
              )}
            </div>

            {mentorError && (
              <div className="mx-5 mb-2 p-3 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
                {mentorError}
              </div>
            )}

            <form onSubmit={handleMentorSubmit} className="p-4 border-t border-[#263D78] flex items-center gap-2.5">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Ask about a concept, career application, prerequisite, project, or your schedule..."
                className="flex-1 bg-[#0B1022] border border-[#263D78] rounded-lg px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#26C7E8]"
              />
              <button
                type="submit"
                disabled={mentorLoading || !inputText.trim()}
                className="px-4 py-2.5 rounded-lg bg-[#26C7E8] text-[#0B1022] font-semibold text-sm flex items-center gap-1.5 hover:bg-[#49D3F0] disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>Ask Mentor</span>
              </button>
            </form>
          </div>

          {/* Live 3D Madhav Guide & Quick Mentor Topics */}
          <div className="lg:col-span-4 space-y-4">
            <CharacterStage3D
              character="madhav"
              expression={mentorLoading ? 'thinking' : messages.length > 1 ? 'talking' : 'greeting'}
              subtitle="Live 3D AI Mentor"
              title="Madhav"
              heightClass="h-44"
              speechText={
                mentorLoading
                  ? 'Synthesizing your roadmap, study hours, and assessment records...'
                  : messages[messages.length - 1]?.role === 'assistant'
                    ? messages[messages.length - 1].text.slice(0, 165) +
                      (messages[messages.length - 1].text.length > 165 ? '...' : '')
                    : 'Ask me about any skill prerequisite, concept breakdown, or career path!'
              }
            />

            <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-[#F2BB58]">
                <HelpCircle className="w-4 h-4" />
                <h3 className="font-display text-base font-semibold text-white">Guided Mentor Prompts</h3>
              </div>
              <p className="text-xs text-slate-400">
                Tap a prompt to get context-aware guidance anchored to your profile and assessment log.
              </p>
              <div className="space-y-2">
                {QUICK_PROMPTS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    disabled={mentorLoading}
                    onClick={() => sendMentorMessage(item.prompt)}
                    className="w-full text-left p-3 rounded-lg bg-[#0B1022] border border-[#263D78] hover:border-[#26C7E8] transition-colors cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-white">{item.label}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{item.prompt}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-5 space-y-2">
              <p className="text-xs font-mono text-[#26C7E8]">Mastery Standard</p>
              <p className="text-xs text-slate-300 leading-relaxed">
                Watching videos alone never verifies mastery in NAKSH AI. Complete module quizzes, hands-on projects, or switch to the Adaptive Engine tab to verify proficiency.
              </p>
            </div>
          </div>
        </div>
      ) : (
        /* Adaptive Learning Engine Tab */
        <div className="space-y-6">
          <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-mono text-[#F2BB58] mb-1">Continuous Progress &amp; Mastery Diagnosis</p>
              <h3 className="font-display text-xl font-semibold text-white">
                {adaptiveResult ? adaptiveResult.headline : 'Analyzing your assessment results & roadmap pace...'}
              </h3>
            </div>
            <button
              type="button"
              disabled={adaptiveLoading}
              onClick={runAdaptiveEngine}
              className="px-4 py-2.5 rounded-lg bg-[#26C7E8] text-[#0B1022] font-semibold text-xs flex items-center gap-1.5 hover:bg-[#49D3F0] disabled:opacity-50 shrink-0 cursor-pointer"
            >
              {adaptiveLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Brain className="w-4 h-4" />}
              <span>{adaptiveLoading ? 'Diagnosing...' : 'Re-Run Adaptive Diagnosis'}</span>
            </button>
          </div>

          {adaptiveError && (
            <div className="p-4 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
              {adaptiveError}
            </div>
          )}

          {adaptiveLoading && !adaptiveResult ? (
            <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-12 flex flex-col items-center gap-3 text-sm text-slate-300">
              <Loader2 className="w-6 h-6 text-[#26C7E8] animate-spin" />
              <span>Evaluating quiz mistakes, module completion, and study capacity...</span>
            </div>
          ) : adaptiveResult ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Diagnosis, Simplified Concept & Exercises */}
              <div className="lg:col-span-7 space-y-6">
                <div
                  className={`rounded-xl border p-6 space-y-4 ${
                    adaptiveResult.status === 'struggling'
                      ? 'bg-[#10172F] border-[#F2BB58]/70'
                      : adaptiveResult.status === 'excelling'
                        ? 'bg-[#10172F] border-emerald-500/60'
                        : 'bg-[#10172F] border-[#263D78]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2 text-xs font-mono">
                      {adaptiveResult.status === 'struggling' ? (
                        <ShieldAlert className="w-4 h-4 text-[#F2BB58]" />
                      ) : adaptiveResult.status === 'excelling' ? (
                        <FastForward className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Target className="w-4 h-4 text-[#26C7E8]" />
                      )}
                      <span className="uppercase text-[#F2BB58]">
                        Mode · {adaptiveResult.status.replace('_', ' ')}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => openReassessment(adaptiveResult.reassessmentTopic)}
                      className="px-3.5 py-2 rounded-lg bg-[#F2BB58] text-[#0B1022] font-semibold text-xs hover:bg-[#f6cb7b] cursor-pointer"
                    >
                      Reassess Proficiency
                    </button>
                  </div>

                  {adaptiveResult.identifiedGaps.length > 0 && (
                    <div>
                      <p className="text-xs font-mono text-slate-400 mb-1.5">Identified Knowledge Gaps</p>
                      <ul className="space-y-1 text-xs text-slate-200 list-disc list-inside">
                        {adaptiveResult.identifiedGaps.map((gap, i) => (
                          <li key={i}>{gap}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="p-4 rounded-lg bg-[#0B1022] border border-[#263D78] space-y-1.5">
                    <p className="text-xs font-mono text-[#26C7E8]">Simplified Concept Breakdown</p>
                    <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                      {adaptiveResult.simplifiedExplanation}
                    </p>
                  </div>

                  {adaptiveResult.remedialTopics.length > 0 && (
                    <div className="text-xs text-slate-300">
                      <span className="font-mono text-slate-400">Recommended Review Topics: </span>
                      {adaptiveResult.remedialTopics.join(' · ')}
                    </div>
                  )}
                </div>

                {/* Practice Exercises */}
                <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-6 space-y-4">
                  <h4 className="font-display text-lg font-semibold text-white">
                    Targeted Practice Exercises
                  </h4>
                  <div className="space-y-3">
                    {adaptiveResult.practiceExercises.map((ex, idx) => {
                      const done = completedExerciseIdx.includes(idx);
                      return (
                        <div
                          key={idx}
                          className={`p-4 rounded-lg border ${
                            done ? 'bg-[#0B1022]/60 border-emerald-500/40' : 'bg-[#0B1022] border-[#263D78]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-xs font-mono text-[#26C7E8]">{ex.focusTopic}</p>
                              <p className="text-sm font-semibold text-white mt-0.5">{ex.title}</p>
                              <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{ex.prompt}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setCompletedExerciseIdx((prev) =>
                                  prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx],
                                )
                              }
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 cursor-pointer ${
                                done
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                  : 'bg-[#10172F] border border-[#263D78] text-slate-200 hover:border-[#26C7E8]'
                              }`}
                            >
                              {done ? 'Practiced' : 'Mark Practiced'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right Column: Timetable Adaptation + Acceleration / Projects */}
              <div className="lg:col-span-5 space-y-6">
                {adaptiveResult.recommendedTimetableAdjustments.length > 0 && (
                  <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-6 space-y-4">
                    <div>
                      <p className="text-xs font-mono text-[#F2BB58] mb-1">Timetable Adaptation</p>
                      <h4 className="font-display text-base font-semibold text-white">
                        Recommended Study Plan Adjustments
                      </h4>
                    </div>

                    <div className="space-y-2.5">
                      {adaptiveResult.recommendedTimetableAdjustments.map((slot, i) => (
                        <div key={i} className="p-3 rounded-lg bg-[#0B1022] border border-[#263D78] text-xs space-y-1">
                          <div className="flex items-center justify-between font-mono text-[#26C7E8]">
                            <span>Day +{slot.dayOffset} · {slot.suggestedTime}</span>
                            <span className="tabular-nums">{slot.durationMinutes}m · {slot.taskType}</span>
                          </div>
                          <p className="font-semibold text-white">{slot.title}</p>
                          <p className="text-slate-400">{slot.rationale}</p>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={applyingSchedule}
                      onClick={handleApplySchedule}
                      className="w-full py-2.5 px-4 rounded-lg bg-[#26C7E8] text-[#0B1022] font-semibold text-xs flex items-center justify-center gap-1.5 hover:bg-[#49D3F0] disabled:opacity-50 cursor-pointer"
                    >
                      {applyingSchedule ? <Loader2 className="w-4 h-4 animate-spin" /> : <CalendarPlus className="w-4 h-4" />}
                      <span>Apply Adjustments to Timetable</span>
                    </button>

                    {scheduleAppliedMsg && (
                      <p className="text-xs text-emerald-300 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>{scheduleAppliedMsg}</span>
                      </p>
                    )}
                  </div>
                )}

                {/* Acceleration & Practical Projects */}
                <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-6 space-y-4">
                  <h4 className="font-display text-base font-semibold text-white">
                    {adaptiveResult.status === 'excelling'
                      ? 'Acceleration & Advanced Projects'
                      : 'Applied Projects & Next Milestones'}
                  </h4>

                  {adaptiveResult.advancedRecommendations.length > 0 && (
                    <div className="text-xs text-slate-300 space-y-1">
                      <p className="font-mono text-[#26C7E8]">Advanced Topics Ready to Unlock</p>
                      <p>{adaptiveResult.advancedRecommendations.join(' · ')}</p>
                    </div>
                  )}

                  {adaptiveResult.projectChallenges.map((proj, pIdx) => (
                    <div key={pIdx} className="p-3.5 rounded-lg bg-[#0B1022] border border-[#263D78] space-y-1">
                      <p className="text-[11px] font-mono text-[#F2BB58]">{proj.targetSkill}</p>
                      <p className="text-xs font-semibold text-white">{proj.title}</p>
                      <p className="text-xs text-slate-300 leading-relaxed">{proj.description}</p>
                    </div>
                  ))}

                  {adaptiveResult.skippableModuleIds.length > 0 && (
                    <div className="pt-2 space-y-2 border-t border-[#263D78]">
                      <p className="text-xs text-slate-300">
                        You demonstrated strong readiness—skip {adaptiveResult.skippableModuleIds.length} foundational module(s) and accelerate into advanced stages.
                      </p>
                      <button
                        type="button"
                        disabled={accelerating}
                        onClick={handleAccelerate}
                        className="w-full py-2.5 px-4 rounded-lg bg-[#7654DA] text-white font-semibold text-xs flex items-center justify-center gap-1.5 hover:bg-[#8766E5] cursor-pointer"
                      >
                        {accelerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <FastForward className="w-4 h-4" />}
                        <span>Accelerate &amp; Skip Verified Foundations</span>
                      </button>
                      {acceleratedMsg && (
                        <p className="text-xs text-emerald-300">{acceleratedMsg}</p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* Reassessment Modal */}
      {reassessTopic && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060914]/85 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-2xl bg-[#10172F] border border-[#263D78] rounded-xl p-6 max-h-[88vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#263D78]">
              <div>
                <p className="text-xs font-mono text-[#F2BB58] mb-1">Proficiency Reassessment</p>
                <h3 className="font-display text-xl font-semibold text-white">{reassessTopic}</h3>
              </div>
              <button
                type="button"
                onClick={() => setReassessTopic(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-[#182246] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {reassessLoading ? (
              <div className="py-12 flex flex-col items-center gap-3 text-sm text-slate-300">
                <Loader2 className="w-6 h-6 text-[#26C7E8] animate-spin" />
                <span>Generating targeted reassessment questions...</span>
              </div>
            ) : (
              <div className="space-y-6 pt-5">
                {reassessQuestions.map((q, qIdx) => (
                  <div key={q.id} className="space-y-2.5">
                    <p className="text-sm font-medium text-white">
                      {qIdx + 1}. {q.question}
                    </p>
                    <div className="space-y-2">
                      {q.options.map((opt, oIdx) => {
                        const chosen = reassessAnswers[q.id] === oIdx;
                        const isCorrect = q.correctIndex === oIdx;
                        let style = 'bg-[#0B1022] border-[#263D78] text-slate-200 hover:border-[#26C7E8]';
                        if (reassessSubmitted) {
                          if (isCorrect) style = 'bg-emerald-950/60 border-emerald-500 text-emerald-200';
                          else if (chosen) style = 'bg-rose-950/60 border-rose-500 text-rose-200';
                        } else if (chosen) {
                          style = 'bg-[#263D78] border-[#26C7E8] text-white';
                        }

                        return (
                          <button
                            key={oIdx}
                            type="button"
                            disabled={reassessSubmitted}
                            onClick={() => setReassessAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                            className={`w-full text-left px-4 py-2.5 rounded-lg border text-xs transition-colors cursor-pointer ${style}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {reassessSubmitted && (
                      <p className="text-xs text-slate-300 bg-[#0B1022] p-3 rounded-lg border border-[#263D78]/70">
                        {q.explanation}
                      </p>
                    )}
                  </div>
                ))}

                {!reassessSubmitted ? (
                  <button
                    type="button"
                    disabled={Object.keys(reassessAnswers).length < reassessQuestions.length}
                    onClick={submitReassessment}
                    className="w-full py-3 rounded-lg bg-[#26C7E8] text-[#0B1022] font-semibold text-sm hover:bg-[#49D3F0] disabled:opacity-50 cursor-pointer"
                  >
                    Submit Reassessment
                  </button>
                ) : (
                  <div className="p-4 rounded-lg bg-[#0B1022] border border-[#263D78] flex items-center justify-between gap-4">
                    <div className="text-sm">
                      <span className="font-mono text-[#F2BB58] tabular-nums">
                        Score: {reassessQuestions.filter((q) => reassessAnswers[q.id] === q.correctIndex).length}/
                        {reassessQuestions.length}
                      </span>
                      <p className="text-xs text-slate-300 mt-0.5">
                        Saved to your persistent assessment ledger. Re-run Adaptive Diagnosis to update your path.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setReassessTopic(null);
                        runAdaptiveEngine();
                      }}
                      className="px-4 py-2 rounded-lg bg-[#263D78] text-white text-xs font-medium cursor-pointer"
                    >
                      Refresh Diagnosis
                    </button>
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
