import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Brain,
  LayoutDashboard,
  Compass,
  GitBranch,
  Globe2,
  Calendar,
  User as UserIcon,
  Sparkles,
  Rocket,
  Loader2,
  Menu,
  X,
  Trophy,
  Flame,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  awardXpAndAchievements,
  completeQuestRecord,
  deleteLearningRoadmap,
  deleteScheduleTask,
  evaluateLokUnlocks,
  incrementTeamChallengesForUser,
  listAssessmentRecords,
  listCourseEnrollments,
  listFeasibilityAnalyses,
  listLearningRoadmaps,
  listScheduleTasks,
  listXpTransactions,
  loadDiscoveryProfile,
  loadOrCreateLokProgression,
  recordXpTransaction,
  saveAssessmentRecord,
  saveDiscoveryProfile,
  saveFeasibilityAnalysis,
  saveLearningRoadmap,
  saveScheduleTasksBatch,
  syncLeaderboardEntry,
  updateLearningRoadmap,
  updateLokProgression,
  updateScheduleTaskStatus,
  updateUserPreferences,
  upsertCourseEnrollment,
} from '../lib/firestoreService';
import type {
  AdaptiveTimetableSlot,
  AppMode,
  AssessmentRecord,
  BossBattleDefinition,
  CourseCatalogItem,
  CourseEnrollment,
  DiscoveryProfile,
  EnrollmentStatus,
  FeasibilityAnalysis,
  LearningRoadmap,
  LokProgression,
  RoadmapModule,
  ScheduleTask,
  UserProfile,
  WorkspaceSection,
  XpTransaction,
} from '../types/naksh';
import { LearningDashboard } from './LearningDashboard';
import { DiscoveryEngine } from './DiscoveryEngine';
import { FeasibilityAnalyzer } from './FeasibilityAnalyzer';
import { RoadmapBuilder } from './RoadmapBuilder';
import { CourseExplorer } from './CourseExplorer';
import { TimetablePlanner } from './TimetablePlanner';
import { AdventureUniverse3D } from './AdventureUniverse3D';
import { UserProfileView } from './UserProfileView';
import { MentorAndAdaptiveHub } from './MentorAndAdaptiveHub';
import { LearningAnalyticsView } from './LearningAnalyticsView';
import BalHanumanDock from './nakshlok/BalHanumanDock';
import MadhavGuideModal from './nakshlok/MadhavGuideModal';
import BossBattleArena from './nakshlok/BossBattleArena';
import PowersAndEvolutionDrawer from './nakshlok/PowersAndEvolutionDrawer';
import MultiplayerHub from './nakshlok/MultiplayerHub';
import { NakshLogo } from './NakshLogo';
import { buildCosmicUniverse } from './nakshlok/cosmicHierarchy';

const NAV_ITEMS: Array<{ id: WorkspaceSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'discovery', label: 'AI Discovery', icon: Sparkles },
  { id: 'feasibility', label: 'Skill Feasibility', icon: Compass },
  { id: 'roadmaps', label: 'Roadmaps', icon: GitBranch },
  { id: 'courses', label: 'Global Courses', icon: Globe2 },
  { id: 'timetable', label: 'Timetable', icon: Calendar },
  { id: 'mentor', label: 'AI Mentor', icon: Brain },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'profile', label: 'Profile', icon: UserIcon },
];

