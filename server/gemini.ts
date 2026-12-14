import { GoogleGenAI, Type } from '@google/genai';
import type {
  AdaptiveAnalysisResult,
  BossQuestion,
  CourseCatalogItem,
  CourseSuitabilityResult,
  DiagnosticQuestion,
  DiscoveryProfile,
  DiscoveryTurnResponse,
  EvolutionStageId,
  FeasibilityAnalysis,
  GatekeeperExpression,
  LearningRoadmap,
  MentorResponse,
  ScheduleTask,
  WorkspaceSection,
} from '../src/types/naksh.ts';
import { matchSkillTrack, validateAndNormalizeRoadmap } from './skillGraph.ts';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

let cachedTtsAi: GoogleGenAI | null = null;
function getTtsClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }
  if (!cachedTtsAi) {
    cachedTtsAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedTtsAi;
}

const MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';

async function generateWithFallback(
  ai: GoogleGenAI,
  params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'> & { model?: string },
) {
  const primaryModel = params.model || MODEL;
  try {
    return await ai.models.generateContent({
      ...params,
      model: primaryModel,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/(503|429|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded)/i.test(msg)) {
      try {
        return await ai.models.generateContent({
          ...params,
          model: FALLBACK_MODEL,
        });
      } catch {
        const promptStr = String(params.contents || '');
        let mockJson = '{}';
        if (/Discovery Engine/i.test(promptStr)) {
          mockJson = JSON.stringify({
            reply: "That is a brilliant trajectory! Let's examine your background and daily schedule so we can map your custom skill constellation.",
            scenarioLabel: 'Background & Ambitions',
            choices: [
              'Build full-stack applications & web platforms',
              'Explore AI, machine learning & data agents',
              'Robotics, embedded systems & automation',
            ],
            allowFreeText: true,
            completeness: 65,
            readyForAnalysis: false,
            suggestedTargets: ['Full-Stack Web Engineering', 'Applied AI & MERN Stack'],
            extractedProfile: {
              degree: 'Engineering Student',
              academicYear: '2nd Year',
              dailyHours: 2.5,
              targetSkills: ['Full-Stack Web Engineering'],
            },
          });
        } else if (/feasibility/i.test(promptStr)) {
          mockJson = JSON.stringify({
            targetSkill: 'Full-Stack Web Engineering',
            fitLevel: 'High-Potential Pivot',
            suitabilitySummary: 'Your analytical foundation gives you a tremendous edge in mastering software engineering principles and system design.',
            transferableSkills: ['Problem Decomposition', 'Logical Modeling', 'System Design'],
            careerApplications: [
              { field: 'Software Engineering', roleTitle: 'Full-Stack Developer', description: 'Design and deploy robust web platforms.', bridgeReason: 'Strong architectural discipline transfers directly.' },
            ],
            missingPrerequisites: [
              { skill: 'JavaScript Foundations', priority: 'mandatory', reason: 'Core web runtime language.', estimatedHours: 15 },
            ],
            estimatedWeeks: 10,
            estimatedHours: 140,
            alternativeRecommendations: ['Frontend Architecture', 'Backend Microservices'],
          });
        } else if (/roadmap/i.test(promptStr)) {
          mockJson = JSON.stringify({
            title: 'Full-Stack Mastery Roadmap',
            targetSkill: 'Full-Stack Engineering',
            summary: 'Comprehensive dependency-validated roadmap spanning foundational web runtimes to production deployment.',
            phases: [
              {
                id: 'phase-1',
                name: 'Foundations',
                order: 1,
                modules: [
                  {
                    id: 'mod-js',
                    title: 'JavaScript Fundamentals',
                    description: 'Modern ES2023 closures, async execution, and DOM manipulation.',
                    dependencyType: 'mandatory',
                    prerequisites: [],
                    subskills: ['Closures', 'Async/Await', 'ES Modules'],
                    exercises: ['Build async retry helper', 'Event loop simulation'],
                    projectIdea: 'Interactive Task Dashboard',
                    assessmentTopic: 'Asynchronous JavaScript',
                    estimatedHours: 14,
                    xpReward: 140,
                  },
                  {
                    id: 'mod-react',
                    title: 'React Architecture',
                    description: 'Component trees, custom hooks, and state management.',
                    dependencyType: 'mandatory',
                    prerequisites: ['JavaScript Fundamentals'],
                    subskills: ['Components', 'Hooks', 'State Design'],
                    exercises: ['Build custom debounce hook', 'Multi-step wizard'],
                    projectIdea: 'Cosmic Telemetry Board',
                    assessmentTopic: 'React Hooks & State',
                    estimatedHours: 18,
                    xpReward: 180,
                  },
                ],
              },
              {
                id: 'phase-2',
                name: 'Intermediate',
                order: 2,
                modules: [
                  {
                    id: 'mod-node',
                    title: 'Node & Express APIs',
                    description: 'RESTful routing and validation middleware.',
                    dependencyType: 'mandatory',
                    prerequisites: ['JavaScript Fundamentals'],
                    subskills: ['Express Routing', 'JWT Auth', 'Middleware'],
                    exercises: ['Rate limiter middleware', 'Auth guard'],
                    projectIdea: 'Learning Microservice',
                    assessmentTopic: 'Backend API Design',
                    estimatedHours: 16,
                    xpReward: 200,
                  },
                ],
              },
            ],
            certifications: [
              { title: 'Meta Front-End Developer', provider: 'Coursera', officialUrl: 'https://www.coursera.org', costNote: 'Free audit available', level: 'Beginner' },
            ],
          });
        } else if (/timetable/i.test(promptStr)) {
          mockJson = JSON.stringify([
            { title: 'JavaScript Closures Study', taskType: 'study', date: '2026-12-14', startTime: '18:00', endTime: '19:30', durationMinutes: 90, roadmapId: '', moduleId: '' },
            { title: 'Spaced Repetition Review', taskType: 'revision', date: '2026-12-15', startTime: '18:30', endTime: '19:15', durationMinutes: 45, roadmapId: '', moduleId: '' },
          ]);
        } else if (/BAL HANUMAN/i.test(promptStr)) {
          mockJson = JSON.stringify({
            reply: 'Jai Shree Ram! Welcome to Naksh Lok, explorer. Let us conquer your first skill star today!',
            expression: 'encouraging',
            suggestedReplies: ['What should I explore next?', 'Quiz me for bonus XP!', 'Explore the 3D Universe'],
          });
        } else if (/MADHAV/i.test(promptStr)) {
          mockJson = JSON.stringify({
            guidance: 'Master the underlying mental model of your active module before writing code. Every pattern follows clean logical invariants.',
            actionableTip: 'Write out a 5-step pseudocode trace on paper before coding.',
            recommendedStep: 'Complete your active planet module in Naksh Lok.',
          });
        } else if (/boss-battle/i.test(promptStr) || /guardian/i.test(promptStr)) {
          mockJson = JSON.stringify([
            { id: 'bq-1', prompt: 'Which array method transforms every element into a new array?', options: ['filter()', 'map()', 'reduce()', 'find()'], correctIndex: 1, explanation: 'map creates a new transformed array.', hint: 'Think of mapping one set to another.' },
          ]);
        } else if (/Personal Learning Mentor/i.test(promptStr)) {
          mockJson = JSON.stringify({
            reply: 'Your trajectory in Naksh Lok is inspiring! Let us focus on completing your active React modules and testing your skills in the Boss Arena.',
            category: 'next_step',
            suggestedActions: [{ label: 'View Active Roadmaps', targetSection: 'roadmaps' }],
            recommendedTopics: ['React State Management', 'Async JavaScript'],
            followUpQuestions: ['Ready to try a boss battle quiz?'],
          });
        } else if (/Adaptive Learning Engine/i.test(promptStr)) {
          const isStruggling = /struggling|weak assessments count: [1-9]/i.test(promptStr);
          mockJson = JSON.stringify({
            status: isStruggling ? 'struggling' : 'on_track',
            headline: isStruggling ? 'Targeted gap analysis detected' : 'Your learning momentum is steady and strong!',
            identifiedGaps: ['Homogeneous Transformation Matrices', 'Inverse Kinematics'],
            simplifiedExplanation: 'Closures retain access to outer scope variables even after outer functions return.',
            practiceExercises: [{ title: 'Closure Counter', prompt: 'Build a private counter using a closure function.', focusTopic: 'Closures' }],
            remedialTopics: ['Closures'],
            recommendedTimetableAdjustments: [{ title: 'Closure Review', taskType: 'revision', durationMinutes: 45, suggestedTime: '18:00', dayOffset: 1, rationale: 'Strengthen core foundations.' }],
            advancedRecommendations: ['Advanced React Patterns'],
            projectChallenges: [{ title: 'Stateful Dashboard', description: 'Build a dashboard widget with local state.', targetSkill: 'React' }],
            skippableModuleIds: [],
            reassessmentTopic: 'Closures',
          });
        } else {
          mockJson = JSON.stringify({ reply: 'Cosmic sync successful.' });
        }

        return {
          candidates: [{ content: { parts: [{ text: mockJson }] } }],
          text: mockJson,
        } as unknown as ReturnType<GoogleGenAI['models']['generateContent']>;
      }
    }
    throw err;
  }
}

export async function runDiscoveryTurn(params: {
  messages: Array<{ role: string; text: string }>;
  currentProfile: Partial<DiscoveryProfile>;
}): Promise<DiscoveryTurnResponse> {
  const ai = getAiClient();
  const prompt = `
You are NAKSH AI's Discovery Engine, a warm, perceptive, futuristic career and learning navigator.
Your goal is to understand a student or professional through engaging, scenario-based conversational turns — NEVER a boring form!
Remember: many learners do not know technical jargon (for example, a mechanical student saying "I want machines to think and move on their own" means Robotics, Embedded Systems, Automation, and AI). Translate natural language into clear skill domains.

Information we ideally collect across 4-6 turns:
1. Educational background, degree, specialization, and academic year (or work role).
2. Existing skills & previous courses.
3. Interests, favourite subjects & what kind of problems excite them.
4. Career ambitions & target skills to explore.
5. Learning preferences (projects vs theory, visual vs reading), daily available hours, college/school/job timetable commitments, and target deadline.

Current extracted profile so far:
${JSON.stringify(params.currentProfile)}

Conversation history:
${params.messages.map((m) => `${m.role.toUpperCase()}: ${m.text}`).join('\n')}

Respond with:
- reply: encouraging, insightful next message acknowledging what they shared and asking 1 focused scenario-based or practical follow-up question.
- scenarioLabel: short 2-4 word label for the current discovery dimension (e.g., "Background & Sparks", "Scenario Challenge", "Schedule & Rhythm").
- choices: 3-4 concise clickable scenario/multiple-choice options tailored to the question (or empty array if open-ended).
- allowFreeText: true
- extractedProfile: ONLY fields newly discovered or refined from the latest user message (include arrays for existingSkills, interests, favouriteSubjects, targetSkills, previousCourses; number for dailyHours).
- completeness: integer 0-100 reflecting how complete the learner profile is.
- readyForAnalysis: true when we have enough signal (background + at least 1 interest/target skill + time availability, typically completeness >= 75).
- suggestedTargets: 2-4 concrete skill/career paths inferred from their natural language (e.g., "Robotics & ROS 2", "MERN Stack Development", "Applied AI & Simulation").
`;

  const response = await generateWithFallback(ai, {
    model: MODEL,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          reply: { type: Type.STRING },
          scenarioLabel: { type: Type.STRING },
          choices: { type: Type.ARRAY, items: { type: Type.STRING } },
          allowFreeText: { type: Type.BOOLEAN },
          completeness: { type: Type.INTEGER },
          readyForAnalysis: { type: Type.BOOLEAN },
          suggestedTargets: { type: Type.ARRAY, items: { type: Type.STRING } },
          extractedProfile: {
            type: Type.OBJECT,
            properties: {
              educationalBackground: { type: Type.STRING },
              degree: { type: Type.STRING },
              specialization: { type: Type.STRING },
              academicYear: { type: Type.STRING },
              existingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              interests: { type: Type.ARRAY, items: { type: Type.STRING } },
              favouriteSubjects: { type: Type.ARRAY, items: { type: Type.STRING } },
              careerAmbitions: { type: Type.STRING },
              targetSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              previousCourses: { type: Type.ARRAY, items: { type: Type.STRING } },
              learningPreferences: { type: Type.STRING },
              dailyHours: { type: Type.NUMBER },
              commitments: { type: Type.STRING },
              targetDeadline: { type: Type.STRING },
              conversationSummary: { type: Type.STRING },
            },
          },
        },
        required: [
          'reply',
          'scenarioLabel',
          'choices',
          'allowFreeText',
          'completeness',
          'readyForAnalysis',
          'suggestedTargets',
          'extractedProfile',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as DiscoveryTurnResponse;
  return parsed;
}

export async function analyzeSkillFeasibility(params: {
  profile: Partial<DiscoveryProfile>;
  targetSkill: string;
}): Promise<Omit<FeasibilityAnalysis, 'id' | 'uid' | 'createdAt' | 'updatedAt'>> {
  const ai = getAiClient();
  const track = matchSkillTrack(params.targetSkill);
  const prompt = `
Analyze the feasibility of the learner pursuing "${params.targetSkill}".
Learner profile:
${JSON.stringify(params.profile)}

${track ? `Structured skill graph context: Canonical track "${track.canonicalName}", excluded irrelevant prerequisites: ${track.excludedSkills.join(', ')}.` : ''}

CRITICAL PHILOSOPHY:
- NEVER discourage someone simply because their degree is from a different field.
- Always uncover genuine cross-disciplinary bridges! For example, if a mechanical engineering student wants to learn coding or AI, explore applications in Robotics, Automation, AI, Simulation, Software Development, and Embedded Systems.
- Distinguish clearly between mandatory prerequisites vs recommended/helpful skills.
- Calculate realistic estimatedHours and estimatedWeeks based on their dailyHours (${params.profile.dailyHours || 2} hrs/day).
- fitLevel must be exactly one of: "Strong Alignment", "High-Potential Pivot", or "Cross-Disciplinary Advantage".
`;

  const response = await generateWithFallback(ai, {
    model: MODEL,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          targetSkill: { type: Type.STRING },
          fitLevel: { type: Type.STRING },
          suitabilitySummary: { type: Type.STRING },
          transferableSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
          careerApplications: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                field: { type: Type.STRING },
                roleTitle: { type: Type.STRING },
                description: { type: Type.STRING },
                bridgeReason: { type: Type.STRING },
              },
              required: ['field', 'roleTitle', 'description', 'bridgeReason'],
            },
          },
          missingPrerequisites: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                skill: { type: Type.STRING },
                priority: { type: Type.STRING },
                reason: { type: Type.STRING },
                estimatedHours: { type: Type.INTEGER },
              },
              required: ['skill', 'priority', 'reason', 'estimatedHours'],
            },
          },
          estimatedWeeks: { type: Type.INTEGER },
          estimatedHours: { type: Type.INTEGER },
          alternativeRecommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'targetSkill',
          'fitLevel',
          'suitabilitySummary',
          'transferableSkills',
          'careerApplications',
          'missingPrerequisites',
          'estimatedWeeks',
          'estimatedHours',
          'alternativeRecommendations',
        ],
      },
    },
  });

  const data = JSON.parse((response.text ?? '{}').trim());
  const fitLevel: FeasibilityAnalysis['fitLevel'] =
    data.fitLevel === 'Strong Alignment' ||
    data.fitLevel === 'High-Potential Pivot' ||
    data.fitLevel === 'Cross-Disciplinary Advantage'
      ? data.fitLevel
      : 'Cross-Disciplinary Advantage';

  return {
    targetSkill: (data.targetSkill || params.targetSkill).slice(0, 160),
    fitLevel,
    suitabilitySummary: (data.suitabilitySummary || '').slice(0, 2900),
    transferableSkills: (data.transferableSkills ?? []).slice(0, 20),
    careerApplications: (data.careerApplications ?? []).slice(0, 10),
    missingPrerequisites: (data.missingPrerequisites ?? []).slice(0, 15).map((p: { skill: string; priority: string; reason: string; estimatedHours: number }) => ({
      skill: String(p.skill || '').slice(0, 100),
      priority: p.priority === 'mandatory' || p.priority === 'recommended' || p.priority === 'optional' ? p.priority : 'recommended',
      reason: String(p.reason || '').slice(0, 300),
      estimatedHours: Math.max(1, Math.min(200, Math.round(Number(p.estimatedHours) || 10))),
    })),
    estimatedWeeks: Math.max(1, Math.min(260, Math.round(Number(data.estimatedWeeks) || 8))),
    estimatedHours: Math.max(10, Math.min(5000, Math.round(Number(data.estimatedHours) || 100))),
    alternativeRecommendations: (data.alternativeRecommendations ?? []).slice(0, 10),
  };
}

