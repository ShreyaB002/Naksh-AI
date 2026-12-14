import { Award, BarChart3, Calendar, CheckCircle2, Flame, ShieldAlert, TrendingUp, Trophy } from 'lucide-react';
import type {
  AssessmentRecord,
  CourseEnrollment,
  DiscoveryProfile,
  LearningRoadmap,
  LokProgression,
  ScheduleTask,
  UserProfile,
  WorkspaceSection,
  XpTransaction,
} from '../types/naksh';

interface LearningAnalyticsViewProps {
  userProfile: UserProfile;
  discoveryProfile: DiscoveryProfile | null;
  roadmaps: LearningRoadmap[];
  enrollments: CourseEnrollment[];
  tasks: ScheduleTask[];
  assessments: AssessmentRecord[];
  xpTransactions: XpTransaction[];
  lokProgression: LokProgression;
  onNavigate: (section: WorkspaceSection) => void;
}

function addDaysFromToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function LearningAnalyticsView({
  userProfile,
  discoveryProfile,
  roadmaps,
  enrollments,
  tasks,
  assessments,
  xpTransactions,
  lokProgression,
  onNavigate,
}: LearningAnalyticsViewProps) {
  const today = new Date().toISOString().slice(0, 10);
  const dailyHours = discoveryProfile?.dailyHours ?? 2;

  // Weekly learning time from tasks in last 7 days + upcoming week completed
  const completedTasks = tasks.filter((t) => t.status === 'completed');
  const totalCompletedMinutes = completedTasks.reduce((sum, t) => sum + t.durationMinutes, 0);
  const weeklyLearningHours = (totalCompletedMinutes / 60).toFixed(1);
  const weeklyPlannedMinutes = tasks.reduce((sum, t) => sum + t.durationMinutes, 0);
  const consistencyPct = tasks.length > 0 ? Math.round((completedTasks.length / tasks.length) * 100) : 0;

  // 7-day learning minutes breakdown
  const dailyBars = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const iso = d.toISOString().slice(0, 10);
    const completedMins = tasks
      .filter((t) => t.date === iso && t.status === 'completed')
      .reduce((s, t) => s + t.durationMinutes, 0);
    const plannedMins = tasks
      .filter((t) => t.date === iso)
      .reduce((s, t) => s + t.durationMinutes, 0);
    return {
      label: d.toLocaleDateString('en-US', { weekday: 'short' }),
      completedMins,
      plannedMins,
    };
  });
  const maxBarMins = Math.max(dailyHours * 60, ...dailyBars.map((b) => Math.max(b.completedMins, b.plannedMins)));

  // Module & goal completion across all roadmaps
  const allModules = roadmaps.flatMap((r) => r.phases.flatMap((p) => p.modules));
  const doneModules = allModules.filter((m) => m.status === 'completed' || m.status === 'skipped');
  const overallSkillCompletion =
    allModules.length > 0 ? Math.round((doneModules.length / allModules.length) * 100) : 0;

  // Course progress metrics
  const completedCourses = enrollments.filter((e) => e.status === 'completed').length;
  const activeCourses = enrollments.filter((e) => e.status === 'in_progress' || e.status === 'enrolled').length;
  const interestedCourses = enrollments.filter((e) => e.status === 'interested').length;

  // Assessment metrics
  const avgAssessmentScore =
    assessments.length > 0
      ? Math.round(assessments.reduce((s, a) => s + a.score, 0) / assessments.length)
      : null;
  const passedAssessments = assessments.filter((a) => a.passed).length;
  const passRate = assessments.length > 0 ? Math.round((passedAssessments / assessments.length) * 100) : null;

  // Strong & Weak skill areas derived strictly from real records
  const strongAreasSet = new Set<string>(discoveryProfile?.existingSkills ?? []);
  assessments
    .filter((a) => a.passed && a.score >= 75)
    .forEach((a) => strongAreasSet.add(a.topic));
  roadmaps
    .filter((r) => r.progressPercent >= 70)
    .forEach((r) => strongAreasSet.add(r.targetSkill));

  const weakAreasSet = new Set<string>();
  assessments
    .filter((a) => !a.passed || a.score < 75)
    .forEach((a) => {
      weakAreasSet.add(a.topic);
      a.weakTopics.forEach((wt) => weakAreasSet.add(wt));
    });
  // If recovered via a later passed reassessment on the same topic, remove from weak areas
  const latestByTopic = new Map<string, AssessmentRecord>();
  assessments.forEach((a) => latestByTopic.set(a.topic.toLowerCase(), a));
  latestByTopic.forEach((rec) => {
    if (rec.passed && rec.score >= 75) {
      weakAreasSet.delete(rec.topic);
    }
  });

  // Predicted completion dates per roadmap
  const roadmapPredictions = roadmaps.map((rm) => {
    const mods = rm.phases.flatMap((p) => p.modules);
    const remainingHours = mods
      .filter((m) => m.status !== 'completed' && m.status !== 'skipped')
      .reduce((s, m) => s + m.estimatedHours, 0);
    const daysNeeded = remainingHours === 0 ? 0 : Math.max(1, Math.ceil(remainingHours / dailyHours));
    return {
      id: rm.id ?? rm.title,
      title: rm.title,
      targetSkill: rm.targetSkill,
      progressPercent: rm.progressPercent,
      remainingHours,
      daysNeeded,
      predictedDate: remainingHours === 0 ? today : addDaysFromToday(daysNeeded),
    };
  });

  // XP progression curve from persistent transactions (fallback to current profile XP if ledger empty)
  const orderedTx = [...xpTransactions].reverse();
  let runningXp = Math.max(0, userProfile.xp - orderedTx.reduce((s, t) => s + t.amount, 0));
  const xpPoints =
    orderedTx.length > 0
      ? orderedTx.slice(-10).map((t) => {
          runningXp += t.amount;
          return { label: t.source, total: runningXp, delta: t.amount };
        })
      : [{ label: 'Current', total: userProfile.xp, delta: userProfile.xp }];
  const maxXpPoint = Math.max(500, ...xpPoints.map((p) => p.total));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-[#26C7E8] mb-1">Real-Time Database Telemetry</p>
          <h2 className="font-display text-2xl font-semibold text-white">
            Advanced Learning Analytics
          </h2>
          <p className="text-sm text-slate-300 mt-1">
            Every metric below is computed directly from your Firestore tasks, roadmaps, course enrollments, assessments, and XP ledger.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('mentor')}
          className="px-4 py-2.5 rounded-lg bg-[#7654DA] text-white font-semibold text-xs hover:bg-[#8766E5] transition-colors shrink-0 cursor-pointer"
        >
          Discuss Metrics with AI Mentor
        </button>
      </div>

      {/* 4 Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Verified Learning Time</span>
            <Calendar className="w-4 h-4 text-[#26C7E8]" />
          </div>
          <p className="font-mono text-2xl font-semibold text-[#26C7E8] tabular-nums">
            {weeklyLearningHours} hrs
          </p>
          <p className="text-xs text-slate-400 mt-1.5 tabular-nums">
            {completedTasks.length} of {tasks.length} tasks done · {(weeklyPlannedMinutes / 60).toFixed(1)}h planned
          </p>
        </div>

        <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Skill &amp; Goal Completion</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="font-mono text-2xl font-semibold text-white tabular-nums">
            {overallSkillCompletion}%
          </p>
          <p className="text-xs text-slate-400 mt-1.5 tabular-nums">
            {doneModules.length}/{allModules.length} modules · {lokProgression.completedConstellations.length} constellations
          </p>
        </div>

        <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Assessment Performance</span>
            <BarChart3 className="w-4 h-4 text-[#F2BB58]" />
          </div>
          <p className="font-mono text-2xl font-semibold text-[#F2BB58] tabular-nums">
            {avgAssessmentScore !== null ? `${avgAssessmentScore}% Avg` : 'No Quizzes Yet'}
          </p>
          <p className="text-xs text-slate-400 mt-1.5 tabular-nums">
            {assessments.length} completed · {passRate !== null ? `${passRate}% pass rate` : 'Take a module quiz'}
          </p>
        </div>

        <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Consistency &amp; XP</span>
            <Flame className="w-4 h-4 text-[#F2BB58]" />
          </div>
          <p className="font-mono text-2xl font-semibold text-white tabular-nums">
            {userProfile.streak}d · {consistencyPct}%
          </p>
          <p className="text-xs text-slate-400 mt-1.5 tabular-nums">
            {userProfile.xp.toLocaleString()} XP (Level {userProfile.level} · {lokProgression.evolutionStage})
          </p>
        </div>
      </div>

      {/* Weekly Time Chart + Predicted Completion Dates */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[#10172F] border border-[#263D78] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-lg font-semibold text-white">Weekly Learning Time (Minutes)</h3>
              <p className="text-xs text-slate-400">Completed vs planned minutes across the past 7 days</p>
            </div>
            <span className="text-xs font-mono text-[#26C7E8] tabular-nums">
              Target: {dailyHours}h/day
            </span>
          </div>

          <div className="h-44 flex items-end gap-3 pt-4">
            {dailyBars.map((bar, idx) => {
              const plannedPct = Math.max(6, Math.round((bar.plannedMins / maxBarMins) * 100));
              const donePct = bar.completedMins > 0 ? Math.max(8, Math.round((bar.completedMins / maxBarMins) * 100)) : 0;
              return (
                <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                    {bar.completedMins > 0 ? `${bar.completedMins}m` : `${bar.plannedMins}p`}
                  </span>
                  <div className="w-full max-w-[44px] h-32 bg-[#0B1022] border border-[#263D78] rounded-md relative flex items-end overflow-hidden">
                    <div
                      className="w-full bg-[#263D78]/45 absolute bottom-0 left-0"
                      style={{ height: `${plannedPct}%` }}
                    />
                    {donePct > 0 && (
                      <div
                        className="w-full bg-[#26C7E8] relative z-10"
                        style={{ height: `${donePct}%` }}
                      />
                    )}
                  </div>
                  <span className="text-[11px] font-mono text-slate-400">{bar.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Predicted Completion Dates */}
        <div className="lg:col-span-5 bg-[#10172F] border border-[#263D78] rounded-xl p-6 space-y-4">
          <div>
            <h3 className="font-display text-lg font-semibold text-white">Predicted Completion Dates</h3>
            <p className="text-xs text-slate-400">
              Projected from remaining module hours at {dailyHours} hrs/day
            </p>
          </div>

          {roadmapPredictions.length > 0 ? (
            <div className="space-y-3">
              {roadmapPredictions.map((pred) => (
                <div key={pred.id} className="p-3.5 rounded-lg bg-[#0B1022] border border-[#263D78] space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-white truncate">{pred.targetSkill}</span>
                    <span className="font-mono text-[#F2BB58] tabular-nums shrink-0">
                      {pred.remainingHours === 0 ? 'Completed' : pred.predictedDate}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#10172F] overflow-hidden">
                    <div className="h-full bg-[#26C7E8]" style={{ width: `${pred.progressPercent}%` }} />
                  </div>
                  <p className="text-[11px] font-mono text-slate-400 tabular-nums">
                    {pred.progressPercent}% complete · {pred.remainingHours} hrs left ({pred.daysNeeded} study days)
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-6 text-center">
              Generate a roadmap to forecast your target completion date.
            </p>
          )}
        </div>
      </div>

      {/* Strong vs Weak Areas + Course Progress + XP Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-[#10172F] border border-[#263D78] rounded-xl p-6 space-y-5">
          <h3 className="font-display text-lg font-semibold text-white">
            Strong &amp; Weak Skill Areas
          </h3>

          <div className="space-y-2">
            <p className="text-xs font-mono text-emerald-400 flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5" />
              <span>Demonstrated Strengths ({strongAreasSet.size})</span>
            </p>
            <p className="text-xs text-slate-200 leading-relaxed bg-[#0B1022] border border-[#263D78] rounded-lg p-3.5">
              {strongAreasSet.size > 0
                ? Array.from(strongAreasSet).join(' · ')
                : 'Complete diagnostic quizzes or foundational modules to record verified strengths.'}
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-mono text-[#F2BB58] flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Areas Needing Reinforcement ({weakAreasSet.size})</span>
            </p>
            <p className="text-xs text-slate-200 leading-relaxed bg-[#0B1022] border border-[#263D78] rounded-lg p-3.5">
              {weakAreasSet.size > 0
                ? Array.from(weakAreasSet).join(' · ')
                : 'No unresolved weak areas detected in your assessments.'}
            </p>
          </div>

          <div className="pt-2 border-t border-[#263D78] space-y-2">
            <h4 className="text-xs font-mono text-[#26C7E8]">Course Enrollment Breakdown ({enrollments.length} Total)</h4>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="p-3 rounded-lg bg-[#0B1022] border border-[#263D78]">
                <p className="font-mono text-lg font-semibold text-emerald-400 tabular-nums">{completedCourses}</p>
                <p className="text-slate-400">Completed</p>
              </div>
              <div className="p-3 rounded-lg bg-[#0B1022] border border-[#263D78]">
                <p className="font-mono text-lg font-semibold text-[#26C7E8] tabular-nums">{activeCourses}</p>
                <p className="text-slate-400">In Progress</p>
              </div>
              <div className="p-3 rounded-lg bg-[#0B1022] border border-[#263D78]">
                <p className="font-mono text-lg font-semibold text-slate-300 tabular-nums">{interestedCourses}</p>
                <p className="text-slate-400">Saved</p>
              </div>
            </div>
          </div>
        </div>

        {/* XP Progression & Transaction History */}
        <div className="lg:col-span-6 bg-[#10172F] border border-[#263D78] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[#F2BB58]">
              <TrendingUp className="w-4 h-4" />
              <h3 className="font-display text-lg font-semibold text-white">XP Progression Ledger</h3>
            </div>
            <span className="text-xs font-mono text-[#F2BB58] tabular-nums">
              {xpTransactions.length} Transactions
            </span>
          </div>

          <div className="h-28 flex items-end gap-2 bg-[#0B1022] border border-[#263D78] rounded-lg p-3">
            {xpPoints.map((pt, i) => {
              const h = Math.max(12, Math.round((pt.total / maxXpPoint) * 100));
              return (
                <div key={i} className="flex-1 flex flex-col items-center justify-end h-full gap-1">
                  <div
                    className="w-full max-w-[28px] rounded-t bg-gradient-to-t from-[#7654DA] to-[#F2BB58]"
                    style={{ height: `${h}%` }}
                    title={`${pt.label}: +${pt.delta} XP (Total ${pt.total})`}
                  />
                  <span className="text-[10px] font-mono text-slate-400 truncate max-w-full">{pt.label}</span>
                </div>
              );
            })}
          </div>

          {xpTransactions.length > 0 ? (
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {xpTransactions.slice(0, 8).map((tx) => (
                <div
                  key={tx.id}
                  className="p-2.5 rounded-lg bg-[#0B1022] border border-[#263D78]/80 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-[#26C7E8] uppercase mr-2">{tx.source}</span>
                    <span className="text-slate-200 truncate">{tx.description}</span>
                  </div>
                  <span className="font-mono text-[#F2BB58] tabular-nums shrink-0">+{tx.amount} XP</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 text-center py-4">
              New XP earned from modules, assessments, quests, and courses will appear here.
            </p>
          )}
        </div>
      </div>

      {/* Assessment History Table */}
      <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[#26C7E8]">
            <Trophy className="w-4 h-4" />
            <h3 className="font-display text-lg font-semibold text-white">Verified Assessment History</h3>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('roadmaps')}
            className="text-xs font-medium text-[#26C7E8] hover:underline cursor-pointer"
          >
            Take Module Quiz
          </button>
        </div>

        {assessments.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#263D78] font-mono text-slate-400">
                  <th className="py-2.5 pr-4">Topic</th>
                  <th className="py-2.5 pr-4">Type</th>
                  <th className="py-2.5 pr-4">Score</th>
                  <th className="py-2.5 pr-4">Result</th>
                  <th className="py-2.5">Mistakes / Weak Areas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#263D78]/60">
                {assessments.map((a) => (
                  <tr key={a.id} className="text-slate-200">
                    <td className="py-3 pr-4 font-medium text-white">{a.topic}</td>
                    <td className="py-3 pr-4 font-mono text-slate-400">{a.assessmentType.replace('_', ' ')}</td>
                    <td className="py-3 pr-4 font-mono tabular-nums text-[#F2BB58]">
                      {a.score}% ({a.correctCount}/{a.totalQuestions})
                    </td>
                    <td className="py-3 pr-4 font-mono">
                      <span className={a.passed ? 'text-emerald-400' : 'text-rose-300'}>
                        {a.passed ? 'Passed' : 'Needs Review'}
                      </span>
                    </td>
                    <td className="py-3 text-slate-400">
                      {a.weakTopics.length > 0 ? a.weakTopics.join(' · ') : 'None logged'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-6 rounded-lg bg-[#0B1022] border border-[#263D78] text-center text-xs text-slate-300">
            No quizzes or diagnostic checks recorded yet. Complete a module diagnostic in Roadmaps or defeat a Boss in Naksh Lok to populate assessment analytics.
          </div>
        )}
      </div>
    </div>
  );
}
