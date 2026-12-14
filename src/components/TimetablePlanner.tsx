import { useState, type FormEvent } from 'react';
import { Calendar, RefreshCw, CheckCircle2, Circle, Plus, Loader2, Trash2 } from 'lucide-react';
import type { DiscoveryProfile, LearningRoadmap, ScheduleTask } from '../types/naksh';

interface TimetablePlannerProps {
  profile: DiscoveryProfile | null;
  roadmaps: LearningRoadmap[];
  tasks: ScheduleTask[];
  onSaveTasksBatch: (tasks: Array<Omit<ScheduleTask, 'id' | 'uid' | 'createdAt' | 'updatedAt'>>) => Promise<void>;
  onUpdateTaskStatus: (
    taskId: string,
    status: ScheduleTask['status'],
    rescheduleFields?: { date: string; startTime: string; endTime: string },
    xpAward?: number,
  ) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
}

function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function TimetablePlanner({
  profile,
  roadmaps,
  tasks,
  onSaveTasksBatch,
  onUpdateTaskStatus,
  onDeleteTask,
}: TimetablePlannerProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [dailyHours, setDailyHours] = useState(profile?.dailyHours ?? 2);
  const [commitments, setCommitments] = useState(
    profile?.commitments || 'Weekdays 9:00 AM - 4:00 PM college/job commitments',
  );
  const [selectedDate, setSelectedDate] = useState(today);
  const [generating, setGenerating] = useState(false);
  const [rescheduling, setRescheduling] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customType, setCustomType] = useState<ScheduleTask['taskType']>('study');
  const [customTime, setCustomTime] = useState('18:30');
  const [error, setError] = useState<string | null>(null);

  const weekDates = Array.from({ length: 7 }, (_, i) => addDaysIso(today, i));

  const handleGenerateSchedule = async () => {
    setGenerating(true);
    setError(null);
    try {
      const compactRoadmaps = roadmaps.slice(0, 3).map((r) => ({
        id: r.id ?? '',
        title: r.title,
        modules: r.phases
          .flatMap((p) => p.modules)
          .filter((m) => m.status !== 'completed' && m.status !== 'skipped')
          .slice(0, 8)
          .map((m) => ({
            id: m.id,
            title: m.title,
            status: m.status,
            estimatedHours: m.estimatedHours,
          })),
      }));

      const res = await fetch('/api/ai/generate-timetable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dailyHours,
          commitments,
          targetDeadline: profile?.targetDeadline || '12 weeks',
          startDate: today,
          roadmaps: compactRoadmaps,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate timetable');
      await onSaveTasksBatch(data.tasks ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate timetable.');
    } finally {
      setGenerating(false);
    }
  };

  const handleAutoReschedule = async () => {
    const overdueOrPending = tasks.filter(
      (t) => t.status !== 'completed' && t.date < today,
    );
    const toShift =
      overdueOrPending.length > 0
        ? overdueOrPending
        : tasks.filter((t) => t.status === 'pending' && t.date === today);

    if (toShift.length === 0) return;

    setRescheduling(true);
    try {
      let dayOffset = 1;
      for (const task of toShift.slice(0, 6)) {
        const nextDate = addDaysIso(today, dayOffset);
        await onUpdateTaskStatus(task.id!, 'rescheduled', {
          date: nextDate,
          startTime: task.startTime,
          endTime: task.endTime,
        });
        dayOffset = dayOffset >= 5 ? 1 : dayOffset + 1;
      }
    } finally {
      setRescheduling(false);
    }
  };

  const handleAddCustomTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim()) return;
    const [hStr, mStr] = customTime.split(':');
    const endHour = String((Number(hStr) + 1) % 24).padStart(2, '0');
    await onSaveTasksBatch([
      {
        title: customTitle.trim(),
        taskType: customType,
        date: selectedDate,
        startTime: customTime,
        endTime: `${endHour}:${mStr || '00'}`,
        durationMinutes: 60,
        roadmapId: roadmaps[0]?.id ?? '',
        moduleId: '',
        status: 'pending',
      },
    ]);
    setCustomTitle('');
  };

  const dayTasks = tasks.filter((t) => t.date === selectedDate);
  const completedCount = tasks.filter((t) => t.status === 'completed').length;
  const totalMinutesWeek = tasks
    .filter((t) => t.date >= today && t.date <= addDaysIso(today, 6))
    .reduce((sum, t) => sum + t.durationMinutes, 0);

  return (
    <div className="space-y-6">
      {/* Configuration & AI Scheduler */}
      <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-[#26C7E8] mb-1">Adaptive Schedule &amp; Calendar</p>
            <h2 className="font-display text-2xl font-semibold text-white">
              Personalized Study Timetable
            </h2>
            <p className="text-sm text-slate-300 mt-1">
              Balances study blocks, revision sessions, project milestones, and breaks around your college or work commitments.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              disabled={rescheduling || tasks.length === 0}
              onClick={handleAutoReschedule}
              className="px-4 py-2.5 rounded-lg border border-[#263D78] text-xs font-medium text-white hover:border-[#F2BB58] flex items-center gap-1.5 transition-colors disabled:opacity-40 cursor-pointer"
            >
              {rescheduling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5 text-[#F2BB58]" />}
              <span>Auto-Reschedule Missed</span>
            </button>
            <button
              type="button"
              disabled={generating}
              onClick={handleGenerateSchedule}
              className="px-5 py-2.5 rounded-lg bg-[#26C7E8] text-[#0B1022] font-semibold text-xs flex items-center gap-1.5 hover:bg-[#49D3F0] transition-colors disabled:opacity-50 cursor-pointer"
            >
              {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Calendar className="w-4 h-4" />}
              <span>{generating ? 'Scheduling...' : 'Generate 7-Day AI Plan'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-2 border-t border-[#263D78]/60">
          <div className="md:col-span-3">
            <label className="block text-[11px] font-mono text-slate-400 mb-1">Daily Available Hours</label>
            <input
              type="number"
              min={0.5}
              max={14}
              step={0.5}
              value={dailyHours}
              onChange={(e) => setDailyHours(Number(e.target.value) || 2)}
              className="w-full bg-[#0B1022] border border-[#263D78] rounded-lg px-3 py-2 text-xs font-mono text-white tabular-nums focus:outline-none focus:border-[#26C7E8]"
            />
          </div>
          <div className="md:col-span-6">
            <label className="block text-[11px] font-mono text-slate-400 mb-1">
              Classes / Job / Fixed Commitments
            </label>
            <input
              type="text"
              value={commitments}
              onChange={(e) => setCommitments(e.target.value)}
              className="w-full bg-[#0B1022] border border-[#263D78] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#26C7E8]"
            />
          </div>
          <div className="md:col-span-3 flex items-end justify-between md:justify-end gap-6 text-xs">
            <div>
              <p className="text-slate-400">Weekly Planned</p>
              <p className="font-mono text-base font-semibold text-[#26C7E8] tabular-nums">
                {(totalMinutesWeek / 60).toFixed(1)} hrs
              </p>
            </div>
            <div>
              <p className="text-slate-400">Completed</p>
              <p className="font-mono text-base font-semibold text-[#F2BB58] tabular-nums">
                {completedCount}/{tasks.length}
              </p>
            </div>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
            {error}
          </div>
        )}
      </div>

      {/* 7-Day Calendar Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        {weekDates.map((d) => {
          const dayCount = tasks.filter((t) => t.date === d).length;
          const dateObj = new Date(`${d}T00:00:00Z`);
          const label = dateObj.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
          const dayNum = dateObj.getUTCDate();

          return (
            <button
              key={d}
              type="button"
              onClick={() => setSelectedDate(d)}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                selectedDate === d
                  ? 'bg-[#263D78] border-[#26C7E8] text-white'
                  : 'bg-[#10172F] border-[#263D78] text-slate-300 hover:border-[#7654DA]'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-mono">
                <span>{label}</span>
                <span className="tabular-nums">{dayNum}</span>
              </div>
              <p className="text-xs mt-2 text-slate-300 tabular-nums">
                {dayCount} {dayCount === 1 ? 'session' : 'sessions'}
              </p>
            </button>
          );
        })}
      </div>

      {/* Selected Day Schedule + Add Task */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-[#10172F] border border-[#263D78] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#263D78] pb-3">
            <h3 className="font-display text-lg font-semibold text-white">
              Agenda for {selectedDate}
            </h3>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              {dayTasks.length} scheduled items
            </span>
          </div>

          {dayTasks.length > 0 ? (
            <div className="space-y-3">
              {dayTasks.map((task) => {
                const isDone = task.status === 'completed';
                return (
                  <div
                    key={task.id}
                    className={`p-4 rounded-lg border flex items-center justify-between gap-4 ${
                      isDone
                        ? 'bg-[#0B1022]/50 border-emerald-500/40'
                        : 'bg-[#0B1022] border-[#263D78]'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateTaskStatus(
                            task.id!,
                            isDone ? 'pending' : 'completed',
                            undefined,
                            isDone ? 0 : 40,
                          )
                        }
                        aria-label="Toggle task completion"
                        className="mt-0.5 text-[#26C7E8] hover:text-white cursor-pointer shrink-0"
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                        ) : (
                          <Circle className="w-5 h-5" />
                        )}
                      </button>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
                          <span className="text-[#F2BB58] tabular-nums">
                            {task.startTime} – {task.endTime}
                          </span>
                          <span>·</span>
                          <span>{task.taskType}</span>
                          <span>·</span>
                          <span className="tabular-nums">{task.durationMinutes}m</span>
                          {task.status === 'rescheduled' && (
                            <>
                              <span>·</span>
                              <span className="text-[#26C7E8]">rescheduled</span>
                            </>
                          )}
                        </div>
                        <p className={`text-sm font-medium mt-0.5 ${isDone ? 'line-through text-slate-400' : 'text-white'}`}>
                          {task.title}
                        </p>
                      </div>
                    </div>

                    {task.id && (
                      <button
                        type="button"
                        onClick={() => onDeleteTask(task.id!)}
                        aria-label="Delete task"
                        className="p-2 text-slate-400 hover:text-rose-300 transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-10 text-center text-sm text-slate-400">
              No sessions scheduled for {selectedDate}. Generate an AI 7-day plan above or add a custom milestone.
            </div>
          )}
        </div>

        {/* Add Custom Task / Deadline */}
        <div className="lg:col-span-4 bg-[#10172F] border border-[#263D78] rounded-xl p-6">
          <h3 className="font-display text-lg font-semibold text-white mb-4">
            Add Session or Deadline
          </h3>
          <form onSubmit={handleAddCustomTask} className="space-y-4">
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">Title</label>
              <input
                type="text"
                required
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="e.g. Revise React Hooks / Submit Mini-Project"
                className="w-full bg-[#0B1022] border border-[#263D78] rounded-lg px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#26C7E8]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">Type</label>
                <select
                  value={customType}
                  onChange={(e) => setCustomType(e.target.value as ScheduleTask['taskType'])}
                  className="w-full bg-[#0B1022] border border-[#263D78] rounded-lg px-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#26C7E8]"
                >
                  <option value="study">Study</option>
                  <option value="revision">Revision</option>
                  <option value="project">Project Milestone</option>
                  <option value="assessment">Assessment</option>
                  <option value="deadline">Deadline</option>
                  <option value="break">Rest Break</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">Start Time</label>
                <input
                  type="time"
                  value={customTime}
                  onChange={(e) => setCustomTime(e.target.value)}
                  className="w-full bg-[#0B1022] border border-[#263D78] rounded-lg px-3 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#26C7E8]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-lg bg-[#7654DA] text-white font-semibold text-xs flex items-center justify-center gap-1.5 hover:bg-[#8967E8] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add to {selectedDate}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