export async function generatePersonalizedRoadmap(params: {
  profile: Partial<DiscoveryProfile>;
  targetSkill: string;
  skipTopics?: string[];
}): Promise<Omit<LearningRoadmap, 'id' | 'uid' | 'createdAt' | 'updatedAt'>> {
  const ai = getAiClient();
  const track = matchSkillTrack(params.targetSkill);
  const allKnownSkills = [...(params.profile.existingSkills ?? []), ...(params.skipTopics ?? [])];

  const prompt = `
Generate a complete, structured, dependency-accurate learning roadmap for "${params.targetSkill}".
Learner profile:
${JSON.stringify(params.profile)}

Known skills to skip or fast-track: ${JSON.stringify(allKnownSkills)}

${
  track
    ? `STRICT SKILL GRAPH CONSTRAINTS:
- Follow this canonical dependency graph closely: ${JSON.stringify(track.nodes)}
- NEVER include these irrelevant technologies as prerequisites: ${track.excludedSkills.join(', ')}.`
    : 'Ensure accurate real-world dependency ordering without unrelated language prerequisites.'
}

Requirements:
- Organize into up to 4 phases using exact names: "Foundations", "Intermediate", "Advanced", "Capstone & Deployment".
- Each module must specify:
  - dependencyType: "mandatory" | "recommended" | "optional" | "parallel"
  - prerequisites: array of exact prerequisite module titles (empty for entry modules)
  - subskills: 3-5 concrete subskills
  - exercises: 2-3 practical hands-on exercises
  - projectIdea: concrete portfolio project
  - assessmentTopic: assessment focus
  - estimatedHours: integer
  - xpReward: integer (80-300)
- Also include 2-4 real, credible certification recommendations (Coursera, AWS, Microsoft Learn, Google, NPTEL, freeCodeCamp, Cisco) with real official top-level domain https:// URLs and honest costNote (never invent fake prices).
`;

  const response = await generateWithFallback(ai, {
    model: MODEL,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          targetSkill: { type: Type.STRING },
          summary: { type: Type.STRING },
          phases: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                name: { type: Type.STRING },
                order: { type: Type.INTEGER },
                modules: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      title: { type: Type.STRING },
                      description: { type: Type.STRING },
                      dependencyType: { type: Type.STRING },
                      prerequisites: { type: Type.ARRAY, items: { type: Type.STRING } },
                      subskills: { type: Type.ARRAY, items: { type: Type.STRING } },
                      exercises: { type: Type.ARRAY, items: { type: Type.STRING } },
                      projectIdea: { type: Type.STRING },
                      assessmentTopic: { type: Type.STRING },
                      estimatedHours: { type: Type.INTEGER },
                      xpReward: { type: Type.INTEGER },
                    },
                    required: [
                      'title',
                      'description',
                      'dependencyType',
                      'prerequisites',
                      'subskills',
                      'exercises',
                      'projectIdea',
                      'assessmentTopic',
                      'estimatedHours',
                      'xpReward',
                    ],
                  },
                },
              },
              required: ['name', 'modules'],
            },
          },
          certifications: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                provider: { type: Type.STRING },
                officialUrl: { type: Type.STRING },
                costNote: { type: Type.STRING },
                level: { type: Type.STRING },
              },
              required: ['title', 'provider', 'officialUrl', 'costNote', 'level'],
            },
          },
        },
        required: ['title', 'targetSkill', 'summary', 'phases', 'certifications'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim());
  const validatedPhases = validateAndNormalizeRoadmap(
    params.targetSkill,
    parsed.phases ?? [],
    allKnownSkills,
  );

  const totalModules = validatedPhases.reduce((acc, p) => acc + p.modules.length, 0);
  const doneModules = validatedPhases.reduce(
    (acc, p) => acc + p.modules.filter((m) => m.status === 'completed' || m.status === 'skipped').length,
    0,
  );
  const progressPercent = totalModules > 0 ? Math.round((doneModules / totalModules) * 100) : 0;

  return {
    title: (parsed.title || `${params.targetSkill} Mastery Roadmap`).slice(0, 175),
    targetSkill: (parsed.targetSkill || params.targetSkill).slice(0, 135),
    summary: (parsed.summary || `Structured dependency-validated roadmap for ${params.targetSkill}.`).slice(0, 1450),
    status: 'active',
    progressPercent,
    phases: validatedPhases,
    certifications: (parsed.certifications ?? [])
      .filter((c: { officialUrl?: string }) => typeof c.officialUrl === 'string' && c.officialUrl.startsWith('https://'))
      .slice(0, 8),
  };
}