export function WorkspaceShell() {
  const { user, profile, setProfile, logout } = useAuth();
  const [mode, setMode] = useState<AppMode>(profile?.preferredMode ?? 'learning');
  const [section, setSection] = useState<WorkspaceSection>(
    profile?.onboardingCompleted ? 'dashboard' : 'discovery',
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [discoveryProfile, setDiscoveryProfile] = useState<DiscoveryProfile | null>(null);
  const [analyses, setAnalyses] = useState<FeasibilityAnalysis[]>([]);
  const [roadmaps, setRoadmaps] = useState<LearningRoadmap[]>([]);
  const [enrollments, setEnrollments] = useState<CourseEnrollment[]>([]);
  const [tasks, setTasks] = useState<ScheduleTask[]>([]);
  const [assessments, setAssessments] = useState<AssessmentRecord[]>([]);
  const [xpTransactions, setXpTransactions] = useState<XpTransaction[]>([]);
  const [lokProgression, setLokProgression] = useState<LokProgression | null>(null);
  const [dataLoading, setDataLoading] = useState(true);

  const [learningHanumanOpen, setLearningHanumanOpen] = useState(false);
  const [learningMadhavOpen, setLearningMadhavOpen] = useState(false);
  const [learningBossOpen, setLearningBossOpen] = useState(false);
  const [learningPowersOpen, setLearningPowersOpen] = useState(false);
  const [learningGuildOpen, setLearningGuildOpen] = useState(false);
  const [mentorHubTab, setMentorHubTab] = useState<'mentor' | 'adaptive'>('mentor');

  const [prefillFeasibilitySkill, setPrefillFeasibilitySkill] = useState('');
  const [prefillRoadmapSkill, setPrefillRoadmapSkill] = useState('');
  const [prefillCourseQuery, setPrefillCourseQuery] = useState('');

  const uid = user?.uid ?? '';

  const loadAllUserData = useCallback(async () => {
    if (!uid || !user?.emailVerified || !profile) return;
    setDataLoading(true);
    try {
      const [dp, fa, rm, ce, st, asmt, xps] = await Promise.all([
        loadDiscoveryProfile(uid),
        listFeasibilityAnalyses(uid),
        listLearningRoadmaps(uid),
        listCourseEnrollments(uid),
        listScheduleTasks(uid),
        listAssessmentRecords(uid),
        listXpTransactions(uid),
      ]);
      setDiscoveryProfile(dp);
      setAnalyses(fa);
      setRoadmaps(rm);
      setEnrollments(ce);
      setTasks(st);
      setAssessments(asmt);
      setXpTransactions(xps);

      const lok = await loadOrCreateLokProgression(uid, profile, rm);
      setLokProgression(lok);
      await syncLeaderboardEntry(profile, lok);
    } finally {
      setDataLoading(false);
    }
  }, [uid, user?.emailVerified, profile?.uid]);

  useEffect(() => {
    loadAllUserData();
  }, [loadAllUserData]);

  useEffect(() => {
    if (profile?.preferredMode) {
      setMode(profile.preferredMode);
    }
  }, [profile?.preferredMode]);

  if (!user || !profile) return null;

  const activeLok: LokProgression = lokProgression ?? {
    uid,
    evolutionStage: 'ANVESHAK',
    unlockedPowers: ['Drishti'],
    unlockedCompanions: ['Hamsa'],
    activeCompanion: 'Hamsa',
    activeOutfit: 'Explorer Tunic',
    completedConstellations: [],
    defeatedBosses: [],
    illuminatedStars: [],
    college: '',
    friends: [],
    dailyQuestsCompleted: 0,
    weeklyQuestsCompleted: 0,
  };

  const syncBidirectionalLok = async (
    nextProfile: UserProfile,
    nextRoadmaps: LearningRoadmap[],
    overrideLok?: LokProgression,
    countTeamProgress = false,
  ) => {
    const base = overrideLok ?? activeLok;
    const evaluated = evaluateLokUnlocks(base, nextProfile, nextRoadmaps);
    const savedLok = await updateLokProgression(uid, evaluated);
    setLokProgression(savedLok);
    await syncLeaderboardEntry(nextProfile, savedLok);
    if (countTeamProgress) {
      await incrementTeamChallengesForUser(uid, 1).catch(() => undefined);
    }
  };

  const handleModeSwitch = async (nextMode: AppMode) => {
    setMode(nextMode);
    await updateUserPreferences(uid, { preferredMode: nextMode });
    setProfile({ ...profile, preferredMode: nextMode });
  };

  const logXp = async (
    source: XpTransaction['source'],
    amount: number,
    description: string,
    roadmapId = '',
  ) => {
    if (amount <= 0) return;
    const tx = await recordXpTransaction(uid, { source, amount, description, roadmapId });
    if (tx) {
      setXpTransactions((prev) => [tx, ...prev]);
    }
  };

  const handleSaveDiscovery = async (
    dp: Omit<DiscoveryProfile, 'id' | 'uid' | 'createdAt' | 'updatedAt'>,
  ) => {
    const saved = await saveDiscoveryProfile(uid, dp);
    setDiscoveryProfile(saved);
    const xpDelta = profile.onboardingCompleted ? 25 : 150;
    const updatedUser = await awardXpAndAchievements(
      uid,
      profile,
      xpDelta,
      'Cosmic Navigator',
      true,
    );
    setProfile(updatedUser);
    await logXp('discovery', xpDelta, 'Completed AI Discovery & profile calibration');
    await syncBidirectionalLok(updatedUser, roadmaps);
  };

  const handleSaveFeasibility = async (
    analysis: Omit<FeasibilityAnalysis, 'id' | 'uid' | 'createdAt' | 'updatedAt'>,
  ) => {
    const saved = await saveFeasibilityAnalysis(uid, analysis);
    setAnalyses((prev) => [saved, ...prev]);
    const updatedUser = await awardXpAndAchievements(uid, profile, 50, 'Cross-Disciplinary Explorer');
    setProfile(updatedUser);
    await logXp('feasibility', 50, `Analyzed skill feasibility for ${analysis.targetSkill}`);
    await syncBidirectionalLok(updatedUser, roadmaps);
  };

  const handleSaveRoadmap = async (
    roadmap: Omit<LearningRoadmap, 'id' | 'uid' | 'createdAt' | 'updatedAt'>,
  ): Promise<LearningRoadmap> => {
    const saved = await saveLearningRoadmap(uid, roadmap);
    const nextRoadmaps = [saved, ...roadmaps];
    setRoadmaps(nextRoadmaps);
    const updatedUser = await awardXpAndAchievements(uid, profile, 100, 'Star Chart Architect');
    setProfile(updatedUser);
    await logXp('roadmap', 100, `Generated learning roadmap: ${saved.targetSkill}`, saved.id ?? '');
    await syncBidirectionalLok(updatedUser, nextRoadmaps);
    return saved;
  };

  const handleUpdateRoadmap = async (
    updated: LearningRoadmap,
    xpEarned = 0,
    achievement?: string,
  ) => {
    if (!updated.id) return;
    await updateLearningRoadmap(uid, updated.id, {
      phases: updated.phases,
      progressPercent: updated.progressPercent,
      status: updated.status,
      certifications: updated.certifications,
      summary: updated.summary,
    });
    const nextRoadmaps = roadmaps.map((r) => (r.id === updated.id ? updated : r));
    setRoadmaps(nextRoadmaps);
    let nextProfile = profile;
    if (xpEarned > 0 || achievement) {
      nextProfile = await awardXpAndAchievements(uid, profile, xpEarned, achievement);
      setProfile(nextProfile);
      if (xpEarned > 0) {
        await logXp('module', xpEarned, `Completed module milestone in ${updated.targetSkill}`, updated.id);
      }
    }
    await syncBidirectionalLok(nextProfile, nextRoadmaps, undefined, xpEarned > 0);
  };

  const handleDeleteRoadmap = async (roadmapId: string) => {
    await deleteLearningRoadmap(uid, roadmapId);
    const nextRoadmaps = roadmaps.filter((r) => r.id !== roadmapId);
    setRoadmaps(nextRoadmaps);
    await syncBidirectionalLok(profile, nextRoadmaps);
  };

  const handleUpdateEnrollment = async (
    course: CourseCatalogItem,
    status: EnrollmentStatus,
    roadmapId: string,
  ) => {
    const prevStatus = enrollments.find((e) => e.courseId === course.courseId)?.status;
    const saved = await upsertCourseEnrollment(uid, course, status, roadmapId);
    setEnrollments((prev) => {
      const exists = prev.some((e) => e.courseId === course.courseId);
      return exists
        ? prev.map((e) => (e.courseId === course.courseId ? saved : e))
        : [saved, ...prev];
    });
    if (status === 'completed' && prevStatus !== 'completed') {
      const updatedUser = await awardXpAndAchievements(uid, profile, 150, 'Global Course Graduate');
      setProfile(updatedUser);
      await logXp('course', 150, `Completed verified course: ${course.title}`, roadmapId);
      await syncBidirectionalLok(updatedUser, roadmaps, undefined, true);
    }
  };

  const handleSaveTasksBatch = async (
    newTasks: Array<Omit<ScheduleTask, 'id' | 'uid' | 'createdAt' | 'updatedAt'>>,
  ) => {
    const saved = await saveScheduleTasksBatch(uid, newTasks);
    setTasks((prev) =>
      [...prev, ...saved].sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)),
    );
  };

  const handleUpdateTaskStatus = async (
    taskId: string,
    status: ScheduleTask['status'],
    rescheduleFields?: { date: string; startTime: string; endTime: string },
    xpAward = 0,
  ) => {
    await updateScheduleTaskStatus(uid, taskId, status, rescheduleFields);
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              status,
              ...(rescheduleFields ?? {}),
            }
          : t,
      ),
    );
    if (xpAward > 0) {
      const updatedUser = await awardXpAndAchievements(uid, profile, xpAward);
      setProfile(updatedUser);
      await logXp('task', xpAward, 'Completed scheduled study task');
      await syncBidirectionalLok(
        updatedUser,
        roadmaps,
        {
          ...activeLok,
          dailyQuestsCompleted: activeLok.dailyQuestsCompleted + 1,
        },
        true,
      );
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    await deleteScheduleTask(uid, taskId);
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
  };

  const handleSaveAssessment = async (
    record: Omit<AssessmentRecord, 'id' | 'uid' | 'createdAt' | 'updatedAt'>,
  ) => {
    const saved = await saveAssessmentRecord(uid, record);
    setAssessments((prev) => [saved, ...prev]);

    if (record.passed && record.assessmentType === 'reassessment') {
      const updatedUser = await awardXpAndAchievements(uid, profile, 80, 'Adaptive Comeback');
      setProfile(updatedUser);
      await logXp('assessment', 80, `Passed proficiency reassessment: ${record.topic}`, record.roadmapId);
      await syncBidirectionalLok(updatedUser, roadmaps, undefined, true);
    } else if (record.passed) {
      await logXp('assessment', 40, `Passed verification quiz: ${record.topic}`, record.roadmapId);
      const updatedUser = await awardXpAndAchievements(uid, profile, 40);
      setProfile(updatedUser);
      await syncBidirectionalLok(updatedUser, roadmaps);
    }
  };

  const handleApplyAdaptiveTimetable = async (slots: AdaptiveTimetableSlot[]) => {
    const today = new Date().toISOString().slice(0, 10);
    const addDays = (iso: string, offset: number) => {
      const d = new Date(`${iso}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + offset);
      return d.toISOString().slice(0, 10);
    };
    const addMinsToTime = (hhmm: string, mins: number) => {
      const [hStr, mStr] = hhmm.split(':');
      const total = (Number(hStr) || 18) * 60 + (Number(mStr) || 0) + mins;
      const hh = String(Math.floor((total / 60) % 24)).padStart(2, '0');
      const mm = String(total % 60).padStart(2, '0');
      return `${hh}:${mm}`;
    };

    const newTasks: Array<Omit<ScheduleTask, 'id' | 'uid' | 'createdAt' | 'updatedAt'>> = slots.map((s) => ({
      title: `[Adaptive] ${s.title}`,
      taskType: s.taskType,
      date: addDays(today, s.dayOffset),
      startTime: s.suggestedTime,
      endTime: addMinsToTime(s.suggestedTime, s.durationMinutes),
      durationMinutes: s.durationMinutes,
      roadmapId: roadmaps[0]?.id ?? '',
      moduleId: '',
      status: 'pending',
    }));

    await handleSaveTasksBatch(newTasks);
  };

  const handleAccelerateModules = async (moduleIds: string[]) => {
    const skipSet = new Set(moduleIds);
    for (const rm of roadmaps) {
      const hasMatch = rm.phases.some((p) => p.modules.some((m) => skipSet.has(m.id) && m.status !== 'skipped' && m.status !== 'completed'));
      if (!hasMatch) continue;

      const completedTitles = new Set<string>();
      rm.phases.forEach((p) =>
        p.modules.forEach((m) => {
          if (skipSet.has(m.id) || m.status === 'completed' || m.status === 'skipped') {
            completedTitles.add(m.title.toLowerCase().trim());
          }
        }),
      );

      const updatedPhases = rm.phases.map((p) => ({
        ...p,
        modules: p.modules.map((m) => {
          if (skipSet.has(m.id)) return { ...m, status: 'skipped' as const };
          if (
            m.status === 'locked' &&
            (m.prerequisites.length === 0 || m.prerequisites.every((req) => completedTitles.has(req.toLowerCase().trim())))
          ) {
            return { ...m, status: 'available' as const };
          }
          return m;
        }),
      }));

      const total = updatedPhases.reduce((s, p) => s + p.modules.length, 0);
      const done = updatedPhases.reduce(
        (s, p) => s + p.modules.filter((m) => m.status === 'completed' || m.status === 'skipped').length,
        0,
      );
      const progressPercent = total > 0 ? Math.round((done / total) * 100) : 0;

      await handleUpdateRoadmap(
        {
          ...rm,
          phases: updatedPhases,
          progressPercent,
          status: progressPercent === 100 ? 'completed' : 'active',
        },
        75,
        'Accelerated Navigator',
      );
    }
  };

  const handleCompleteAdventureQuest = async (roadmap: LearningRoadmap, mod: RoadmapModule) => {
    const quest = await completeQuestRecord(uid, {
      title: mod.title,
      skillGalaxy: roadmap.targetSkill,
      moduleId: mod.id,
      xpReward: mod.xpReward,
    });

    const completedTitles = new Set<string>();
    roadmap.phases.forEach((p) =>
      p.modules.forEach((m) => {
        if (m.id === mod.id || m.status === 'completed' || m.status === 'skipped') {
          completedTitles.add(m.title.toLowerCase().trim());
        }
      }),
    );

    const updatedPhases = roadmap.phases.map((p) => ({
      ...p,
      modules: p.modules.map((m) => {
        if (m.id === mod.id) return { ...m, status: 'completed' as const };
        if (
          m.status === 'locked' &&
          (m.prerequisites.length === 0 ||
            m.prerequisites.every((req) => completedTitles.has(req.toLowerCase().trim())))
        ) {
          return { ...m, status: 'available' as const };
        }
        return m;
      }),
    }));

    const total = updatedPhases.reduce((s, p) => s + p.modules.length, 0);
    const done = updatedPhases.reduce(
      (s, p) => s + p.modules.filter((m) => m.status === 'completed' || m.status === 'skipped').length,
      0,
    );
    const progressPercent = total > 0 ? Math.round((done / total) * 100) : 0;

    await handleUpdateRoadmap(
      {
        ...roadmap,
        phases: updatedPhases,
        progressPercent,
        status: progressPercent === 100 ? 'completed' : 'active',
      },
      quest ? mod.xpReward : 0,
      progressPercent === 100 ? `Galaxy Conquered: ${roadmap.targetSkill}` : 'Star Quest Cleared',
    );
  };

  const handleBossVictory = async (boss: BossBattleDefinition, xpEarned: number) => {
    const updatedUser = await awardXpAndAchievements(
      uid,
      profile,
      xpEarned,
      `Vanquished ${boss.name}`,
    );
    setProfile(updatedUser);
    await logXp('boss', xpEarned, `Defeated Cosmic Guardian ${boss.name} (${boss.domain})`);
    const bossAssessment = await saveAssessmentRecord(uid, {
      roadmapId: roadmaps[0]?.id ?? '',
      moduleId: boss.id,
      topic: `${boss.domain} Mastery (${boss.name})`,
      assessmentType: 'boss_battle',
      score: 100,
      totalQuestions: 4,
      correctCount: 4,
      passed: true,
      weakTopics: [],
      mistakes: [],
    });
    setAssessments((prev) => [bossAssessment, ...prev]);

    const nextDefeated = activeLok.defeatedBosses.includes(boss.id)
      ? activeLok.defeatedBosses
      : [...activeLok.defeatedBosses, boss.id];
    const nextPowers =
      boss.unlockPower && !activeLok.unlockedPowers.includes(boss.unlockPower)
        ? [...activeLok.unlockedPowers, boss.unlockPower]
        : activeLok.unlockedPowers;
    const nextCompanions =
      boss.unlockCompanion && !activeLok.unlockedCompanions.includes(boss.unlockCompanion)
        ? [...activeLok.unlockedCompanions, boss.unlockCompanion]
        : activeLok.unlockedCompanions;

    await syncBidirectionalLok(
      updatedUser,
      roadmaps,
      {
        ...activeLok,
        defeatedBosses: nextDefeated,
        unlockedPowers: nextPowers,
        unlockedCompanions: nextCompanions,
        weeklyQuestsCompleted: activeLok.weeklyQuestsCompleted + 1,
      },
      true,
    );
  };

  const handleUpdateLok = async (nextLok: LokProgression) => {
    await syncBidirectionalLok(profile, roadmaps, nextLok);
  };

  const handleUpdateDisplayName = async (displayName: string) => {
    await updateUserPreferences(uid, { displayName });
    const nextProfile = { ...profile, displayName };
    setProfile(nextProfile);
    await syncLeaderboardEntry(nextProfile, activeLok);
  };

  const navigateTo = (next: WorkspaceSection) => {
    setSection(next);
    setMobileMenuOpen(false);
    if (mode === 'adventure') {
      handleModeSwitch('learning');
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1022] text-white flex flex-col">
      {/* Unified Workspace Header */}
      <header className="h-16 px-4 lg:px-8 border-b border-[#263D78] bg-[#10172F] flex items-center justify-between gap-4 shrink-0 z-30">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="lg:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-[#19244B] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={() => navigateTo('dashboard')}
            className="whitespace-nowrap shrink-0 cursor-pointer"
          >
            <NakshLogo size="sm" />
          </button>
        </div>

        {/* Interconnected Mode Switcher */}
        <div className="flex items-center gap-1 p-1 bg-[#0B1022] border border-[#263D78] rounded-lg">
          <button
            type="button"
            onClick={() => handleModeSwitch('learning')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'learning'
                ? 'bg-[#263D78] text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Learning Mode
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch('adventure')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'adventure'
                ? 'bg-[#7654DA] text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Rocket className="w-3.5 h-3.5" />
            <span>Naksh Lok (3D)</span>
          </button>
        </div>

        {/* Right Profile & Stats Summary */}
        <div className="hidden sm:flex items-center gap-4 shrink-0">
          <div className="flex items-center gap-3 text-xs font-mono">
            <span className="text-[#F2BB58] flex items-center gap-1 tabular-nums">
              <Trophy className="w-3.5 h-3.5" />
              {profile.xp} XP
            </span>
            <span className="text-slate-300 flex items-center gap-1 tabular-nums">
              <Flame className="w-3.5 h-3.5 text-[#F2BB58]" />
              {profile.streak}d
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigateTo('profile')}
            className="px-3 py-1.5 rounded-lg border border-[#263D78] bg-[#0B1022] text-xs font-medium text-white hover:border-[#26C7E8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {profile.displayName}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      {mode === 'adventure' ? (
        <main className="flex-1 p-3 lg:p-5">
          <AdventureUniverse3D
            userProfile={profile}
            roadmaps={roadmaps}
            lokProgression={activeLok}
            onCompleteQuest={handleCompleteAdventureQuest}
            onUpdateLok={handleUpdateLok}
            onBossVictory={handleBossVictory}
            onSwitchToLearning={() => handleModeSwitch('learning')}
            onCreateRoadmap={() => navigateTo('roadmaps')}
            onOpenDiscovery={() => navigateTo('discovery')}
          />
        </main>
      ) : (
        <div className="flex-1 flex relative">
          {/* Sidebar Navigation */}
          <aside
            className={`${
              mobileMenuOpen ? 'fixed inset-y-16 left-0 z-40 block' : 'hidden'
            } lg:block w-60 bg-[#10172F] border-r border-[#263D78] p-4 shrink-0`}
          >
            <nav className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#263D78] text-white'
                        : 'text-slate-300 hover:text-white hover:bg-[#182246]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#26C7E8]' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="mt-6 pt-5 border-t border-[#263D78] px-1 space-y-2.5 text-xs">
              <div>
                <p className="font-mono text-[#F2BB58]">{activeLok.evolutionStage}</p>
                <p className="font-semibold text-white">Level {profile.level} · {activeLok.activeCompanion}</p>
                <p className="text-slate-400 mt-0.5">{activeLok.illuminatedStars.length} Stars · {activeLok.completedConstellations.length} Constellations</p>
              </div>
              <div className="flex flex-col gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setLearningHanumanOpen((v) => !v)}
                  className="w-full py-1.5 px-2.5 rounded-lg border border-[#F2BB58]/40 bg-[#F2BB58]/10 text-[#F2BB58] font-medium text-left cursor-pointer hover:bg-[#F2BB58]/20"
                >
                  Ask Bal Hanuman
                </button>
                <button
                  type="button"
                  onClick={() => setLearningMadhavOpen(true)}
                  className="w-full py-1.5 px-2.5 rounded-lg border border-[#26C7E8]/40 bg-[#26C7E8]/10 text-[#26C7E8] font-medium text-left cursor-pointer hover:bg-[#26C7E8]/20"
                >
                  Consult Madhav Guide
                </button>
              </div>
            </div>
          </aside>

          {/* Learning Mode Viewport */}
          <main className="flex-1 p-5 lg:p-8 max-w-7xl mx-auto w-full">
            {dataLoading ? (
              <div className="h-96 flex flex-col items-center justify-center gap-3 text-sm text-slate-300">
                <Loader2 className="w-6 h-6 text-[#26C7E8] animate-spin" />
                <span>Syncing your learning universe...</span>
              </div>
            ) : (
              <>
                {section === 'dashboard' && (
                  <LearningDashboard
                    userProfile={profile}
                    discoveryProfile={discoveryProfile}
                    roadmaps={roadmaps}
                    enrollments={enrollments}
                    tasks={tasks}
                    lokProgression={activeLok}
                    onNavigate={navigateTo}
                    onSwitchToAdventure={() => handleModeSwitch('adventure')}
                    onOpenBalHanuman={() => setLearningHanumanOpen(true)}
                    onOpenMadhav={() => setLearningMadhavOpen(true)}
                    onOpenBossArena={() => setLearningBossOpen(true)}
                    onOpenPowers={() => setLearningPowersOpen(true)}
                    onOpenGuild={() => setLearningGuildOpen(true)}
                    onQuickQuizXp={async (xpAmount, topic) => {
                      const updatedUser = await awardXpAndAchievements(uid, profile, xpAmount);
                      setProfile(updatedUser);
                      await logXp('assessment', xpAmount, `Mini Boss Strike: ${topic}`);
                      await syncBidirectionalLok(updatedUser, roadmaps, undefined, true);
                    }}
                    onToggleTask={(task) =>
                      handleUpdateTaskStatus(
                        task.id!,
                        task.status === 'completed' ? 'pending' : 'completed',
                        undefined,
                        task.status === 'completed' ? 0 : 40,
                      )
                    }
                  />
                )}

                {section === 'discovery' && (
                  <DiscoveryEngine
                    uid={uid}
                    initialProfile={discoveryProfile}
                    onSaveProfile={handleSaveDiscovery}
                    onProceedToFeasibility={(skill) => {
                      setPrefillFeasibilitySkill(skill);
                      setSection('feasibility');
                    }}
                    onProceedToRoadmap={(skill) => {
                      setPrefillRoadmapSkill(skill);
                      setSection('roadmaps');
                    }}
                  />
                )}

                {section === 'feasibility' && (
                  <FeasibilityAnalyzer
                    profile={discoveryProfile}
                    savedAnalyses={analyses}
                    initialTarget={prefillFeasibilitySkill}
                    onSaveAnalysis={handleSaveFeasibility}
                    onGenerateRoadmap={(skill) => {
                      setPrefillRoadmapSkill(skill);
                      setSection('roadmaps');
                    }}
                  />
                )}

                {section === 'roadmaps' && (
                  <RoadmapBuilder
                    profile={discoveryProfile}
                    roadmaps={roadmaps}
                    initialSkill={prefillRoadmapSkill}
                    onSaveRoadmap={handleSaveRoadmap}
                    onUpdateRoadmap={handleUpdateRoadmap}
                    onDeleteRoadmap={handleDeleteRoadmap}
                    onFindCourses={(skill) => {
                      setPrefillCourseQuery(skill);
                      setSection('courses');
                    }}
                    onOpenTimetable={() => setSection('timetable')}
                    onSaveAssessment={handleSaveAssessment}
                    onOpenAdaptive={() => {
                      setMentorHubTab('adaptive');
                      setSection('mentor');
                    }}
                    onOpenMadhav={() => setLearningMadhavOpen(true)}
                  />
                )}

                {section === 'courses' && (
                  <CourseExplorer
                    discoveryProfile={discoveryProfile}
                    enrollments={enrollments}
                    roadmaps={roadmaps}
                    initialQuery={prefillCourseQuery}
                    onUpdateEnrollment={handleUpdateEnrollment}
                  />
                )}

                {section === 'timetable' && (
                  <TimetablePlanner
                    profile={discoveryProfile}
                    roadmaps={roadmaps}
                    tasks={tasks}
                    onSaveTasksBatch={handleSaveTasksBatch}
                    onUpdateTaskStatus={handleUpdateTaskStatus}
                    onDeleteTask={handleDeleteTask}
                  />
                )}

                {section === 'mentor' && (
                  <MentorAndAdaptiveHub
                    userProfile={profile}
                    discoveryProfile={discoveryProfile}
                    roadmaps={roadmaps}
                    enrollments={enrollments}
                    assessments={assessments}
                    tasks={tasks}
                    initialTab={mentorHubTab}
                    onNavigate={navigateTo}
                    onApplyTimetableAdjustments={handleApplyAdaptiveTimetable}
                    onSaveAssessment={handleSaveAssessment}
                    onAccelerateModules={handleAccelerateModules}
                  />
                )}

                {section === 'analytics' && (
                  <LearningAnalyticsView
                    userProfile={profile}
                    discoveryProfile={discoveryProfile}
                    roadmaps={roadmaps}
                    enrollments={enrollments}
                    tasks={tasks}
                    assessments={assessments}
                    xpTransactions={xpTransactions}
                    lokProgression={activeLok}
                    onNavigate={navigateTo}
                  />
                )}

                {section === 'profile' && (
                  <UserProfileView
                    firebaseUser={user}
                    userProfile={profile}
                    discoveryProfile={discoveryProfile}
                    onUpdateName={handleUpdateDisplayName}
                    onLogout={logout}
                  />
                )}
              </>
            )}
          </main>

          <BalHanumanDock
            isOpen={learningHanumanOpen}
            onClose={() => setLearningHanumanOpen(false)}
            learnerName={profile.displayName}
            evolutionStage={activeLok.evolutionStage}
            xp={profile.xp}
            streak={profile.streak}
            roadmapsCount={roadmaps.length}
            completedStars={activeLok.illuminatedStars.length}
            onNavigateDiscovery={() => {
              setLearningHanumanOpen(false);
              navigateTo('discovery');
            }}
          />

          <MadhavGuideModal
            isOpen={learningMadhavOpen}
            onClose={() => setLearningMadhavOpen(false)}
            learnerName={profile.displayName}
            initialTopic={roadmaps[0]?.targetSkill || 'Learning Path & Next Steps'}
            initialContext={roadmaps[0]?.summary || 'Help me prioritize my next module and build momentum.'}
            roadmapSummary={roadmaps[0]?.summary}
          />

          <BossBattleArena
            isOpen={learningBossOpen}
            onClose={() => setLearningBossOpen(false)}
            learnerLevel={profile.level}
            evolutionStage={activeLok.evolutionStage}
            unlockedPowers={activeLok.unlockedPowers}
            defeatedBosses={activeLok.defeatedBosses}
            targetSkillContext={roadmaps[0]?.targetSkill}
            onVictory={handleBossVictory}
            onAskMadhavMistake={() => {
              setLearningBossOpen(false);
              setLearningMadhavOpen(true);
            }}
          />

          <PowersAndEvolutionDrawer
            isOpen={learningPowersOpen}
            onClose={() => setLearningPowersOpen(false)}
            profile={profile}
            lok={activeLok}
            universe={buildCosmicUniverse(roadmaps, activeLok)}
            drishtiEnabled
            onToggleDrishti={() => handleModeSwitch('adventure')}
            onSelectCompanion={async (companion) => {
              await syncBidirectionalLok(profile, roadmaps, { ...activeLok, activeCompanion: companion });
            }}
            onSelectOutfit={async (outfit) => {
              await syncBidirectionalLok(profile, roadmaps, { ...activeLok, activeOutfit: outfit });
            }}
            onFastTravelGalaxy={() => {
              setLearningPowersOpen(false);
              handleModeSwitch('adventure');
            }}
            onOpenBossArena={() => {
              setLearningPowersOpen(false);
              setLearningBossOpen(true);
            }}
            onOpenMadhavRevision={() => {
              setLearningPowersOpen(false);
              setLearningMadhavOpen(true);
            }}
          />

          <MultiplayerHub
            isOpen={learningGuildOpen}
            onClose={() => setLearningGuildOpen(false)}
            profile={profile}
            lok={activeLok}
            onUpdateCollegeAndFriends={async (updates) => {
              await syncBidirectionalLok(profile, roadmaps, {
                ...activeLok,
                ...(updates.college !== undefined ? { college: updates.college } : {}),
                ...(updates.friends !== undefined ? { friends: updates.friends } : {}),
              });
            }}
          />
        </div>
      )}
    </div>
  );
}
