import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { terminate } from 'firebase/firestore';
import { validateAndNormalizeRoadmap } from '../server/skillGraph.ts';
import { buildCosmicUniverse } from '../src/components/nakshlok/cosmicHierarchy.ts';
import { computeEvolutionStage, evaluateLokUnlocks } from '../src/lib/firestoreService.ts';
import { db } from '../src/lib/firebase.ts';
import type { LearningRoadmap, LokProgression, UserProfile } from '../src/types/naksh.ts';

after(async () => {
  await terminate(db).catch(() => undefined);
});

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} on ${path}: ${text}`);
  }
  return JSON.parse(text) as T;
}

test('Deterministic skill graph, 3D cosmic mapping, star illumination, and evolution progression', () => {
  const normalized = validateAndNormalizeRoadmap(
    'MERN Stack',
    [
      {
        id: 'p1',
        name: 'Foundations',
        order: 1,
        modules: [
          {
            id: 'm1',
            title: 'JavaScript Foundations & ES6+',
            description: 'Core JS',
            dependencyType: 'mandatory',
            prerequisites: [],
            subskills: ['Closures', 'Promises', 'Async/Await'],
            exercises: ['Async retry helper'],
            projectIdea: 'Task tracker',
            assessmentTopic: 'JavaScript ES6',
            estimatedHours: 16,
            status: 'available',
            xpReward: 150,
          },
          {
            id: 'm-bad',
            title: 'Advanced Java Spring Boot',
            description: 'Irrelevant',
            dependencyType: 'mandatory',
            prerequisites: [],
            subskills: ['Beans'],
            exercises: ['Bean demo'],
            projectIdea: 'Spring app',
            assessmentTopic: 'Java',
            estimatedHours: 20,
            status: 'available',
            xpReward: 150,
          },
        ],
      },
    ],
    ['JavaScript Foundations'],
  );

  assert.equal(normalized.length, 1);
  assert.equal(normalized[0].modules.length, 1, 'Should strip irrelevant Java prerequisite from MERN');
  assert.equal(normalized[0].modules[0].status, 'skipped', 'Known skill should be skipped automatically');

  const aanyaRoadmaps: LearningRoadmap[] = [
    {
      id: 'rm-robotics',
      uid: 'aanya-1',
      title: 'Robotics & Embedded Intelligence',
      targetSkill: 'Robotics & Automation',
      summary: 'Connecting Mechanical Engineering with ROS 2 and Control.',
      status: 'completed',
      progressPercent: 100,
      certifications: [],
      phases: [
        {
          id: 'ph-1',
          name: 'Foundations',
          order: 1,
          modules: [
            {
              id: 'mod-python-ctrl',
              title: 'Python & C++ Control Loops',
              description: 'Embedded programming foundations',
              dependencyType: 'mandatory',
              prerequisites: [],
              subskills: ['Pointers', 'PID Loops', 'Serial I/O'],
              exercises: ['PID controller simulation'],
              projectIdea: '2-Wheel Balance Sim',
              assessmentTopic: 'PID Control',
              estimatedHours: 14,
              status: 'completed',
              xpReward: 200,
            },
          ],
        },
      ],
    },
    {
      id: 'rm-ai',
      uid: 'aanya-1',
      title: 'Applied AI for Engineers',
      targetSkill: 'Artificial Intelligence & Machine Learning',
      summary: 'ML models for perception and simulation.',
      status: 'active',
      progressPercent: 50,
      certifications: [],
      phases: [
        {
          id: 'ph-ai-1',
          name: 'Foundations',
          order: 1,
          modules: [
            {
              id: 'mod-linalg',
              title: 'Linear Algebra & Matrices',
              description: 'Matrix transforms for AI and robotics',
              dependencyType: 'mandatory',
              prerequisites: [],
              subskills: ['Vectors', 'Eigenvalues'],
              exercises: ['Rotation matrix script'],
              projectIdea: '3D Frame Visualizer',
              assessmentTopic: 'Matrix Transformations',
              estimatedHours: 12,
              status: 'available',
              xpReward: 150,
            },
          ],
        },
      ],
    },
  ];

  const userProfile: UserProfile = {
    uid: 'aanya-1',
    displayName: 'Aanya',
    xp: 1500,
    streak: 5,
    lastActiveDate: new Date().toISOString().slice(0, 10),
    level: 4,
    achievements: ['Star Chart Architect'],
    onboardingCompleted: true,
    preferredMode: 'adventure',
  };

  const baseLok: LokProgression = {
    uid: 'aanya-1',
    evolutionStage: 'ANVESHAK',
    unlockedPowers: ['Drishti'],
    unlockedCompanions: ['Hamsa'],
    activeCompanion: 'Hamsa',
    activeOutfit: 'Explorer Tunic',
    completedConstellations: [],
    defeatedBosses: [],
    illuminatedStars: [],
    college: 'Mechanical Engineering Dept',
    friends: [],
    dailyQuestsCompleted: 1,
    weeklyQuestsCompleted: 0,
  };

  const evolvedLok = evaluateLokUnlocks(baseLok, userProfile, aanyaRoadmaps);
  assert.equal(computeEvolutionStage(1500, 1, 0), 'YODDHA');
  assert.equal(evolvedLok.evolutionStage, 'YODDHA');
  assert.ok(evolvedLok.illuminatedStars.includes('rm-robotics::mod-python-ctrl'));
  assert.ok(evolvedLok.completedConstellations.includes('Robotics & Automation'));
  assert.ok(evolvedLok.unlockedPowers.includes('Tejas'));
  assert.ok(evolvedLok.unlockedCompanions.includes('Airavata'));

  const universe = buildCosmicUniverse(aanyaRoadmaps, evolvedLok);
  assert.equal(universe.galaxies.length, 2, 'Should create separate Robotics and AI galaxies');
  assert.equal(universe.totalStarsIlluminated, 1);
  assert.equal(universe.totalConstellations, 1);
});

test('Complete 17-step live E2E user journey for Aanya (MechE 2nd year)', async () => {
  const healthRes = await fetch(`${BASE_URL}/api/health`);
  assert.equal(healthRes.status, 200);
  const health = (await healthRes.json()) as { status: string };
  assert.equal(health.status, 'ok');

  // 1. Bal Hanuman Gatekeeper Welcome
  const gatekeeper = await postJson<{ reply: string; expression: string; suggestedReplies: string[] }>(
    '/api/ai/gatekeeper',
    {
      learnerName: 'Aanya',
      evolutionStage: 'ANVESHAK',
      xp: 100,
      streak: 1,
      roadmapsCount: 0,
      completedStars: 0,
      messages: [{ role: 'user', text: 'Hello Bal Hanuman! I just arrived in Naksh Lok.' }],
    },
  );
  assert.ok(gatekeeper.reply.length > 10);
  assert.ok(Array.isArray(gatekeeper.suggestedReplies) && gatekeeper.suggestedReplies.length > 0);

  // 2 & 3. Interactive Discovery understanding Aanya's background & constraints
  const discovery = await postJson<{
    reply: string;
    extractedProfile: Record<string, unknown>;
    suggestedTargets: string[];
    completeness: number;
  }>('/api/ai/discovery-turn', {
    messages: [
      {
        role: 'user',
        text: 'Hi! I am Aanya, a second-year Mechanical Engineering student. I know basic mathematics, basic physics, and introductory programming. I am deeply interested in coding, robotics, and artificial intelligence. I can study 1.5 hours on weekdays after college and 3 hours on weekends.',
      },
    ],
    currentProfile: {},
  });
  assert.ok(discovery.reply.length > 15);
  assert.ok(Array.isArray(discovery.suggestedTargets) && discovery.suggestedTargets.length >= 2);

  const aanyaProfile = {
    educationalBackground: 'Undergraduate Engineering',
    degree: 'B.Tech Mechanical Engineering',
    specialization: 'Robotics & Automation',
    academicYear: 'Second Year',
    existingSkills: ['Basic Mathematics', 'Basic Physics', 'Introductory Programming'],
    interests: ['Coding', 'Robotics', 'Artificial Intelligence'],
    favouriteSubjects: ['Mechanics', 'Physics', 'Programming'],
    careerAmbitions: 'Build autonomous robotic systems powered by AI',
    targetSkills: ['Robotics & Embedded Systems', 'AI & Machine Learning'],
    previousCourses: ['Intro to Programming'],
    learningPreferences: 'Hands-on projects and simulations',
    dailyHours: 1.5,
    commitments: '1.5 hours available weekdays after college; 3 hours available on weekends',
    targetDeadline: '4 months',
  };

  // 4 & 5 & 6. Feasibility Analysis explaining how coding benefits Mechanical Engineering + alternatives
  const feasibility = await postJson<{
    fitLevel: string;
    suitabilitySummary: string;
    careerApplications: Array<{ field: string; roleTitle: string; bridgeReason: string }>;
    alternativeRecommendations: string[];
  }>('/api/ai/feasibility', {
    profile: aanyaProfile,
    targetSkill: 'Coding & Artificial Intelligence for Mechanical Engineering',
  });
  assert.ok(feasibility.suitabilitySummary.length > 30);
  assert.ok(feasibility.careerApplications.length >= 1);
  assert.ok(feasibility.alternativeRecommendations.length >= 1);

  // 7 & 8. Path selection -> Dependency-aware Roadmap generation
  const roadmap = await postJson<{
    title: string;
    targetSkill: string;
    phases: LearningRoadmap['phases'];
    certifications: Array<{ title: string; officialUrl: string }>;
  }>('/api/ai/generate-roadmap', {
    profile: aanyaProfile,
    targetSkill: 'Robotics & Embedded Systems',
    skipTopics: ['Introductory Programming'],
  });
  assert.ok(roadmap.phases.length >= 2);
  assert.ok(roadmap.phases.some((p) => p.modules.length > 0));
  assert.ok(roadmap.certifications.length >= 1);

  // 9. Real courses & certifications + Smart suitability + URL verification
  const courseResp = await postJson<{
    courses: Array<{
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
    }>;
  }>('/api/ai/discover-courses', {
    query: 'Robotics Python',
    provider: 'All',
    useWebGrounding: false,
  });
  assert.ok(courseResp.courses.length >= 2);

  const suitability = await postJson<{
    summary: string;
    items: Array<{ courseId: string; whySuitable: string; fitTag: string }>;
  }>('/api/ai/course-suitability', {
    discoveryProfile: aanyaProfile,
    targetSkill: 'Robotics & Python',
    courses: courseResp.courses.slice(0, 4),
  });
  assert.ok(suitability.summary.length > 15);
  assert.ok(suitability.items.length >= 1);

  const urlCheck = await postJson<{ officialProvider: boolean; reachable: boolean }>(
    '/api/courses/verify-url',
    { url: courseResp.courses[0].officialUrl },
  );
  assert.equal(urlCheck.officialProvider, true);

  // 10. Realistic Timetable generation respecting 1.5h weekday / 3h weekend
  const firstMod = roadmap.phases[0].modules[0];
  const timetable = await postJson<{ tasks: Array<{ title: string; date: string; durationMinutes: number }> }>(
    '/api/ai/generate-timetable',
    {
      dailyHours: 1.5,
      commitments: '1.5 hours weekdays after college; 3 hours weekends',
      targetDeadline: '4 months',
      startDate: new Date().toISOString().slice(0, 10),
      roadmaps: [
        {
          id: 'rm-aanya-rob',
          title: roadmap.title,
          modules: [{ id: firstMod.id, title: firstMod.title, status: firstMod.status, estimatedHours: firstMod.estimatedHours }],
        },
      ],
    },
  );
  assert.ok(timetable.tasks.length >= 4);

  // 11 & 12. Personalized Galaxy + Module Quiz Assessment
  const quiz = await postJson<{ questions: Array<{ id: string; question: string; options: string[]; correctIndex: number }> }>(
    '/api/ai/diagnostic-quiz',
    {
      skillTopic: 'Robotics & Embedded Systems',
      moduleTitle: firstMod.title,
    },
  );
  assert.ok(quiz.questions.length >= 3);

  // 17. Adaptive Learning after a weak assessment score (25%) + Personal Mentor check
  const adaptive = await postJson<{
    status: string;
    identifiedGaps: string[];
    simplifiedExplanation: string;
    practiceExercises: Array<{ title: string }>;
    recommendedTimetableAdjustments: Array<{ title: string; durationMinutes: number }>;
  }>('/api/ai/adaptive-analysis', {
    discoveryProfile: aanyaProfile,
    roadmaps: [
      {
        id: 'rm-aanya-rob',
        title: roadmap.title,
        targetSkill: roadmap.targetSkill,
        progressPercent: 20,
        modules: roadmap.phases.flatMap((p) =>
          p.modules.map((m) => ({
            id: m.id,
            title: m.title,
            status: m.status,
            estimatedHours: m.estimatedHours,
            assessmentTopic: m.assessmentTopic,
          })),
        ),
      },
    ],
    assessments: [
      {
        topic: 'Kinematics & Coordinate Frames',
        score: 25,
        passed: false,
        weakTopics: ['Homogeneous Transformation Matrices', 'Inverse Kinematics'],
        mistakes: ['Reversed rotation-translation multiplication order'],
        assessmentType: 'module_quiz',
      },
    ],
    enrollmentsCount: 1,
  });
  assert.equal(adaptive.status, 'struggling');
  assert.ok(adaptive.identifiedGaps.length >= 1);
  assert.ok(adaptive.simplifiedExplanation.length > 20);
  assert.ok(adaptive.practiceExercises.length >= 1);
  assert.ok(adaptive.recommendedTimetableAdjustments.length >= 1);

  const mentor = await postJson<{
    reply: string;
    category: string;
    suggestedActions: Array<{ label: string; targetSection: string }>;
  }>('/api/ai/mentor', {
    learnerName: 'Aanya',
    xp: 450,
    level: 1,
    streak: 2,
    discoveryProfile: aanyaProfile,
    roadmaps: [
      {
        id: 'rm-aanya-rob',
        title: roadmap.title,
        targetSkill: roadmap.targetSkill,
        progressPercent: 20,
        completedModules: [],
        activeModules: [firstMod.title],
        lockedModules: [],
      },
    ],
    enrollments: [{ title: courseResp.courses[0].title, provider: courseResp.courses[0].provider, status: 'in_progress' }],
    assessments: [
      {
        topic: 'Kinematics & Coordinate Frames',
        score: 25,
        passed: false,
        weakTopics: ['Homogeneous Transformation Matrices'],
        mistakes: ['Reversed rotation-translation multiplication order'],
        assessmentType: 'module_quiz',
      },
    ],
    tasksSummary: { total: timetable.tasks.length, completed: 2, pendingTitles: timetable.tasks.slice(0, 3).map((t) => t.title) },
    messages: [
      {
        role: 'user',
        text: 'I scored 25% on Kinematics & Coordinate Frames. How does this connect to Mechanical Engineering and how should I adjust my 1.5h weekday schedule?',
      },
    ],
  });
  assert.ok(mentor.reply.length > 40);
  assert.ok(mentor.suggestedActions.length >= 1);
});