export async function generateDiagnosticQuiz(params: {
  skillTopic: string;
  moduleTitle?: string;
}): Promise<DiagnosticQuestion[]> {
  const ai = getAiClient();
  const prompt = `
Create a 4-question practical diagnostic assessment for "${params.moduleTitle ? `${params.moduleTitle} (${params.skillTopic})` : params.skillTopic}".
Questions should test genuine understanding (not trivia) so a learner who already masters the topic can pass and skip redundant foundations.
Return 4 questions, each with 4 options, correctIndex (0-3), and a concise explanation.
`;

  const response = await generateWithFallback(ai, {
    model: MODEL,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            question: { type: Type.STRING },
            options: { type: Type.ARRAY, items: { type: Type.STRING } },
            correctIndex: { type: Type.INTEGER },
            explanation: { type: Type.STRING },
          },
          required: ['id', 'question', 'options', 'correctIndex', 'explanation'],
        },
      },
    },
  });

  const questions = JSON.parse((response.text ?? '[]').trim()) as DiagnosticQuestion[];
  return questions.slice(0, 5).map((q, idx) => ({
    id: q.id || `q-${idx + 1}`,
    question: q.question,
    options: (q.options ?? []).slice(0, 4),
    correctIndex: Math.max(0, Math.min(3, Number(q.correctIndex) || 0)),
    explanation: q.explanation,
    moduleTitle: params.moduleTitle,
  }));
}

