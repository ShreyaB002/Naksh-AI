import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  AppMode,
  AssessmentRecord,
  CompanionId,
  CourseCatalogItem,
  CourseEnrollment,
  DiscoveryProfile,
  EnrollmentStatus,
  EvolutionStageId,
  FeasibilityAnalysis,
  LeaderboardEntry,
  LearningRoadmap,
  LokProgression,
  PowerId,
  QuestProgress,
  ScheduleTask,
  TeamChallenge,
  UserProfile,
  XpTransaction,
} from '../types/naksh';

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function yesterdayIsoDate(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 100);
  return cleaned || `id-${Date.now()}`;
}

export async function ensureUserDocuments(user: User): Promise<UserProfile> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/account`;

  try {
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);

    if (!snap.exists()) {
      const today = todayIsoDate();
      const newProfile: UserProfile = {
        uid,
        displayName: (user.displayName || user.email?.split('@')[0] || 'Cosmic Explorer').slice(0, 120),
        photoURL: (user.photoURL || '').slice(0, 500),
        xp: 100,
        streak: 1,
        lastActiveDate: today,
        level: 1,
        achievements: ['First Ignition'],
        onboardingCompleted: false,
        preferredMode: 'learning',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(userRef, newProfile);

      if (user.email) {
        const privRef = doc(db, 'users', uid, 'private', 'account');
        await setDoc(privRef, {
          uid,
          email: user.email.slice(0, 254),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      return { ...newProfile, createdAt: new Date(), updatedAt: new Date() };
    }

    // Ensure private email doc exists
    if (user.email) {
      const privRef = doc(db, 'users', uid, 'private', 'account');
      const privSnap = await getDoc(privRef);
      if (!privSnap.exists()) {
        await setDoc(privRef, {
          uid,
          email: user.email.slice(0, 254),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    const existing = snap.data() as UserProfile;
    const today = todayIsoDate();
    if (existing.lastActiveDate !== today) {
      const nextStreak = existing.lastActiveDate === yesterdayIsoDate() ? existing.streak + 1 : 1;
      await updateDoc(userRef, {
        streak: nextStreak,
        lastActiveDate: today,
        updatedAt: serverTimestamp(),
      });
      return { ...existing, streak: nextStreak, lastActiveDate: today };
    }

    return existing;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath || privatePath);
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: Partial<Pick<UserProfile, 'displayName' | 'photoURL' | 'preferredMode' | 'onboardingCompleted'>>,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.displayName !== undefined) payload.displayName = updates.displayName.slice(0, 120);
    if (updates.photoURL !== undefined) payload.photoURL = updates.photoURL.slice(0, 500);
    if (updates.preferredMode !== undefined) payload.preferredMode = updates.preferredMode as AppMode;
    if (updates.onboardingCompleted !== undefined) payload.onboardingCompleted = updates.onboardingCompleted;

    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function awardXpAndAchievements(
  uid: string,
  currentProfile: UserProfile,
  xpDelta: number,
  newAchievement?: string,
  markOnboardingComplete?: boolean,
): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    const nextXp = Math.max(0, currentProfile.xp + xpDelta);
    const nextLevel = Math.max(1, Math.floor(nextXp / 500) + 1);
    const today = todayIsoDate();
    const nextStreak =
      currentProfile.lastActiveDate === today
        ? Math.max(1, currentProfile.streak)
        : currentProfile.lastActiveDate === yesterdayIsoDate()
          ? currentProfile.streak + 1
          : 1;

    const achSet = new Set(currentProfile.achievements ?? []);
    if (newAchievement) achSet.add(newAchievement.slice(0, 110));
    if (nextXp >= 500) achSet.add('Orbital Velocity (500 XP)');
    if (nextXp >= 1500) achSet.add('Nebula Navigator (1500 XP)');
    const nextAchievements = Array.from(achSet).slice(0, 100);

    const payload: Record<string, unknown> = {
      xp: nextXp,
      level: nextLevel,
      streak: nextStreak,
      lastActiveDate: today,
      achievements: nextAchievements,
      updatedAt: serverTimestamp(),
    };
    if (markOnboardingComplete) {
      payload.onboardingCompleted = true;
    }

    await updateDoc(doc(db, 'users', uid), payload);

    return {
      ...currentProfile,
      xp: nextXp,
      level: nextLevel,
      streak: nextStreak,
      lastActiveDate: today,
      achievements: nextAchievements,
      onboardingCompleted: markOnboardingComplete ? true : currentProfile.onboardingCompleted,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveDiscoveryProfile(
  uid: string,
  profile: Omit<DiscoveryProfile, 'id' | 'uid' | 'createdAt' | 'updatedAt'>,
): Promise<DiscoveryProfile> {
  const docId = 'primary';
  const path = `users/${uid}/discoveryProfiles/${docId}`;
  try {
    const ref = doc(db, 'users', uid, 'discoveryProfiles', docId);
    const snap = await getDoc(ref);

    const cleanData = {
      uid,
      educationalBackground: (profile.educationalBackground || '').slice(0, 200),
      degree: (profile.degree || '').slice(0, 160),
      specialization: (profile.specialization || '').slice(0, 160),
      academicYear: (profile.academicYear || '').slice(0, 80),
      existingSkills: (profile.existingSkills ?? []).slice(0, 40).map((s) => s.slice(0, 110)),
      interests: (profile.interests ?? []).slice(0, 40).map((s) => s.slice(0, 110)),
      favouriteSubjects: (profile.favouriteSubjects ?? []).slice(0, 40).map((s) => s.slice(0, 110)),
      careerAmbitions: (profile.careerAmbitions || '').slice(0, 600),
      targetSkills: (profile.targetSkills ?? []).slice(0, 25).map((s) => s.slice(0, 110)),
      previousCourses: (profile.previousCourses ?? []).slice(0, 40).map((s) => s.slice(0, 110)),
      learningPreferences: (profile.learningPreferences || '').slice(0, 300),
      dailyHours: Math.max(0.5, Math.min(16, Number(profile.dailyHours) || 2)),
      commitments: (profile.commitments || '').slice(0, 600),
      targetDeadline: (profile.targetDeadline || '').slice(0, 60),
      conversationSummary: (profile.conversationSummary || '').slice(0, 2000),
      updatedAt: serverTimestamp(),
    };

    if (snap.exists()) {
      const { uid: _omitUid, ...updateFields } = cleanData;
      await updateDoc(ref, updateFields);
    } else {
      await setDoc(ref, {
        ...cleanData,
        createdAt: serverTimestamp(),
      });
    }

    return { id: docId, ...cleanData };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadDiscoveryProfile(uid: string): Promise<DiscoveryProfile | null> {
  const path = `users/${uid}/discoveryProfiles/primary`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'discoveryProfiles', 'primary'));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as DiscoveryProfile) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveFeasibilityAnalysis(
  uid: string,
  analysis: Omit<FeasibilityAnalysis, 'id' | 'uid' | 'createdAt' | 'updatedAt'>,
): Promise<FeasibilityAnalysis> {
  const analysisId = sanitizeId(`feas-${analysis.targetSkill.toLowerCase()}-${Date.now()}`);
  const path = `users/${uid}/feasibilityAnalyses/${analysisId}`;
  try {
    const payload = {
      uid,
      targetSkill: analysis.targetSkill.slice(0, 160),
      fitLevel: analysis.fitLevel,
      suitabilitySummary: analysis.suitabilitySummary.slice(0, 3000),
      transferableSkills: (analysis.transferableSkills ?? []).slice(0, 25).map((s) => s.slice(0, 110)),
      careerApplications: (analysis.careerApplications ?? []).slice(0, 15),
      missingPrerequisites: (analysis.missingPrerequisites ?? []).slice(0, 25),
      estimatedWeeks: Math.max(1, Math.min(260, Math.round(analysis.estimatedWeeks))),
      estimatedHours: Math.max(1, Math.min(10000, Math.round(analysis.estimatedHours))),
      alternativeRecommendations: (analysis.alternativeRecommendations ?? []).slice(0, 15).map((s) => s.slice(0, 110)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', uid, 'feasibilityAnalyses', analysisId), payload);
    return { id: analysisId, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listFeasibilityAnalyses(uid: string): Promise<FeasibilityAnalysis[]> {
  const path = `users/${uid}/feasibilityAnalyses`;
  try {
    const q = query(collection(db, 'users', uid, 'feasibilityAnalyses'), where('uid', '==', uid), limit(15));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as FeasibilityAnalysis) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveLearningRoadmap(
  uid: string,
  roadmap: Omit<LearningRoadmap, 'id' | 'uid' | 'createdAt' | 'updatedAt'>,
): Promise<LearningRoadmap> {
  const roadmapId = sanitizeId(`rm-${roadmap.targetSkill.toLowerCase()}-${Date.now()}`);
  const path = `users/${uid}/roadmaps/${roadmapId}`;
  try {
    const payload = {
      uid,
      title: roadmap.title.slice(0, 180),
      targetSkill: roadmap.targetSkill.slice(0, 140),
      summary: (roadmap.summary || '').slice(0, 1500),
      status: roadmap.status,
      progressPercent: Math.max(0, Math.min(100, Math.round(roadmap.progressPercent))),
      phases: roadmap.phases.slice(0, 10),
      certifications: (roadmap.certifications ?? []).slice(0, 15),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', uid, 'roadmaps', roadmapId), payload);
    return { id: roadmapId, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateLearningRoadmap(
  uid: string,
  roadmapId: string,
  updates: Pick<LearningRoadmap, 'phases' | 'progressPercent' | 'status' | 'certifications' | 'summary'>,
): Promise<void> {
  const path = `users/${uid}/roadmaps/${roadmapId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'roadmaps', roadmapId), {
      phases: updates.phases.slice(0, 10),
      progressPercent: Math.max(0, Math.min(100, Math.round(updates.progressPercent))),
      status: updates.status,
      certifications: (updates.certifications ?? []).slice(0, 15),
      summary: (updates.summary || '').slice(0, 1500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listLearningRoadmaps(uid: string): Promise<LearningRoadmap[]> {
  const path = `users/${uid}/roadmaps`;
  try {
    const q = query(collection(db, 'users', uid, 'roadmaps'), where('uid', '==', uid), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as LearningRoadmap) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteLearningRoadmap(uid: string, roadmapId: string): Promise<void> {
  const path = `users/${uid}/roadmaps/${roadmapId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'roadmaps', roadmapId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertCourseEnrollment(
  uid: string,
  course: CourseCatalogItem,
  status: EnrollmentStatus,
  roadmapId = '',
): Promise<CourseEnrollment> {
  const enrollmentId = sanitizeId(course.courseId);
  const path = `users/${uid}/courseEnrollments/${enrollmentId}`;
  try {
    const ref = doc(db, 'users', uid, 'courseEnrollments', enrollmentId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        status,
        roadmapId: roadmapId.slice(0, 128),
        updatedAt: serverTimestamp(),
      });
      return { id: enrollmentId, ...(snap.data() as CourseEnrollment), status, roadmapId };
    }

    const payload = {
      uid,
      courseId: course.courseId.slice(0, 128),
      title: course.title.slice(0, 240),
      provider: course.provider.slice(0, 100),
      officialUrl: course.officialUrl.startsWith('https://') ? course.officialUrl.slice(0, 600) : `https://${course.officialUrl}`,
      isFree: Boolean(course.isFree),
      priceInfo: (course.priceInfo || '').slice(0, 120),
      duration: (course.duration || '').slice(0, 80),
      difficulty: (course.difficulty || '').slice(0, 60),
      hasCertificate: Boolean(course.hasCertificate),
      prerequisites: (course.prerequisites ?? []).slice(0, 20).map((p) => p.slice(0, 110)),
      status,
      roadmapId: roadmapId.slice(0, 128),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return { id: enrollmentId, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listCourseEnrollments(uid: string): Promise<CourseEnrollment[]> {
  const path = `users/${uid}/courseEnrollments`;
  try {
    const q = query(collection(db, 'users', uid, 'courseEnrollments'), where('uid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as CourseEnrollment) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveScheduleTasksBatch(
  uid: string,
  tasks: Array<Omit<ScheduleTask, 'id' | 'uid' | 'createdAt' | 'updatedAt'>>,
): Promise<ScheduleTask[]> {
  const path = `users/${uid}/scheduleTasks`;
  try {
    const batch = writeBatch(db);
    const saved: ScheduleTask[] = [];
    const baseTime = Date.now();

    tasks.slice(0, 25).forEach((t, idx) => {
      const taskId = sanitizeId(`task-${baseTime}-${idx}`);
      const ref = doc(db, 'users', uid, 'scheduleTasks', taskId);
      const payload = {
        uid,
        title: t.title.slice(0, 200),
        taskType: t.taskType,
        date: t.date,
        startTime: t.startTime.slice(0, 10),
        endTime: t.endTime.slice(0, 10),
        durationMinutes: Math.max(5, Math.min(720, Math.round(t.durationMinutes))),
        roadmapId: (t.roadmapId || '').slice(0, 128),
        moduleId: (t.moduleId || '').slice(0, 128),
        status: t.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      batch.set(ref, payload);
      saved.push({ id: taskId, ...payload });
    });

    await batch.commit();
    return saved;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listScheduleTasks(uid: string): Promise<ScheduleTask[]> {
  const path = `users/${uid}/scheduleTasks`;
  try {
    const q = query(collection(db, 'users', uid, 'scheduleTasks'), where('uid', '==', uid), limit(80));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as ScheduleTask) }))
      .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateScheduleTaskStatus(
  uid: string,
  taskId: string,
  status: ScheduleTask['status'],
  rescheduleFields?: { date: string; startTime: string; endTime: string },
): Promise<void> {
  const path = `users/${uid}/scheduleTasks/${taskId}`;
  try {
    const ref = doc(db, 'users', uid, 'scheduleTasks', taskId);
    if (rescheduleFields) {
      await updateDoc(ref, {
        date: rescheduleFields.date,
        startTime: rescheduleFields.startTime,
        endTime: rescheduleFields.endTime,
        status,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        status,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteScheduleTask(uid: string, taskId: string): Promise<void> {
  const path = `users/${uid}/scheduleTasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'scheduleTasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listQuests(uid: string): Promise<QuestProgress[]> {
  const path = `users/${uid}/quests`;
  try {
    const q = query(collection(db, 'users', uid, 'quests'), where('uid', '==', uid), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as QuestProgress) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function completeQuestRecord(
  uid: string,
  quest: Omit<QuestProgress, 'id' | 'uid' | 'status' | 'createdAt' | 'updatedAt'>,
): Promise<QuestProgress | null> {
  const questId = sanitizeId(`q-${quest.moduleId}`);
  const path = `users/${uid}/quests/${questId}`;
  try {
    const ref = doc(db, 'users', uid, 'quests', questId);
    const snap = await getDoc(ref);
    if (snap.exists() && (snap.data() as QuestProgress).status === 'completed') {
      return null; // Already completed
    }
    if (snap.exists()) {
      await updateDoc(ref, {
        status: 'completed',
        updatedAt: serverTimestamp(),
      });
      return { id: questId, ...(snap.data() as QuestProgress), status: 'completed' };
    }
    const payload = {
      uid,
      title: quest.title.slice(0, 180),
      skillGalaxy: quest.skillGalaxy.slice(0, 120),
      moduleId: quest.moduleId.slice(0, 128),
      xpReward: Math.max(10, Math.min(5000, Math.round(quest.xpReward))),
      status: 'completed' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return { id: questId, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- NAKSH LOK Phase 2 Progression, Evolution, Leaderboard & Team Challenges ---

export function computeEvolutionStage(
  xp: number,
  constellationsCount: number,
  bossesDefeatedCount: number,
): EvolutionStageId {
  if (xp >= 4500 && constellationsCount >= 3 && bossesDefeatedCount >= 3) return 'ARJUN';
  if (xp >= 2600 && (constellationsCount >= 2 || bossesDefeatedCount >= 2)) return 'DHANURDHAR';
  if (xp >= 1400 && (constellationsCount >= 1 || bossesDefeatedCount >= 1)) return 'YODDHA';
  if (xp >= 450) return 'SADHAK';
  return 'ANVESHAK';
}

export function evaluateLokUnlocks(
  current: LokProgression,
  profile: UserProfile,
  roadmaps: LearningRoadmap[],
): LokProgression {
  const completedRoadmaps = roadmaps
    .filter((r) => r.progressPercent >= 100 || r.status === 'completed')
    .map((r) => r.targetSkill.slice(0, 110));

  const constellationSet = new Set([...current.completedConstellations, ...completedRoadmaps]);
  const starSet = new Set(current.illuminatedStars);

  for (const rm of roadmaps) {
    for (const phase of rm.phases ?? []) {
      for (const mod of phase.modules ?? []) {
        if (mod.status === 'completed') {
          starSet.add(`${rm.id ?? rm.targetSkill}::${mod.id}`.slice(0, 115));
        }
      }
    }
  }

  const completedConstellations = Array.from(constellationSet).slice(0, 50);
  const illuminatedStars = Array.from(starSet).slice(0, 250);
  const evolutionStage = computeEvolutionStage(
    profile.xp,
    completedConstellations.length,
    current.defeatedBosses.length,
  );

  const powerSet = new Set<PowerId>(current.unlockedPowers);
  powerSet.add('Drishti');
  if (profile.xp >= 300 || illuminatedStars.length >= 2) powerSet.add('Smriti');
  if (profile.xp >= 500 || evolutionStage !== 'ANVESHAK') powerSet.add('Kavach');
  if (profile.xp >= 900 || current.defeatedBosses.length >= 1) powerSet.add('Astra');
  if (profile.xp >= 1400 || completedConstellations.length >= 1) powerSet.add('Tejas');
  if (profile.xp >= 2200 || current.defeatedBosses.length >= 2) powerSet.add('Garuda Gati');

  const companionSet = new Set<CompanionId>(current.unlockedCompanions);
  companionSet.add('Hamsa');
  if (profile.xp >= 400 || illuminatedStars.length >= 3) companionSet.add('Garuda');
  if (profile.xp >= 900 || current.defeatedBosses.length >= 1) companionSet.add('Phoenix');
  if (profile.xp >= 1500 || completedConstellations.length >= 1) companionSet.add('Airavata');
  if (profile.xp >= 2400 || current.defeatedBosses.length >= 2) companionSet.add('Pegasus');
  if (profile.xp >= 3800 || current.defeatedBosses.length >= 3) companionSet.add('Celestial Dragon');

  return {
    ...current,
    evolutionStage,
    completedConstellations,
    illuminatedStars,
    unlockedPowers: Array.from(powerSet).slice(0, 12),
    unlockedCompanions: Array.from(companionSet).slice(0, 12),
  };
}

export async function loadOrCreateLokProgression(
  uid: string,
  profile: UserProfile,
  roadmaps: LearningRoadmap[],
): Promise<LokProgression> {
  const path = `users/${uid}/lokState/progression`;
  try {
    const ref = doc(db, 'users', uid, 'lokState', 'progression');
    const snap = await getDoc(ref);

    if (!snap.exists()) {
      const base: LokProgression = {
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
      const evaluated = evaluateLokUnlocks(base, profile, roadmaps);
      await setDoc(ref, {
        ...evaluated,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return evaluated;
    }

    const existing = snap.data() as LokProgression;
    const evaluated = evaluateLokUnlocks(existing, profile, roadmaps);
    const changed =
      evaluated.evolutionStage !== existing.evolutionStage ||
      evaluated.unlockedPowers.length !== existing.unlockedPowers.length ||
      evaluated.unlockedCompanions.length !== existing.unlockedCompanions.length ||
      evaluated.completedConstellations.length !== existing.completedConstellations.length ||
      evaluated.illuminatedStars.length !== existing.illuminatedStars.length;

    if (changed) {
      await updateLokProgression(uid, evaluated);
    }

    return evaluated;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateLokProgression(
  uid: string,
  nextState: LokProgression,
): Promise<LokProgression> {
  const path = `users/${uid}/lokState/progression`;
  try {
    const cleanPayload = {
      evolutionStage: nextState.evolutionStage,
      unlockedPowers: nextState.unlockedPowers.slice(0, 12),
      unlockedCompanions: nextState.unlockedCompanions.slice(0, 12),
      activeCompanion: nextState.activeCompanion.slice(0, 60) as CompanionId,
      activeOutfit: nextState.activeOutfit.slice(0, 80),
      completedConstellations: nextState.completedConstellations.slice(0, 50).map((s) => s.slice(0, 115)),
      defeatedBosses: nextState.defeatedBosses.slice(0, 30).map((s) => s.slice(0, 115)),
      illuminatedStars: nextState.illuminatedStars.slice(0, 250).map((s) => s.slice(0, 115)),
      college: (nextState.college || '').slice(0, 160),
      friends: nextState.friends.slice(0, 100).map((s) => s.slice(0, 115)),
      dailyQuestsCompleted: Math.max(0, Math.min(10000, Math.round(nextState.dailyQuestsCompleted))),
      weeklyQuestsCompleted: Math.max(0, Math.min(10000, Math.round(nextState.weeklyQuestsCompleted))),
      updatedAt: serverTimestamp(),
    };
    await updateDoc(doc(db, 'users', uid, 'lokState', 'progression'), cleanPayload);
    return { ...nextState, ...cleanPayload };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function computeAchievementScore(
  profile: UserProfile,
  lok: LokProgression,
): number {
  return Math.max(
    0,
    Math.round(
      profile.xp +
        lok.completedConstellations.length * 400 +
        lok.defeatedBosses.length * 350 +
        lok.illuminatedStars.length * 50 +
        profile.streak * 30,
    ),
  );
}

export async function syncLeaderboardEntry(
  profile: UserProfile,
  lok: LokProgression,
): Promise<LeaderboardEntry> {
  const path = `leaderboard/${profile.uid}`;
  try {
    const ref = doc(db, 'leaderboard', profile.uid);
    const snap = await getDoc(ref);
    const entry: LeaderboardEntry = {
      uid: profile.uid,
      displayName: (profile.displayName || 'Cosmic Explorer').slice(0, 120),
      college: (lok.college || '').slice(0, 160),
      xp: Math.max(0, Math.round(profile.xp)),
      level: Math.max(1, Math.round(profile.level)),
      evolutionStage: lok.evolutionStage,
      constellationsCount: lok.completedConstellations.length,
      bossesDefeated: lok.defeatedBosses.length,
      streak: Math.max(0, Math.round(profile.streak)),
      achievementScore: computeAchievementScore(profile, lok),
    };

    if (snap.exists()) {
      const { uid: _omitUid, ...updateFields } = entry;
      await updateDoc(ref, {
        ...updateFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...entry,
        updatedAt: serverTimestamp(),
      });
    }
    return entry;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listGlobalLeaderboard(maxEntries = 50): Promise<LeaderboardEntry[]> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, 'leaderboard'),
      where('achievementScore', '>=', 0),
      limit(Math.max(1, Math.min(100, maxEntries))),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as LeaderboardEntry)
      .sort((a, b) => b.achievementScore - a.achievementScore);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function getCurrentWeekKey(): string {
  const now = new Date();
  const jan1 = new Date(now.getFullYear(), 0, 1);
  const week = Math.ceil(((now.getTime() - jan1.getTime()) / 86400000 + jan1.getDay() + 1) / 7);
  return `${now.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

export async function listTeamChallenges(): Promise<TeamChallenge[]> {
  const path = 'teamChallenges';
  try {
    const q = query(
      collection(db, 'teamChallenges'),
      where('targetAchievements', '>=', 1),
      limit(25),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as TeamChallenge) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createTeamChallenge(
  uid: string,
  creatorName: string,
  title: string,
  domain: string,
  targetAchievements = 12,
): Promise<TeamChallenge> {
  const challengeId = sanitizeId(`tc-${Date.now()}-${uid.slice(0, 6)}`);
  const path = `teamChallenges/${challengeId}`;
  try {
    const payload = {
      title: title.slice(0, 160),
      domain: domain.slice(0, 100),
      weekKey: getCurrentWeekKey(),
      targetAchievements: Math.max(1, Math.min(1000, Math.round(targetAchievements))),
      currentProgress: 1,
      memberUids: [uid],
      memberNames: [creatorName.slice(0, 110)],
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'teamChallenges', challengeId), payload);
    return { id: challengeId, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function joinTeamChallenge(
  challenge: TeamChallenge,
  uid: string,
  memberName: string,
): Promise<TeamChallenge> {
  if (!challenge.id) throw new Error('Challenge ID missing');
  const path = `teamChallenges/${challenge.id}`;
  try {
    if (challenge.memberUids.includes(uid)) return challenge;
    const nextUids = [...challenge.memberUids, uid].slice(0, 30);
    const nextNames = [...challenge.memberNames, memberName.slice(0, 110)].slice(0, 30);
    await updateDoc(doc(db, 'teamChallenges', challenge.id), {
      memberUids: nextUids,
      memberNames: nextNames,
      updatedAt: serverTimestamp(),
    });
    return { ...challenge, memberUids: nextUids, memberNames: nextNames };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function incrementTeamChallengesForUser(uid: string, delta = 1): Promise<void> {
  try {
    const challenges = await listTeamChallenges();
    const joined = challenges.filter((c) => c.id && c.memberUids.includes(uid) && c.currentProgress < c.targetAchievements);
    await Promise.all(
      joined.slice(0, 5).map((c) =>
        updateDoc(doc(db, 'teamChallenges', c.id!), {
          currentProgress: Math.min(c.targetAchievements, c.currentProgress + delta),
          updatedAt: serverTimestamp(),
        }),
      ),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'teamChallenges');
  }
}

// --- Phase 3: Persistent Assessments & XP Transaction Ledger ---

export async function saveAssessmentRecord(
  uid: string,
  record: Omit<AssessmentRecord, 'id' | 'uid' | 'createdAt' | 'updatedAt'>,
): Promise<AssessmentRecord> {
  const assessmentId = sanitizeId(`asmt-${record.moduleId || record.topic.toLowerCase()}-${Date.now()}`);
  const path = `users/${uid}/assessments/${assessmentId}`;
  try {
    const safeType: AssessmentRecord['assessmentType'] =
      record.assessmentType === 'diagnostic' ||
      record.assessmentType === 'module_quiz' ||
      record.assessmentType === 'boss_battle' ||
      record.assessmentType === 'reassessment'
        ? record.assessmentType
        : 'diagnostic';

    const payload = {
      uid,
      roadmapId: (record.roadmapId || '').slice(0, 128),
      moduleId: (record.moduleId || '').slice(0, 128),
      topic: (record.topic || 'General Competency').slice(0, 160),
      assessmentType: safeType,
      score: Math.max(0, Math.min(100, Math.round(record.score))),
      totalQuestions: Math.max(1, Math.min(50, Math.round(record.totalQuestions))),
      correctCount: Math.max(0, Math.min(50, Math.round(record.correctCount))),
      passed: Boolean(record.passed),
      weakTopics: (record.weakTopics ?? []).slice(0, 20).map((s) => s.slice(0, 115)),
      mistakes: (record.mistakes ?? []).slice(0, 20).map((s) => s.slice(0, 115)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', uid, 'assessments', assessmentId), payload);
    return { id: assessmentId, ...payload, createdAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listAssessmentRecords(uid: string): Promise<AssessmentRecord[]> {
  const path = `users/${uid}/assessments`;
  try {
    const q = query(collection(db, 'users', uid, 'assessments'), where('uid', '==', uid), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as AssessmentRecord) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function recordXpTransaction(
  uid: string,
  tx: Omit<XpTransaction, 'id' | 'uid' | 'createdAt'>,
): Promise<XpTransaction | null> {
  if (!tx.amount || tx.amount <= 0) return null;
  const txId = sanitizeId(`xp-${tx.source}-${Date.now()}-${Math.floor(Math.random() * 1000)}`);
  const path = `users/${uid}/xpTransactions/${txId}`;
  try {
    const safeSource: XpTransaction['source'] =
      tx.source === 'discovery' ||
      tx.source === 'feasibility' ||
      tx.source === 'roadmap' ||
      tx.source === 'module' ||
      tx.source === 'assessment' ||
      tx.source === 'course' ||
      tx.source === 'task' ||
      tx.source === 'quest' ||
      tx.source === 'boss'
        ? tx.source
        : 'module';

    const payload = {
      uid,
      source: safeSource,
      amount: Math.max(1, Math.min(10000, Math.round(tx.amount))),
      description: (tx.description || 'Learning milestone completed').slice(0, 180),
      roadmapId: (tx.roadmapId || '').slice(0, 128),
      createdAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', uid, 'xpTransactions', txId), payload);
    return { id: txId, ...payload, createdAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listXpTransactions(uid: string): Promise<XpTransaction[]> {
  const path = `users/${uid}/xpTransactions`;
  try {
    const q = query(collection(db, 'users', uid, 'xpTransactions'), where('uid', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as XpTransaction) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}


