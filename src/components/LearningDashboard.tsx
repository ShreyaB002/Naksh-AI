import { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Circle,
  Code2,
  Compass,
  Crown,
  Flame,
  GitBranch,
  Lock,
  Palette,
  Rocket,
  Shield,
  Sparkles,
  Star,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import type {
  CourseEnrollment,
  DiscoveryProfile,
  LearningRoadmap,
  LokProgression,
  ScheduleTask,
  UserProfile,
  WorkspaceSection,
} from '../types/naksh';
import { NakshLogo } from './NakshLogo';
import { LEGENDARY_HERO_ROSTER } from './nakshlok/CharacterAssets3D';
import { DashboardSceneCanvas, type HeroKey } from './nakshlok/DashboardSceneCanvas';
import { NAKSH_DOMAIN_WORLDS } from './nakshlok/DomainWorlds3D';

interface LearningDashboardProps {
  userProfile: UserProfile;
  discoveryProfile: DiscoveryProfile | null;
  roadmaps: LearningRoadmap[];
  enrollments: CourseEnrollment[];
  tasks: ScheduleTask[];
  lokProgression?: LokProgression;
  onNavigate: (section: WorkspaceSection) => void;
  onSwitchToAdventure: () => void;
  onOpenBalHanuman?: () => void;
  onOpenMadhav?: () => void;
  onOpenBossArena?: () => void;
  onOpenPowers?: () => void;
  onOpenGuild?: () => void;
  onQuickQuizXp?: (xp: number, topic: string) => Promise<void>;
  onToggleTask: (task: ScheduleTask) => Promise<void>;
}

interface MiniBossQuestion {
  prompt: string;
  options: string[];
  correctIdx: number;
  topic: string;
}

const MINI_BOSS_QUESTIONS: MiniBossQuestion[] = [
  {
    prompt: 'Which JavaScript Array method creates a new array by transforming every element?',
    options: ['filter()', 'map()', 'reduce()', 'find()'],
    correctIdx: 1,
    topic: 'JavaScript Arrays & Functional Transforms',
  },
  {
    prompt: 'Which HTTP status code indicates a resource was successfully created on the server?',
    options: ['200 OK', '201 Created', '204 No Content', '400 Bad Request'],
    correctIdx: 1,
    topic: 'REST API Semantics',
  },
  {
    prompt: 'In React, which hook lets you synchronize a component with an external system or API?',
    options: ['useMemo', 'useRef', 'useEffect', 'useId'],
    correctIdx: 2,
    topic: 'React Hooks Lifecycle',
  },
];

const GUILDS_CATALOG = [
  { id: 'ai', name: 'AI Guild', color: '#7654DA', icon: Sparkles, members: 'Neural & LLM' },
  { id: 'code', name: 'Code Guild', color: '#26C7E8', icon: Code2, members: 'Full-Stack' },
  { id: 'sec', name: 'Security Guild', color: '#10B981', icon: Shield, members: 'Zero-Trust' },
  { id: 'design', name: 'Design Guild', color: '#EC4899', icon: Palette, members: 'UI & 3D Craft' },
];

export function LearningDashboard({
  userProfile,
  discoveryProfile,
  roadmaps,
  enrollments,
  tasks,
  lokProgression,
  onNavigate,
  onSwitchToAdventure,
  onOpenBalHanuman,
  onOpenMadhav,
  onOpenBossArena,
  onOpenPowers,
  onOpenGuild,
  onQuickQuizXp,
  onToggleTask,
}: LearningDashboardProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const heroBannerRef = useRef<HTMLDivElement | null>(null);
  const universeMapRef = useRef<HTMLDivElement | null>(null);
  const avatarCardRef = useRef<HTMLDivElement | null>(null);
  const bossBattleRef = useRef<HTMLDivElement | null>(null);
  const trophyCardRef = useRef<HTMLDivElement | null>(null);

  const [selectedHero, setSelectedHero] = useState<HeroKey>('arjun');
  const [bossHp, setBossHp] = useState(650);
  const [quizIdx, setQuizIdx] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [quizBusy, setQuizBusy] = useState(false);

  const today = new Date().toISOString().slice(0, 10);
  const todaysTasks = tasks.filter((t) => t.date === today);
  const completedTasksCount = tasks.filter((t) => t.status === 'completed').length;
  const totalTasksCount = tasks.length;

  const completedCoursesCount = enrollments.filter((e) => e.status === 'completed').length;
  const unlockedSkillsCount = useMemo(
    () =>
      roadmaps.reduce(
        (sum, rm) =>
          sum +
          rm.phases.reduce(
            (pSum, p) => pSum + p.modules.filter((m) => m.status === 'completed').length,
            0,
          ),
        0,
      ) + (discoveryProfile?.existingSkills.length ?? 0),
    [discoveryProfile?.existingSkills.length, roadmaps],
  );

  const avgRoadmapProgress =
    roadmaps.length > 0
      ? Math.round(roadmaps.reduce((sum, r) => sum + r.progressPercent, 0) / roadmaps.length)
      : 0;

  const primaryRoadmap = roadmaps[0] ?? null;
  const flatModules = useMemo(() => {
    if (!primaryRoadmap) return [];
    return primaryRoadmap.phases.flatMap((phase) =>
      phase.modules.map((mod) => ({ phaseName: phase.name, mod })),
    );
  }, [primaryRoadmap]);

  const nextModule = roadmaps
    .flatMap((rm) => rm.phases.flatMap((p) => p.modules.map((m) => ({ roadmap: rm.targetSkill, module: m }))))
    .find((item) => item.module.status === 'available' || item.module.status === 'in_progress');

  const xpIntoLevel = userProfile.xp % 1000;
  const xpProgressPct = Math.round((xpIntoLevel / 1000) * 100);

  // 7-day growth bars from scheduled/completed study tasks
  const chartPoints = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const iso = d.toISOString().slice(0, 10);
    const doneForDay = tasks.filter((t) => t.date === iso && t.status === 'completed').length;
    const plannedForDay = tasks.filter((t) => t.date === iso).length;
    return {
      label: d.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 2),
      value: doneForDay * 45 + (plannedForDay > 0 ? 18 : 8) + i * 6,
    };
  });
  const maxChartVal = Math.max(120, ...chartPoints.map((p) => p.value));
  const growthPct = totalTasksCount > 0 ? Math.min(99, Math.max(18, Math.round((completedTasksCount / totalTasksCount) * 100))) : 35;

  const currentQuestion = MINI_BOSS_QUESTIONS[quizIdx % MINI_BOSS_QUESTIONS.length];

  const handleMiniBossAnswer = async (optIdx: number) => {
    if (selectedAnswer !== null || quizBusy) return;
    setSelectedAnswer(optIdx);
    const isCorrect = optIdx === currentQuestion.correctIdx;
    if (isCorrect) {
      setBossHp((hp) => Math.max(50, hp - 150));
      if (onQuickQuizXp) {
        setQuizBusy(true);
        try {
          await onQuickQuizXp(50, currentQuestion.topic);
        } finally {
          setQuizBusy(false);
        }
      }
    }
    setTimeout(() => {
      setSelectedAnswer(null);
      setQuizIdx((idx) => (idx + 1) % MINI_BOSS_QUESTIONS.length);
    }, 1350);
  };

  // Circular SVG ring math for Overall Progress donut
  const ringRadius = 32;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringStrokeOffset =
    ringCircumference - (avgRoadmapProgress / 100) * ringCircumference;

  // Star Skill Tree SVG coordinates (radiating from central star core)
  const treeNodes = useMemo(() => {
    const baseModules =
      flatModules.length > 0
        ? flatModules.slice(0, 6).map((item) => ({
            label: item.mod.title,
            done: item.mod.status === 'completed',
            active: item.mod.status === 'available' || item.mod.status === 'in_progress',
          }))
        : [
            { label: 'Core JS', done: true, active: false },
            { label: 'React', done: false, active: true },
            { label: 'APIs', done: false, active: false },
            { label: 'Data', done: false, active: false },
            { label: 'AI', done: false, active: false },
            { label: 'Cloud', done: false, active: false },
          ];

    return baseModules.map((item, idx) => {
      const angle = -Math.PI / 2 + (idx / baseModules.length) * Math.PI * 2;
      const r = 56;
      return {
        ...item,
        cx: 85 + Math.cos(angle) * r,
        cy: 80 + Math.sin(angle) * r,
      };
    });
  }, [flatModules]);

  return (
    <div ref={rootRef} className="space-y-5 relative">
      {/* Shared single-Canvas Drei <View> scissor renderer across all 5 Dashboard 3D panels */}
      <DashboardSceneCanvas
        eventSourceRef={rootRef}
        heroBannerRef={heroBannerRef}
        universeMapRef={universeMapRef}
        avatarCardRef={avatarCardRef}
        bossBattleRef={bossBattleRef}
        trophyCardRef={trophyCardRef}
        selectedHero={selectedHero}
        evolutionStage={lokProgression?.evolutionStage ?? 'ANVESHAK'}
        bossDamaged={selectedAnswer === currentQuestion.correctIdx}
        onSelectDomain={() => onSwitchToAdventure()}
      />

      {/* TOP SPLIT HERO BANNER (Screenshot 764 Top Row) */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Naksh AI Hero + Arjun & Nova 3D View */}
        <div className="xl:col-span-6 rounded-2xl border border-[#263D78] bg-[radial-gradient(circle_at_top_right,_rgba(118,84,218,0.28),_#10172F_72%)] p-5 grid grid-cols-1 sm:grid-cols-[1.15fr_0.85fr] gap-4 items-center overflow-hidden">
          <div className="space-y-3 relative z-20">
            <NakshLogo size="md" showTagline />
            <p className="text-sm text-slate-200 leading-relaxed pt-1">
              {nextModule
                ? `Next quest: ${nextModule.module.title} in ${nextModule.roadmap}.`
                : 'Your AI-powered cosmic journey to limitless possibilities.'}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={onSwitchToAdventure}
                className="px-4 py-2 rounded-lg bg-[#7654DA] hover:bg-[#8766E5] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Rocket className="w-3.5 h-3.5 text-[#F2BB58]" />
                <span>Enter Naksh Lok 3D</span>
              </button>
              {onOpenBalHanuman && (
                <button
                  type="button"
                  onClick={onOpenBalHanuman}
                  className="px-3 py-2 rounded-lg border border-[#F2BB58]/50 bg-[#F2BB58]/10 text-[#F2BB58] text-xs font-semibold hover:bg-[#F2BB58]/20 cursor-pointer"
                >
                  Bal Hanuman
                </button>
              )}
              {onOpenMadhav && (
                <button
                  type="button"
                  onClick={onOpenMadhav}
                  className="px-3 py-2 rounded-lg border border-[#26C7E8]/50 bg-[#26C7E8]/10 text-[#26C7E8] text-xs font-semibold hover:bg-[#26C7E8]/20 cursor-pointer"
                >
                  Madhav Guide
                </button>
              )}
            </div>
          </div>

          {/* Live 3D View Track: Arjun & Nova */}
          <div className="relative h-52 w-full rounded-xl bg-[#0B1022]/70 border border-[#263D78]/70 overflow-hidden">
            <div ref={heroBannerRef} className="w-full h-full" />
            <span className="absolute bottom-2 right-2.5 z-20 text-[10px] font-mono text-[#26C7E8] pointer-events-none">
              {LEGENDARY_HERO_ROSTER.find((h) => h.id === selectedHero)?.name ?? 'Arjun'} &amp; Nova
            </span>
          </div>
        </div>

        {/* Right: The Learning Universe Interactive Floating Worlds Hub */}
        <div className="xl:col-span-6 rounded-2xl border border-[#263D78] bg-[radial-gradient(circle_at_center,_rgba(38,199,232,0.18),_#0E152B_76%)] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-3 relative z-20">
            <div>
              <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#F2BB58]" />
                <span>The Learning Universe</span>
              </h2>
              <p className="text-xs text-slate-400">
                Explore skill kingdoms connected by golden pathways
              </p>
            </div>
            <button
              type="button"
              onClick={onSwitchToAdventure}
              className="text-xs font-semibold text-[#26C7E8] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <span>Full 3D Map</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Live 3D View Track: Floating Domain Islands */}
          <div className="relative h-36 w-full rounded-xl bg-[#080D1E]/75 border border-[#263D78]/70 overflow-hidden">
            <div ref={universeMapRef} className="w-full h-full" />
          </div>

          <div className="flex flex-wrap gap-1.5 relative z-20">
            {NAKSH_DOMAIN_WORLDS.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={onSwitchToAdventure}
                className="px-2.5 py-1 rounded-lg bg-[#0B1022] border border-[#263D78] hover:border-[#26C7E8] text-[11px] font-medium text-slate-200 cursor-pointer transition-colors"
              >
                <span className="inline-block w-1.5 h-1.5 rounded-full mr-1.5" style={{ backgroundColor: w.primaryColor }} />
                {w.title}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* MIDDLE 3-COLUMN RPG ROW (Screenshot 764 Middle Row) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Card 1: Your Dashboard (Hero Portrait, XP, Stat Tiles, Active Quests) */}
        <div className="lg:col-span-4 rounded-2xl border border-[#263D78] bg-[#10172F] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2 relative z-20">
            <h2 className="font-display text-base font-bold text-white">Your Dashboard</h2>
            <span className="text-xs font-mono text-[#F2BB58] truncate">
              Hello, {userProfile.displayName}
            </span>
          </div>

          <div className="grid grid-cols-[120px_1fr] gap-3 items-center">
            {/* Live 3D View Track: Hero Portrait */}
            <div className="h-36 w-full rounded-xl bg-[#0B1022] border border-[#263D78] overflow-hidden">
              <div ref={avatarCardRef} className="w-full h-full" />
            </div>

            <div className="space-y-2.5 min-w-0 relative z-20">
              <div>
                <p className="text-xs font-mono text-[#26C7E8]">
                  Level {userProfile.level} · {lokProgression?.evolutionStage ?? 'ANVESHAK'}
                </p>
                <p className="font-mono text-sm font-bold text-[#F2BB58] tabular-nums">
                  {userProfile.xp.toLocaleString()} XP
                </p>
                <div className="mt-1.5 h-2 w-full rounded-full bg-[#0B1022] overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-[#7654DA] to-[#26C7E8]" style={{ width: `${xpProgressPct}%` }} />
                </div>
              </div>

              {/* 5-Hero Selector Pills */}
              <div className="flex flex-wrap gap-1">
                {LEGENDARY_HERO_ROSTER.map((hero) => (
                  <button
                    key={hero.id}
                    type="button"
                    onClick={() => setSelectedHero(hero.id)}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-medium border cursor-pointer transition-colors ${
                      selectedHero === hero.id
                        ? 'border-[#F2BB58] bg-[#F2BB58]/20 text-[#F2BB58]'
                        : 'border-[#263D78] bg-[#0B1022] text-slate-400 hover:text-white'
                    }`}
                  >
                    {hero.name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 3 Compact Stat Tiles */}
          <div className="grid grid-cols-3 gap-2 text-center relative z-20">
            <div className="rounded-xl bg-[#0B1022] border border-[#263D78] p-2.5">
              <p className="font-mono text-lg font-bold text-[#26C7E8] tabular-nums">{unlockedSkillsCount}</p>
              <p className="text-[10px] text-slate-400">Skills Unlocked</p>
            </div>
            <div className="rounded-xl bg-[#0B1022] border border-[#263D78] p-2.5">
              <p className="font-mono text-lg font-bold text-[#F2BB58] tabular-nums inline-flex items-center gap-1">
                <Flame className="w-3.5 h-3.5" />
                {userProfile.streak}d
              </p>
              <p className="text-[10px] text-slate-400">Day Streak</p>
            </div>
            <div className="rounded-xl bg-[#0B1022] border border-[#263D78] p-2.5">
              <p className="font-mono text-lg font-bold text-white tabular-nums">{completedCoursesCount}</p>
              <p className="text-[10px] text-slate-400">Courses Done</p>
            </div>
          </div>

          {/* Active Quests / Today's Tasks */}
          <div className="space-y-2 relative z-20">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white">Active Quests</span>
              <button
                type="button"
                onClick={() => onNavigate('timetable')}
                className="text-[#26C7E8] hover:underline cursor-pointer flex items-center gap-1"
              >
                <Calendar className="w-3 h-3" />
                <span>Timetable</span>
              </button>
            </div>
            {todaysTasks.length > 0 ? (
              <div className="space-y-1.5">
                {todaysTasks.slice(0, 2).map((task) => {
                  const done = task.status === 'completed';
                  return (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => onToggleTask(task)}
                      className="w-full text-left px-3 py-2 rounded-lg bg-[#0B1022] border border-[#263D78] hover:border-[#26C7E8] flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 text-[#26C7E8] shrink-0" />
                      )}
                      <span className={`text-xs truncate flex-1 ${done ? 'line-through text-slate-400' : 'text-white'}`}>
                        {task.title}
                      </span>
                      <span className="text-[10px] font-mono text-[#F2BB58] shrink-0">
                        {done ? 'Done' : 'Go!'}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="px-3 py-2.5 rounded-lg bg-[#0B1022] border border-[#263D78] flex items-center justify-between gap-2">
                <span className="text-xs text-slate-300 truncate">Generate today&apos;s adaptive study quests</span>
                <button
                  type="button"
                  onClick={() => onNavigate('timetable')}
                  className="px-2.5 py-1 rounded bg-[#26C7E8] text-[#0B1022] text-[11px] font-bold shrink-0 cursor-pointer"
                >
                  Plan
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Card 2: Epic Learning Battle (Bug Destroyer 3D Boss + Live Challenge) */}
        <div className="lg:col-span-4 rounded-2xl border border-[#7654DA]/70 bg-[#10172F] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2 relative z-20">
            <div>
              <h2 className="font-display text-base font-bold text-white flex items-center gap-1.5">
                <Swords className="w-4 h-4 text-[#F2BB58]" />
                <span>Epic Learning Battle</span>
              </h2>
              <p className="text-[11px] text-slate-400">Defeat the Bug Destroyer</p>
            </div>
            <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 font-mono text-xs font-semibold text-rose-300 tabular-nums">
              {bossHp} / 1000 HP
            </span>
          </div>

          <div className="h-2 w-full rounded-full bg-[#0B1022] overflow-hidden relative z-20">
            <div
              className="h-full bg-gradient-to-r from-rose-500 to-[#F2BB58] transition-all duration-300"
              style={{ width: `${Math.round((bossHp / 1000) * 100)}%` }}
            />
          </div>

          {/* Live 3D View Track: Bug Boss vs Hero */}
          <div className="relative h-36 w-full rounded-xl bg-[radial-gradient(circle_at_center,_rgba(118,84,218,0.28),_#090E20_80%)] border border-[#263D78] overflow-hidden">
            <div ref={bossBattleRef} className="w-full h-full" />
          </div>

          {/* Inline Challenge Card */}
          <div className="rounded-xl bg-[#0B1022] border border-[#263D78] p-3.5 space-y-2.5 relative z-20">
            <p className="text-xs font-medium text-white leading-snug">{currentQuestion.prompt}</p>
            <div className="grid grid-cols-2 gap-2">
              {currentQuestion.options.map((opt, idx) => {
                const chosen = selectedAnswer === idx;
                const isCorrect = idx === currentQuestion.correctIdx;
                let cls = 'border-[#263D78] bg-[#10172F] text-slate-200 hover:border-[#26C7E8]';
                if (selectedAnswer !== null) {
                  if (isCorrect) cls = 'border-emerald-400 bg-emerald-500/20 text-emerald-200';
                  else if (chosen) cls = 'border-rose-400 bg-rose-500/20 text-rose-200';
                }
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={selectedAnswer !== null || quizBusy}
                    onClick={() => void handleMiniBossAnswer(idx)}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono text-left cursor-pointer transition-colors ${cls}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {onOpenBossArena && (
              <button
                type="button"
                onClick={onOpenBossArena}
                className="w-full py-1.5 rounded-lg bg-[#7654DA]/25 border border-[#7654DA] hover:bg-[#7654DA]/40 text-xs font-semibold text-white cursor-pointer transition-colors"
              >
                Enter Full Guardian Boss Arena →
              </button>
            )}
          </div>
        </div>

        {/* Card 3: Your Personalised Roadmap (Stepper + Study Plan + Overall Progress Donut) */}
        <div className="lg:col-span-4 rounded-2xl border border-[#263D78] bg-[#10172F] p-5 flex flex-col justify-between gap-4 relative z-20">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-white flex items-center gap-1.5">
                <GitBranch className="w-4 h-4 text-[#26C7E8]" />
                <span>Your Personalised Roadmap</span>
              </h2>
              <p className="text-[11px] text-slate-400 truncate max-w-[210px]">
                {primaryRoadmap ? primaryRoadmap.targetSkill : 'No roadmap generated yet'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('roadmaps')}
              className="text-xs font-semibold text-[#26C7E8] hover:underline cursor-pointer shrink-0"
            >
              Manage
            </button>
          </div>

          {/* Stepper Timeline */}
          <div className="space-y-2.5 flex-1">
            {flatModules.length > 0 ? (
              flatModules.slice(0, 4).map(({ mod }) => {
                const done = mod.status === 'completed';
                const active = mod.status === 'available' || mod.status === 'in_progress';
                return (
                  <div
                    key={mod.id}
                    className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-[#172145] border-[#26C7E8]'
                        : 'bg-[#0B1022] border-[#263D78]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : active ? (
                        <Star className="w-4 h-4 text-[#26C7E8] shrink-0" />
                      ) : (
                        <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">{mod.title}</p>
                        <p className="text-[10px] font-mono text-slate-400">
                          {done ? `Completed · +${mod.xpReward} XP` : active ? `${mod.estimatedHours}h · Ready` : 'Locked until prerequisite'}
                        </p>
                      </div>
                    </div>
                    {active && (
                      <button
                        type="button"
                        onClick={() => onNavigate('roadmaps')}
                        className="px-2.5 py-1 rounded-lg bg-[#26C7E8] text-[#0B1022] text-[11px] font-bold shrink-0 cursor-pointer"
                      >
                        Continue
                      </button>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="p-4 rounded-xl bg-[#0B1022] border border-[#263D78] text-center space-y-2.5">
                <p className="text-xs text-slate-300">
                  Launch AI Discovery or generate a dependency-validated roadmap to unlock your 3D solar system.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('discovery')}
                  className="px-3.5 py-1.5 rounded-lg bg-[#26C7E8] text-[#0B1022] text-xs font-bold cursor-pointer"
                >
                  Start AI Discovery
                </button>
              </div>
            )}
          </div>

          {/* Study Plan + Circular Overall Progress Ring */}
          <div className="grid grid-cols-[1fr_auto] gap-3 items-center rounded-xl bg-[#0B1022] border border-[#263D78] p-3">
            <div className="space-y-1 text-xs">
              <p className="font-semibold text-white">Study Plan</p>
              <p className="text-slate-300 font-mono tabular-nums">
                {discoveryProfile?.dailyHours ?? 2} hrs / day
              </p>
              <p className="text-[11px] text-slate-400 truncate">
                Target: {discoveryProfile?.targetDeadline || '12 weeks'}
              </p>
            </div>
            <div className="relative w-20 h-20 flex items-center justify-center shrink-0">
              <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
                <circle cx="40" cy="40" r={ringRadius} stroke="#172145" strokeWidth="7" fill="none" />
                <circle
                  cx="40"
                  cy="40"
                  r={ringRadius}
                  stroke="#26C7E8"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringStrokeOffset}
                  fill="none"
                />
              </svg>
              <span className="absolute font-mono text-sm font-bold text-white tabular-nums">
                {avgRoadmapProgress}%
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* BOTTOM 3-COLUMN RPG ROW (Screenshot 764 Bottom Row) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Card 4: Rewards & Achievements (3D Golden Trophy + Badges + Powers Drawer) */}
        <div className="lg:col-span-4 rounded-2xl border border-[#263D78] bg-[#10172F] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2 relative z-20">
            <h2 className="font-display text-base font-bold text-white flex items-center gap-1.5">
              <Award className="w-4 h-4 text-[#F2BB58]" />
              <span>Rewards &amp; Achievements</span>
            </h2>
            {onOpenPowers && (
              <button
                type="button"
                onClick={onOpenPowers}
                className="text-xs font-semibold text-[#F2BB58] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Crown className="w-3.5 h-3.5" />
                <span>Powers</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-[120px_1fr] gap-3 items-center">
            {/* Live 3D View Track: Golden Trophy */}
            <div className="h-32 w-full rounded-xl bg-[radial-gradient(circle_at_center,_rgba(242,187,88,0.22),_#0B1022_78%)] border border-[#F2BB58]/40 overflow-hidden">
              <div ref={trophyCardRef} className="w-full h-full" />
            </div>

            <div className="space-y-2 relative z-20">
              <p className="font-mono text-lg font-bold text-[#F2BB58] tabular-nums">
                {userProfile.achievements.length} Badges
              </p>
              <p className="text-xs text-slate-300">
                Companion: <span className="text-[#26C7E8] font-semibold">{lokProgression?.activeCompanion ?? 'Hamsa'}</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {userProfile.achievements.slice(0, 3).map((ach) => (
                  <span
                    key={ach}
                    className="px-2 py-0.5 rounded bg-[#0B1022] border border-[#F2BB58]/40 text-[10px] text-[#F2BB58] truncate max-w-[140px]"
                  >
                    {ach}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Card 5: Guilds & Community (Synced with MultiplayerHub) */}
        <div className="lg:col-span-4 rounded-2xl border border-[#263D78] bg-[#10172F] p-5 flex flex-col justify-between gap-3 relative z-20">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-white flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#26C7E8]" />
                <span>Guilds &amp; Community</span>
              </h2>
              <p className="text-[11px] text-slate-400">
                Weekly team quests &amp; college leaderboard
              </p>
            </div>
            {onOpenGuild && (
              <button
                type="button"
                onClick={onOpenGuild}
                className="px-3 py-1 rounded-lg bg-[#263D78] hover:bg-[#33519B] text-xs font-semibold text-white cursor-pointer"
              >
                Open Guild
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5">
            {GUILDS_CATALOG.map((g) => {
              const Icon = g.icon;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => (onOpenGuild ? onOpenGuild() : onSwitchToAdventure())}
                  className="p-3 rounded-xl bg-[#0B1022] border border-[#263D78] hover:border-[#26C7E8] text-left flex flex-col justify-between gap-1.5 cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <Icon className="w-4 h-4" style={{ color: g.color }} />
                    <span className="text-[10px] font-mono text-[#26C7E8]">Join</span>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-white truncate">{g.name}</p>
                    <p className="text-[10px] text-slate-400 truncate">{g.members}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Card 6: Skill Tree & Analytics (Radial Golden Star Tree + Growth Bar Chart) */}
        <div className="lg:col-span-4 rounded-2xl border border-[#263D78] bg-[#10172F] p-5 flex flex-col justify-between gap-3 relative z-20">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-white flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-[#F2BB58]" />
              <span>Skill Tree &amp; Analytics</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs font-semibold text-[#26C7E8] hover:underline cursor-pointer"
            >
              Full Analytics →
            </button>
          </div>

          <div className="grid grid-cols-[170px_1fr] gap-3 items-center">
            {/* Interactive Star Skill Tree Constellation */}
            <button
              type="button"
              onClick={() => onNavigate('roadmaps')}
              title="Open Skill Constellation in Roadmaps"
              className="rounded-xl bg-[#0B1022] border border-[#263D78] hover:border-[#F2BB58] p-1 cursor-pointer transition-colors"
            >
              <svg viewBox="0 0 170 160" className="w-full h-36">
                {treeNodes.map((n, idx) => (
                  <line
                    key={idx}
                    x1="85"
                    y1="80"
                    x2={n.cx}
                    y2={n.cy}
                    stroke={n.done ? '#F2BB58' : n.active ? '#26C7E8' : '#263D78'}
                    strokeWidth={n.done ? 2 : 1.3}
                    strokeOpacity={0.85}
                  />
                ))}
                {/* Central Polar Star */}
                <polygon
                  points="85,63 89,76 102,80 89,84 85,97 81,84 68,80 81,76"
                  fill="#F2BB58"
                />
                {treeNodes.map((n, idx) => (
                  <g key={idx}>
                    <circle
                      cx={n.cx}
                      cy={n.cy}
                      r={n.done || n.active ? 7 : 5}
                      fill={n.done ? '#F2BB58' : n.active ? '#26C7E8' : '#1E293B'}
                      stroke="#FFFFFF"
                      strokeOpacity="0.35"
                    />
                  </g>
                ))}
              </svg>
            </button>

            {/* Your Growth Mini Bar Chart */}
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-white">Your Growth</span>
                <span className="font-mono text-sm font-bold text-emerald-400 tabular-nums">
                  +{growthPct}%
                </span>
              </div>
              <div className="h-24 flex items-end gap-1.5 pt-2">
                {chartPoints.map((pt, idx) => {
                  const pct = Math.max(14, Math.round((pt.value / maxChartVal) * 100));
                  return (
                    <div key={idx} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                      <div className="w-full bg-[#0B1022] rounded-sm h-20 flex items-end overflow-hidden">
                        <div
                          className="w-full bg-gradient-to-t from-[#263D78] via-[#26C7E8] to-[#7654DA]"
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[9px] font-mono text-slate-400">{pt.label}</span>
                    </div>
                  );
                })}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('courses')}
                  className="text-[11px] text-[#26C7E8] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <BookOpen className="w-3 h-3" />
                  <span>Courses ({enrollments.length})</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