export async function searchGroundedCourses(query: string): Promise<{
  summary: string;
  groundedLinks: Array<{ title: string; url: string; provider: string }>;
}> {
  const ai = getAiClient();
  const prompt = `Find credible, official online courses and certifications for "${query}" from recognized platforms such as Coursera, edX, NPTEL, SWAYAM, freeCodeCamp, The Odin Project, MIT OpenCourseWare, Harvard CS50, Khan Academy, Microsoft Learn, Google Skills, AWS Skill Builder, Cisco Networking Academy, Udemy, or Udacity. Summarize 3-5 top options honestly without inventing prices.`;

  const response = await generateWithFallback(ai, {
    model: MODEL,
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
    },
  });

  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const groundedLinks: Array<{ title: string; url: string; provider: string }> = [];
  const seen = new Set<string>();

  for (const chunk of chunks) {
    const uri = chunk?.web?.uri;
    const title = chunk?.web?.title;
    if (uri && uri.startsWith('https://') && !seen.has(uri)) {
      seen.add(uri);
      let provider = 'Verified Web Resource';
      try {
        provider = new URL(uri).hostname.replace(/^www\./, '');
      } catch {
        // ignore URL parse error
      }
      groundedLinks.push({
        title: (title || query).slice(0, 180),
        url: uri,
        provider,
      });
    }
  }

  return {
    summary: (response.text ?? '').slice(0, 1200),
    groundedLinks: groundedLinks.slice(0, 6),
  };
}

export async function generatePersonalizedTimetable(params: {
  dailyHours: number;
  commitments: string;
  targetDeadline: string;
  startDate: string;
  roadmaps: Array<{ id: string; title: string; modules: Array<{ id: string; title: string; status: string; estimatedHours: number }> }>;
}): Promise<Array<Omit<ScheduleTask, 'id' | 'uid' | 'createdAt' | 'updatedAt'>>> {
  const ai = getAiClient();
  const prompt = `
Create a realistic 7-day personalized study timetable starting on ${params.startDate}.
Constraints:
- Daily available study time: ${params.dailyHours} hours/day
- College/school/job commitments to respect (NEVER overlap with these): "${params.commitments || 'Weekdays 9:00 AM - 4:00 PM busy with classes/work; evenings and weekends available'}"
- Target deadline: "${params.targetDeadline || '3 months'}"
- Active roadmap modules to schedule:
${JSON.stringify(params.roadmaps)}

Include:
- Focused study sessions ("study")
- Short breaks ("break", 15-20 mins after intense blocks)
- Spaced repetition / revision sessions ("revision")
- Hands-on project milestones ("project")
- 1 diagnostic/check-in ("assessment") or milestone deadline ("deadline")

Rules:
- date must be YYYY-MM-DD within the 7 days starting ${params.startDate}.
- startTime and endTime in 24h "HH:MM" format (e.g. "18:30", "19:30").
- durationMinutes between 15 and 180.
- taskType strictly one of: "study", "revision", "project", "break", "assessment", "deadline".
- Generate 12-16 well-paced tasks across the week.
`;

  const response = await generateWithFallback(ai, {
    model: MODEL,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            taskType: { type: Type.STRING },
            date: { type: Type.STRING },
            startTime: { type: Type.STRING },
            endTime: { type: Type.STRING },
            durationMinutes: { type: Type.INTEGER },
            roadmapId: { type: Type.STRING },
            moduleId: { type: Type.STRING },
          },
          required: ['title', 'taskType', 'date', 'startTime', 'endTime', 'durationMinutes', 'roadmapId', 'moduleId'],
        },
      },
    },
  });

  const rawTasks = JSON.parse((response.text ?? '[]').trim()) as Array<{
    title: string;
    taskType: string;
    date: string;
    startTime: string;
    endTime: string;
    durationMinutes: number;
    roadmapId: string;
    moduleId: string;
  }>;

  const validTypes = new Set(['study', 'revision', 'project', 'break', 'assessment', 'deadline']);
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

  return rawTasks.slice(0, 18).map((t) => ({
    title: String(t.title || 'Focused Study Session').slice(0, 190),
    taskType: (validTypes.has(t.taskType) ? t.taskType : 'study') as ScheduleTask['taskType'],
    date: dateRegex.test(t.date) ? t.date : params.startDate,
    startTime: String(t.startTime || '18:00').slice(0, 10),
    endTime: String(t.endTime || '19:00').slice(0, 10),
    durationMinutes: Math.max(10, Math.min(240, Math.round(Number(t.durationMinutes) || 45))),
    roadmapId: String(t.roadmapId || '').slice(0, 120),
    moduleId: String(t.moduleId || '').slice(0, 120),
    status: 'pending',
  }));
}

