export type AppMode = 'learning' | 'adventure';

export type WorkspaceSection =
  | 'dashboard'
  | 'discovery'
  | 'feasibility'
  | 'roadmaps'
  | 'courses'
  | 'timetable'
  | 'mentor'
  | 'analytics'
  | 'profile';

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  xp: number;
  streak: number;
  lastActiveDate: string;
  level: number;
  achievements: string[];
  onboardingCompleted: boolean;
  preferredMode: AppMode;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DiscoveryProfile {
  id?: string;
  uid: string;
  educationalBackground: string;
  degree: string;
  specialization: string;
  academicYear: string;
  existingSkills: string[];
  interests: string[];
  favouriteSubjects: string[];
  careerAmbitions: string;
  targetSkills: string[];
  previousCourses: string[];
  learningPreferences: string;
  dailyHours: number;
  commitments: string;
  targetDeadline: string;
  conversationSummary: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DiscoveryMessage {
  role: 'assistant' | 'user';
  text: string;
  choices?: string[];
  scenarioLabel?: string;
}

export interface DiscoveryTurnResponse {
  reply: string;
  scenarioLabel: string;
  choices: string[];
  allowFreeText: boolean;
  extractedProfile: Partial<DiscoveryProfile>;
  completeness: number;
  readyForAnalysis: boolean;
  suggestedTargets: string[];
}

export interface CareerApplication {
  field: string;
  roleTitle: string;
  description: string;
  bridgeReason: string;
}

export interface PrerequisiteGap {
  skill: string;
  priority: 'mandatory' | 'recommended' | 'optional';
  reason: string;
  estimatedHours: number;
}

export interface FeasibilityAnalysis {
  id?: string;
  uid: string;
  targetSkill: string;
  fitLevel: 'Strong Alignment' | 'High-Potential Pivot' | 'Cross-Disciplinary Advantage';
  suitabilitySummary: string;
  transferableSkills: string[];
  careerApplications: CareerApplication[];
  missingPrerequisites: PrerequisiteGap[];
  estimatedWeeks: number;
  estimatedHours: number;
  alternativeRecommendations: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RoadmapModule {
  id: string;
  title: string;
  description: string;
  dependencyType: 'mandatory' | 'recommended' | 'optional' | 'parallel';
  prerequisites: string[];
  subskills: string[];
  exercises: string[];
  projectIdea: string;
  assessmentTopic: string;
  estimatedHours: number;
  status: 'locked' | 'available' | 'in_progress' | 'completed' | 'skipped';
  xpReward: number;
}

export interface RoadmapPhase {
  id: string;
  name: 'Foundations' | 'Intermediate' | 'Advanced' | 'Capstone & Deployment';
  order: number;
  modules: RoadmapModule[];
}

export interface CertificationRecommendation {
  title: string;
  provider: string;
  officialUrl: string;
  costNote: string;
  level: string;
}

export interface LearningRoadmap {
  id?: string;
  uid: string;
  title: string;
  targetSkill: string;
  summary: string;
  status: 'active' | 'completed' | 'paused';
  progressPercent: number;
  phases: RoadmapPhase[];
  certifications: CertificationRecommendation[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CourseCatalogItem {
  courseId: string;
  title: string;
  provider: string;
  officialUrl: string;
  isFree: boolean;
  priceInfo: string;
  duration: string;
  difficulty: string;
  hasCertificate: boolean;
  prerequisites: string[];
  skills: string[];
  description: string;
  verifiedSource?: boolean;
}

export type EnrollmentStatus = 'interested' | 'enrolled' | 'in_progress' | 'completed';

export interface CourseEnrollment {
  id?: string;
  uid: string;
  courseId: string;
  title: string;
  provider: string;
  officialUrl: string;
  isFree: boolean;
  priceInfo: string;
  duration: string;
  difficulty: string;
  hasCertificate: boolean;
  prerequisites: string[];
  status: EnrollmentStatus;
  roadmapId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ScheduleTask {
  id?: string;
  uid: string;
  title: string;
  taskType: 'study' | 'revision' | 'project' | 'break' | 'assessment' | 'deadline';
  date: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  roadmapId: string;
  moduleId: string;
  status: 'pending' | 'completed' | 'rescheduled';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DiagnosticQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  moduleTitle?: string;
}

export interface QuestProgress {
  id?: string;
  uid: string;
  title: string;
  skillGalaxy: string;
  moduleId: string;
  xpReward: number;
  status: 'available' | 'completed';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type EvolutionStageId =
  | 'ANVESHAK'
  | 'SADHAK'
  | 'YODDHA'
  | 'DHANURDHAR'
  | 'ARJUN';

export type PowerId =
  | 'Drishti'
  | 'Astra'
  | 'Kavach'
  | 'Tejas'
  | 'Smriti'
  | 'Garuda Gati';

export type CompanionId =
  | 'Garuda'
  | 'Airavata'
  | 'Phoenix'
  | 'Pegasus'
  | 'Hamsa'
  | 'Celestial Dragon';

export type GatekeeperExpression =
  | 'idle'
  | 'walking'
  | 'greeting'
  | 'waving'
  | 'talking'
  | 'listening'
  | 'thinking'
  | 'laughing'
  | 'celebrating'
  | 'encouraging';

export interface LokProgression {
  uid: string;
  evolutionStage: EvolutionStageId;
  unlockedPowers: PowerId[];
  unlockedCompanions: CompanionId[];
  activeCompanion: CompanionId;
  activeOutfit: string;
  completedConstellations: string[];
  defeatedBosses: string[];
  illuminatedStars: string[];
  college: string;
  friends: string[];
  dailyQuestsCompleted: number;
  weeklyQuestsCompleted: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  college: string;
  xp: number;
  level: number;
  evolutionStage: EvolutionStageId;
  constellationsCount: number;
  bossesDefeated: number;
  streak: number;
  achievementScore: number;
  updatedAt?: unknown;
}

export interface TeamChallenge {
  id?: string;
  title: string;
  domain: string;
  weekKey: string;
  targetAchievements: number;
  currentProgress: number;
  memberUids: string[];
  memberNames: string[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BossQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  hint: string;
}

export interface BossBattleDefinition {
  id: string;
  name: string;
  domain: 'Programming' | 'Mathematics' | 'Cybersecurity' | 'AI' | 'Logical Reasoning';
  title: string;
  hp: number;
  xpReward: number;
  unlockPower?: PowerId;
  unlockCompanion?: CompanionId;
}

export interface AssessmentRecord {
  id?: string;
  uid: string;
  roadmapId: string;
  moduleId: string;
  topic: string;
  assessmentType: 'diagnostic' | 'module_quiz' | 'boss_battle' | 'reassessment';
  score: number;
  totalQuestions: number;
  correctCount: number;
  passed: boolean;
  weakTopics: string[];
  mistakes: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface XpTransaction {
  id?: string;
  uid: string;
  source: 'discovery' | 'feasibility' | 'roadmap' | 'module' | 'assessment' | 'course' | 'task' | 'quest' | 'boss';
  amount: number;
  description: string;
  roadmapId: string;
  createdAt?: unknown;
}

export interface MentorSuggestedAction {
  label: string;
  targetSection: WorkspaceSection;
}

export interface MentorResponse {
  reply: string;
  category: 'concept' | 'career' | 'prerequisite' | 'course' | 'project' | 'schedule' | 'progress' | 'next_step';
  suggestedActions: MentorSuggestedAction[];
  recommendedTopics: string[];
  followUpQuestions: string[];
}

export interface AdaptiveTimetableSlot {
  title: string;
  taskType: 'study' | 'revision' | 'project' | 'assessment';
  durationMinutes: number;
  suggestedTime: string;
  dayOffset: number;
  rationale: string;
}

export interface AdaptiveAnalysisResult {
  status: 'struggling' | 'on_track' | 'excelling';
  headline: string;
  identifiedGaps: string[];
  simplifiedExplanation: string;
  practiceExercises: Array<{ title: string; prompt: string; focusTopic: string }>;
  remedialTopics: string[];
  recommendedTimetableAdjustments: AdaptiveTimetableSlot[];
  advancedRecommendations: string[];
  projectChallenges: Array<{ title: string; description: string; targetSkill: string }>;
  skippableModuleIds: string[];
  reassessmentTopic: string;
}

export interface CourseSuitabilityItem {
  courseId: string;
  whySuitable: string;
  bestFor: string;
  fitTag: 'Best Free Fit' | 'Certification Path' | 'Beginner Friendly' | 'Deep Dive';
}

export interface CourseSuitabilityResult {
  summary: string;
  items: CourseSuitabilityItem[];
}