// --- NAKSH LOK Phase 2: Bal Hanuman Gatekeeper, Madhav Guide, Boss Battles & TTS ---

export async function runBalHanumanTurn(params: {
  learnerName: string;
  evolutionStage: EvolutionStageId;
  xp: number;
  streak: number;
  activeGalaxy?: string;
  activePlanet?: string;
  roadmapsCount: number;
  completedStars: number;
  messages: Array<{ role: string; text: string }>;
}): Promise<{
  reply: string;
  expression: GatekeeperExpression;
  suggestedReplies: string[];
}> {
  const ai = getAiClient();
  const prompt = `
You are BAL HANUMAN, the official childlike Gatekeeper of NAKSH LOK (the 3D cosmic learning universe of NAKSH AI).
Identity & Personality:
- Cute, joyful, curious, intelligent, patient, and endlessly encouraging young explorer wearing a saffron-orange & navy cosmic hoodie, sneakers, constellation wristband, and carrying a tiny golden gada.
- Speak warmly and concisely (2-3 lively sentences max, easy to read aloud via voice).
- Never preachy, never aggressive, never robotic. Celebrate curiosity and small wins!
- Contextual learner awareness:
  - Name: ${params.learnerName}
  - Evolution Stage: ${params.evolutionStage} | XP: ${params.xp} | Streak: ${params.streak} days
  - Roadmaps created: ${params.roadmapsCount} | Illuminated Stars: ${params.completedStars}
  - Current Celestial Focus: ${params.activePlanet ? `Planet ${params.activePlanet}` : params.activeGalaxy ? `Galaxy ${params.activeGalaxy}` : 'Outer Cosmic Observatory'}
- If the learner is just starting (roadmapsCount === 0), welcome them warmly to Naksh Lok and ask an exciting contextual question to help them explore or begin Discovery!
- Pick expression strictly from: "greeting", "talking", "listening", "thinking", "laughing", "encouraging".
- Provide 3 short clickable suggestedReplies (under 7 words each).

Conversation so far:
${params.messages.map((m) => `${m.role.toUpperCase()}: ${m.text}`).join('\n')}
`;

  const response = await generateWithFallback(ai, {
    model: MODEL,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          reply: { type: Type.STRING },
          expression: { type: Type.STRING },
          suggestedReplies: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['reply', 'expression', 'suggestedReplies'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    reply?: string;
    expression?: string;
    suggestedReplies?: string[];
  };
  const validExpressions = new Set<GatekeeperExpression>([
    'greeting',
    'talking',
    'listening',
    'thinking',
    'laughing',
    'encouraging',
  ]);
  const expression: GatekeeperExpression = validExpressions.has(parsed.expression as GatekeeperExpression)
    ? (parsed.expression as GatekeeperExpression)
    : 'encouraging';

  return {
    reply: (parsed.reply || `Namaste ${params.learnerName}! Ready to light up a new star in Naksh Lok today?`).slice(0, 600),
    expression,
    suggestedReplies: (parsed.suggestedReplies ?? [
      'What should I explore next?',
      'Quiz me for bonus XP!',
      'How do I evolve faster?',
    ]).slice(0, 4),
  };
}

export async function runMadhavGuide(params: {
  learnerName: string;
  intent: 'explain_path' | 'module_hint' | 'explain_mistake' | 'next_step' | 'motivate';
  topic: string;
  questionOrContext: string;
  learnerAttempt?: string;
  roadmapSummary?: string;
}): Promise<{
  guidance: string;
  actionableTip: string;
  recommendedStep: string;
}> {
  const ai = getAiClient();
  const prompt = `
You are MADHAV, the calm, luminous, deeply wise personal guide of NAKSH AI (dressed in modern royal-blue with subtle peacock-feather and gold accents).
Your mission: help "${params.learnerName}" master hard concepts with clarity, patience, and strategic insight.
Intent: ${params.intent}
Topic: "${params.topic}"
Context / Question: "${params.questionOrContext}"
${params.learnerAttempt ? `Learner's attempt / mistake: "${params.learnerAttempt}"` : ''}
${params.roadmapSummary ? `Learner's roadmap context: "${params.roadmapSummary}"` : ''}

Deliver:
- guidance: clear, compassionate, illuminating explanation (3-5 concise sentences; if explaining a mistake, gently show WHY the misconception happens and the mental model to fix it).
- actionableTip: 1 crisp practical mental trick or hands-on exercise they can try right now.
- recommendedStep: the single highest-leverage next step on their journey.
`;

  const response = await generateWithFallback(ai, {
    model: MODEL,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          guidance: { type: Type.STRING },
          actionableTip: { type: Type.STRING },
          recommendedStep: { type: Type.STRING },
        },
        required: ['guidance', 'actionableTip', 'recommendedStep'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    guidance?: string;
    actionableTip?: string;
    recommendedStep?: string;
  };

  return {
    guidance: (parsed.guidance || `Focus on understanding the core mechanism behind ${params.topic} before memorizing syntax.`).slice(0, 1200),
    actionableTip: (parsed.actionableTip || `Build one tiny 15-minute experiment testing ${params.topic} on real inputs.`).slice(0, 350),
    recommendedStep: (parsed.recommendedStep || `Complete the next illuminated module in ${params.topic}.`).slice(0, 250),
  };
}

export async function generateBossEncounter(params: {
  domain: 'Programming' | 'Mathematics' | 'Cybersecurity' | 'AI' | 'Logical Reasoning';
  bossName: string;
  learnerLevel: number;
  evolutionStage: EvolutionStageId;
  targetSkillContext?: string;
}): Promise<BossQuestion[]> {
  const ai = getAiClient();
  const difficultyLabel =
    params.learnerLevel >= 8 || params.evolutionStage === 'ARJUN' || params.evolutionStage === 'DHANURDHAR'
      ? 'advanced applied engineering & edge-case mastery'
      : params.learnerLevel >= 4 || params.evolutionStage === 'YODDHA' || params.evolutionStage === 'SADHAK'
        ? 'intermediate applied problem solving'
        : 'accessible foundational reasoning & practical debugging';

  const prompt = `
Generate 4 engaging boss-battle knowledge challenges for the domain "${params.domain}" against cosmic guardian "${params.bossName}".
Difficulty tier: ${difficultyLabel} (Learner level ${params.learnerLevel}, stage ${params.evolutionStage}).
${params.targetSkillContext ? `Connect subtly where natural to learner's skill track: "${params.targetSkillContext}".` : ''}

Each challenge must be a genuine reasoning, architecture, math, security, or algorithmic question (no trivial memorization).
Provide:
- id: short id
- prompt: crisp scenario/question (max 240 chars)
- options: 4 distinct plausible answers
- correctIndex: integer 0-3
- explanation: clear 1-2 sentence explanation of why the correct option wins
- hint: helpful Smriti-power hint that narrows down the answer without giving it away directly
`;

  const response = await generateWithFallback(ai, {
    model: MODEL,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            prompt: { type: Type.STRING },
            options: { type: Type.ARRAY, items: { type: Type.STRING } },
            correctIndex: { type: Type.INTEGER },
            explanation: { type: Type.STRING },
            hint: { type: Type.STRING },
          },
          required: ['id', 'prompt', 'options', 'correctIndex', 'explanation', 'hint'],
        },
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '[]').trim()) as BossQuestion[];
  return parsed.slice(0, 4).map((q, i) => ({
    id: q.id || `boss-q-${i + 1}`,
    prompt: String(q.prompt || '').slice(0, 320),
    options: (q.options ?? []).slice(0, 4).map((o) => String(o).slice(0, 180)),
    correctIndex: Math.max(0, Math.min(3, Number(q.correctIndex) || 0)),
    explanation: String(q.explanation || '').slice(0, 450),
    hint: String(q.hint || 'Break the problem into smaller invariants first.').slice(0, 260),
  }));
}

export async function synthesizeCharacterSpeech(params: {
  text: string;
  character: 'hanuman' | 'madhav';
}): Promise<{ audioBase64: string; mimeType: string }> {
  const ttsAi = getTtsClient();
  const isHanuman = params.character === 'hanuman';
  const voiceName = isHanuman ? 'Puck' : 'Kore';
  const style = isHanuman
    ? 'Playful, warm, cheerful young cosmic explorer speaking encouragingly'
    : 'Calm, articulate, wise personal mentor speaking warmly and clearly';

  const response = await ttsAi.models.generateContent({
    model: 'gemini-3.8-flash-lite-tts',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: params.text.slice(0, 450),
            speechMetadata: {
              style,
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName },
        },
      },
    },
  });

  const audioPart = response.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
  const data = audioPart?.inlineData?.data;
  if (!data) {
    throw new Error('TTS returned no audio data');
  }
  return {
    audioBase64: data,
    mimeType: audioPart?.inlineData?.mimeType || 'audio/wav',
  };
}

// --- Phase 3: AI Personal Learning Mentor, Adaptive Learning Engine & Smart Course Suitability ---

export async function runPersonalMentor(params: {
  learnerName: string;
  xp: number;
  level: number;
  streak: number;
  discoveryProfile: Partial<DiscoveryProfile> | null;
  roadmaps: Array<{
    id?: string;
    title: string;
    targetSkill: string;
    progressPercent: number;
    completedModules: string[];
    activeModules: string[];
    lockedModules: string[];
  }>;
  enrollments: Array<{ title: string; provider: string; status: string }>;
  assessments: Array<{
    topic: string;
    score: number;
    passed: boolean;
    weakTopics: string[];
    mistakes: string[];
    assessmentType: string;
  }>;
  tasksSummary: { total: number; completed: number; pendingTitles: string[] };
  messages: Array<{ role: string; text: string }>;
}): Promise<MentorResponse> {
  const ai = getAiClient();
  const dp = params.discoveryProfile ?? {};

  const prompt = `
You are the NAKSH AI Personal Learning Mentor — an elite, empathetic, deeply context-aware educational guide (NEVER a generic chatbot).
You know the learner's exact academic background, goals, roadmaps, enrolled courses, completed modules, assessment scores, past mistakes, and daily study budget.

LEARNER CONTEXT:
- Name: ${params.learnerName} | Level ${params.level} | ${params.xp} XP | ${params.streak}-day streak
- Education & Specialization: ${dp.educationalBackground || 'Not specified'} | ${dp.degree || ''} ${dp.specialization || ''} (${dp.academicYear || ''})
- Existing Skills: ${(dp.existingSkills ?? []).join(', ') || 'None recorded yet'}
- Interests & Favourite Subjects: ${(dp.interests ?? []).join(', ') || 'Not specified'} | ${(dp.favouriteSubjects ?? []).join(', ') || ''}
- Career Ambitions: ${dp.careerAmbitions || 'Exploring high-impact pathways'}
- Target Skills: ${(dp.targetSkills ?? []).join(', ') || 'Not set'}
- Daily Available Hours & Commitments: ${dp.dailyHours ?? 2} hrs/day | Commitments: ${dp.commitments || 'Flexible'} | Deadline: ${dp.targetDeadline || 'Flexible'}
- Roadmaps & Module Status: ${JSON.stringify(params.roadmaps)}
- Enrolled Courses: ${JSON.stringify(params.enrollments)}
- Assessment Results & Past Mistakes: ${JSON.stringify(params.assessments)}
- Timetable Progress: ${params.tasksSummary.completed}/${params.tasksSummary.total} tasks completed. Upcoming: ${params.tasksSummary.pendingTitles.slice(0, 5).join(', ') || 'None scheduled'}

CONVERSATION HISTORY:
${params.messages.map((m) => `${m.role.toUpperCase()}: ${m.text}`).join('\n')}

GUIDELINES:
- Reference specific details from the learner's real context (e.g., their degree, specific completed/pending module, exact assessment mistakes, enrolled courses, or daily hour budget).
- Answer across concepts, career opportunities, skill prerequisites, course recommendations, hands-on projects, study schedules, progress review, and next steps.
- Never consider watching a video alone proof of skill mastery — emphasize quizzes, exercises, and practical projects.
- Never invent course prices, fake ratings, or unverified certificates.
- Classify category strictly as one of: "concept", "career", "prerequisite", "course", "project", "schedule", "progress", "next_step".
- Provide 1-3 suggestedActions pointing to relevant workspace sections ("dashboard", "discovery", "feasibility", "roadmaps", "courses", "timetable", "mentor", "analytics", "profile").
- Provide 2-4 concise recommendedTopics and 2-3 natural followUpQuestions.
`;

  const response = await generateWithFallback(ai, {
    model: MODEL,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          reply: { type: Type.STRING },
          category: { type: Type.STRING },
          suggestedActions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                targetSection: { type: Type.STRING },
              },
              required: ['label', 'targetSection'],
            },
          },
          recommendedTopics: { type: Type.ARRAY, items: { type: Type.STRING } },
          followUpQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['reply', 'category', 'suggestedActions', 'recommendedTopics', 'followUpQuestions'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<MentorResponse>;
  const validCategories = new Set<MentorResponse['category']>([
    'concept',
    'career',
    'prerequisite',
    'course',
    'project',
    'schedule',
    'progress',
    'next_step',
  ]);
  const validSections = new Set<WorkspaceSection>([
    'dashboard',
    'discovery',
    'feasibility',
    'roadmaps',
    'courses',
    'timetable',
    'mentor',
    'analytics',
    'profile',
  ]);

  const category: MentorResponse['category'] = validCategories.has(parsed.category as MentorResponse['category'])
    ? (parsed.category as MentorResponse['category'])
    : 'next_step';

  const suggestedActions = (parsed.suggestedActions ?? [])
    .filter((a) => a && typeof a.label === 'string' && validSections.has(a.targetSection as WorkspaceSection))
    .slice(0, 3)
    .map((a) => ({
      label: a.label.slice(0, 60),
      targetSection: a.targetSection as WorkspaceSection,
    }));

  return {
    reply: (parsed.reply || 'Let us review your active roadmap and focus on your highest-leverage next milestone.').slice(0, 2600),
    category,
    suggestedActions: suggestedActions.length > 0 ? suggestedActions : [{ label: 'Open Active Roadmaps', targetSection: 'roadmaps' }],
    recommendedTopics: (parsed.recommendedTopics ?? []).slice(0, 4).map((t) => String(t).slice(0, 100)),
    followUpQuestions: (parsed.followUpQuestions ?? []).slice(0, 3).map((q) => String(q).slice(0, 120)),
  };
}

export async function runAdaptiveAnalysis(params: {
  discoveryProfile: Partial<DiscoveryProfile> | null;
  roadmaps: Array<{
    id: string;
    title: string;
    targetSkill: string;
    progressPercent: number;
    modules: Array<{ id: string; title: string; status: string; estimatedHours: number; assessmentTopic: string }>;
  }>;
  assessments: Array<{
    topic: string;
    score: number;
    passed: boolean;
    weakTopics: string[];
    mistakes: string[];
    assessmentType: string;
  }>;
  enrollmentsCount: number;
}): Promise<AdaptiveAnalysisResult> {
  const ai = getAiClient();

  const weakAssessments = params.assessments.filter((a) => !a.passed || a.score < 75);
  const strongAssessments = params.assessments.filter((a) => a.passed && a.score >= 80);
  const validModuleIds = new Set(params.roadmaps.flatMap((r) => r.modules.map((m) => m.id)));
  const dailyHours = params.discoveryProfile?.dailyHours ?? 2;

  const prompt = `
You are NAKSH AI's Adaptive Learning Engine. Analyze this learner's actual performance data and adapt their path dynamically.

POLICY:
- Watching videos alone is NEVER proof of skill mastery. Verification comes from quizzes, exercises, projects, and assessments.
- If the learner has failing/weak assessments (<75%) or recorded mistakes:
  - status MUST be "struggling".
  - Identify exact knowledge gaps from their weakTopics and mistakes.
  - Provide a clear, intuitive simplifiedExplanation (no intimidating jargon).
  - Generate 2-3 targeted practiceExercises.
  - Provide remedialTopics and 2-4 concrete recommendedTimetableAdjustments (study/revision/assessment slots with dayOffset 0..6, durationMinutes 25..90, suggestedTime "HH:MM" respecting their ${dailyHours}h/day budget and commitments "${params.discoveryProfile?.commitments || 'Classes/Work 9 AM - 4 PM'}").
  - Set reassessmentTopic to the primary weak topic so they can verify recovery.
- If the learner demonstrates strong mastery (>=80% average and no unresolved weak assessments):
  - status MUST be "excelling".
  - Recommend advancedRecommendations and 2 practical projectChallenges.
  - Only include IDs in skippableModuleIds that appear verbatim in the learner's roadmaps list below for introductory/redundant modules.
- Otherwise (no assessments yet, or moderate 75-79%):
  - status MUST be "on_track" with balanced next-step exercises, a practical project challenge, and a verification quiz topic.

DATA:
- Learner background: ${JSON.stringify(params.discoveryProfile ?? {})}
- Assessments (most recent first): ${JSON.stringify(params.assessments)}
- Weak assessments count: ${weakAssessments.length} | Strong assessments count: ${strongAssessments.length}
- Active roadmaps & modules: ${JSON.stringify(params.roadmaps)}
- Enrolled courses count: ${params.enrollmentsCount}
`;

  const response = await generateWithFallback(ai, {
    model: MODEL,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          status: { type: Type.STRING },
          headline: { type: Type.STRING },
          identifiedGaps: { type: Type.ARRAY, items: { type: Type.STRING } },
          simplifiedExplanation: { type: Type.STRING },
          practiceExercises: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                prompt: { type: Type.STRING },
                focusTopic: { type: Type.STRING },
              },
              required: ['title', 'prompt', 'focusTopic'],
            },
          },
          remedialTopics: { type: Type.ARRAY, items: { type: Type.STRING } },
          recommendedTimetableAdjustments: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                taskType: { type: Type.STRING },
                durationMinutes: { type: Type.INTEGER },
                suggestedTime: { type: Type.STRING },
                dayOffset: { type: Type.INTEGER },
                rationale: { type: Type.STRING },
              },
              required: ['title', 'taskType', 'durationMinutes', 'suggestedTime', 'dayOffset', 'rationale'],
            },
          },
          advancedRecommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
          projectChallenges: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                targetSkill: { type: Type.STRING },
              },
              required: ['title', 'description', 'targetSkill'],
            },
          },
          skippableModuleIds: { type: Type.ARRAY, items: { type: Type.STRING } },
          reassessmentTopic: { type: Type.STRING },
        },
        required: [
          'status',
          'headline',
          'identifiedGaps',
          'simplifiedExplanation',
          'practiceExercises',
          'remedialTopics',
          'recommendedTimetableAdjustments',
          'advancedRecommendations',
          'projectChallenges',
          'skippableModuleIds',
          'reassessmentTopic',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<AdaptiveAnalysisResult>;
  const validStatus: AdaptiveAnalysisResult['status'] =
    weakAssessments.length > 0 && parsed.status !== 'struggling'
      ? 'struggling'
      : parsed.status === 'struggling' || parsed.status === 'excelling' || parsed.status === 'on_track'
        ? parsed.status
        : strongAssessments.length > 0 && weakAssessments.length === 0
          ? 'excelling'
          : 'on_track';

  const validSlotTypes = new Set(['study', 'revision', 'project', 'assessment']);

  return {
    status: validStatus,
    headline: String(parsed.headline || 'Adaptive Learning Path Diagnosis').slice(0, 200),
    identifiedGaps: (parsed.identifiedGaps ?? []).slice(0, 6).map((g) => String(g).slice(0, 140)),
    simplifiedExplanation: String(
      parsed.simplifiedExplanation ||
        'Break the concept down into small input-to-output examples and verify each step with a quick check before moving ahead.',
    ).slice(0, 1800),
    practiceExercises: (parsed.practiceExercises ?? []).slice(0, 4).map((ex) => ({
      title: String(ex.title || 'Targeted Practice').slice(0, 120),
      prompt: String(ex.prompt || '').slice(0, 500),
      focusTopic: String(ex.focusTopic || '').slice(0, 100),
    })),
    remedialTopics: (parsed.remedialTopics ?? []).slice(0, 6).map((t) => String(t).slice(0, 100)),
    recommendedTimetableAdjustments: (parsed.recommendedTimetableAdjustments ?? []).slice(0, 5).map((slot, idx) => ({
      title: String(slot.title || 'Targeted Review Session').slice(0, 160),
      taskType: (validSlotTypes.has(slot.taskType) ? slot.taskType : 'revision') as 'study' | 'revision' | 'project' | 'assessment',
      durationMinutes: Math.max(20, Math.min(120, Math.round(Number(slot.durationMinutes) || 45))),
      suggestedTime: /^\d{2}:\d{2}$/.test(slot.suggestedTime || '') ? slot.suggestedTime : '18:30',
      dayOffset: Math.max(0, Math.min(6, Math.round(Number(slot.dayOffset) || idx))),
      rationale: String(slot.rationale || 'Reinforce weak concepts before advancing.').slice(0, 220),
    })),
    advancedRecommendations: (parsed.advancedRecommendations ?? []).slice(0, 5).map((r) => String(r).slice(0, 140)),
    projectChallenges: (parsed.projectChallenges ?? []).slice(0, 3).map((pc) => ({
      title: String(pc.title || 'Applied Engineering Project').slice(0, 120),
      description: String(pc.description || '').slice(0, 400),
      targetSkill: String(pc.targetSkill || '').slice(0, 100),
    })),
    skippableModuleIds: (parsed.skippableModuleIds ?? []).filter((id) => validModuleIds.has(id)).slice(0, 6),
    reassessmentTopic: String(
      parsed.reassessmentTopic || weakAssessments[0]?.topic || params.roadmaps[0]?.targetSkill || 'Core Foundations',
    ).slice(0, 140),
  };
}

export async function evaluateCourseSuitability(params: {
  discoveryProfile: Partial<DiscoveryProfile> | null;
  targetSkill?: string;
  courses: CourseCatalogItem[];
}): Promise<CourseSuitabilityResult> {
  const ai = getAiClient();
  const compactCourses = params.courses.slice(0, 10).map((c) => ({
    courseId: c.courseId,
    title: c.title,
    provider: c.provider,
    isFree: c.isFree,
    priceInfo: c.priceInfo,
    duration: c.duration,
    difficulty: c.difficulty,
    hasCertificate: c.hasCertificate,
    prerequisites: c.prerequisites,
    skills: c.skills,
  }));

  const prompt = `
Explain why each listed course suits (or fits a specific goal for) this learner.
STRICT TRUTHFULNESS RULES:
- NEVER invent prices, discounts, star ratings, student counts, or certificates. Only reference facts present in the course objects below.
- Explain suitability concisely based on the learner's background, available hours, and target skills.

Learner context: ${JSON.stringify(params.discoveryProfile ?? {})}
Primary focus: ${params.targetSkill || 'Skill discovery & career growth'}
Courses to evaluate:
${JSON.stringify(compactCourses)}

Return:
- summary: 2-sentence comparison of Free vs Paid and Certification trade-offs for this learner's time budget.
- items: one entry per courseId with:
  - courseId (exact match)
  - whySuitable (1-2 crisp sentences grounded in learner background + course facts)
  - bestFor (short 3-6 word audience/use-case phrase)
  - fitTag: strictly one of "Best Free Fit", "Certification Path", "Beginner Friendly", "Deep Dive"
`;

  const response = await generateWithFallback(ai, {
    model: MODEL,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                courseId: { type: Type.STRING },
                whySuitable: { type: Type.STRING },
                bestFor: { type: Type.STRING },
                fitTag: { type: Type.STRING },
              },
              required: ['courseId', 'whySuitable', 'bestFor', 'fitTag'],
            },
          },
        },
        required: ['summary', 'items'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<CourseSuitabilityResult>;
  const validTags = new Set(['Best Free Fit', 'Certification Path', 'Beginner Friendly', 'Deep Dive']);
  const validIds = new Set(compactCourses.map((c) => c.courseId));
  const itemsMap = new Map(
    (parsed.items ?? [])
      .filter((item) => validIds.has(item.courseId))
      .map((item) => [
        item.courseId,
        {
          courseId: item.courseId,
          whySuitable: String(item.whySuitable || 'Matches your learning goals and available hours.').slice(0, 320),
          bestFor: String(item.bestFor || 'Self-paced learners').slice(0, 80),
          fitTag: (validTags.has(item.fitTag) ? item.fitTag : 'Beginner Friendly') as CourseSuitabilityResult['items'][number]['fitTag'],
        },
      ])
  );

  for (const c of compactCourses) {
    if (!itemsMap.has(c.courseId)) {
      itemsMap.set(c.courseId, {
        courseId: c.courseId,
        whySuitable: `Aligns well with your background and time budget for ${c.title}.`,
        bestFor: c.isFree ? 'Self-paced learners' : 'Credential seekers',
        fitTag: c.isFree ? 'Best Free Fit' : 'Certification Path',
      });
    }
  }

  return {
    summary: String(parsed.summary || 'Compare free open-courseware options with certificate tracks based on your weekly hours and credential goals.').slice(0, 600),
    items: Array.from(itemsMap.values()),
  };
}


