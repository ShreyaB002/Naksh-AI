import type {
  BossBattleDefinition,
  CompanionId,
  EvolutionStageId,
  LearningRoadmap,
  LokProgression,
  PowerId,
  RoadmapModule,
} from '../../types/naksh';

export interface CosmicMoonNode {
  id: string;
  title: string;
  planetId: string;
  orbitRadius: number;
  orbitSpeed: number;
  phaseOffset: number;
  illuminated: boolean;
  color: string;
}

export interface CosmicPlanetNode {
  id: string;
  roadmapId: string;
  title: string;
  description: string;
  phaseName: string;
  status: RoadmapModule['status'];
  dependencyType: RoadmapModule['dependencyType'];
  prerequisites: string[];
  exercises: string[];
  projectIdea: string;
  assessmentTopic: string;
  estimatedHours: number;
  xpReward: number;
  orbitRadius: number;
  orbitSpeed: number;
  phaseOffset: number;
  size: number;
  color: string;
  accentColor: string;
  hasRing: boolean;
  illuminated: boolean;
  moons: CosmicMoonNode[];
  rawModule: RoadmapModule;
}

export interface CosmicSunNode {
  id: string;
  roadmapId: string;
  title: string;
  targetSkill: string;
  galaxyId: string;
  position: [number, number, number];
  progressPercent: number;
  constellationComplete: boolean;
  starColor: string;
  coronaColor: string;
  planets: CosmicPlanetNode[];
  isStarterPreview?: boolean;
}

export interface CosmicGalaxyNode {
  id: string;
  name: string;
  domainKey: string;
  center: [number, number, number];
  coreColor: string;
  armColor: string;
  suns: CosmicSunNode[];
}

export interface CosmicUniverseModel {
  galaxies: CosmicGalaxyNode[];
  totalStarsIlluminated: number;
  totalConstellations: number;
}

const GALAXY_PALETTES: Array<{
  domainKey: string;
  name: string;
  coreColor: string;
  armColor: string;
}> = [
  { domainKey: 'technology', name: 'Technology Galaxy', coreColor: '#F2BB58', armColor: '#26C7E8' },
  { domainKey: 'ai', name: 'AI & Data Nebula Galaxy', coreColor: '#7654DA', armColor: '#26C7E8' },
  { domainKey: 'engineering', name: 'Robotics & Hardware Galaxy', coreColor: '#F59E0B', armColor: '#38BDF8' },
  { domainKey: 'security', name: 'Cyber & Cloud Galaxy', coreColor: '#10B981', armColor: '#7654DA' },
  { domainKey: 'science', name: 'Mathematics & Logic Galaxy', coreColor: '#EC4899', armColor: '#F2BB58' },
];

function classifyGalaxy(targetSkill: string): typeof GALAXY_PALETTES[number] {
  const s = targetSkill.toLowerCase();
  if (/ai|ml|machine|deep|data|neural|llm|nlp|analytics/.test(s)) return GALAXY_PALETTES[1];
  if (/robot|embed|mech|ros|hardware|iot|cad|automation/.test(s)) return GALAXY_PALETTES[2];
  if (/cyber|security|cloud|aws|devops|kubernetes|docker|network/.test(s)) return GALAXY_PALETTES[3];
  if (/math|logic|calculus|algebra|quant|physics|algorithm/.test(s)) return GALAXY_PALETTES[4];
  return GALAXY_PALETTES[0];
}

const PLANET_THEMES = [
  { color: '#26C7E8', accent: '#7654DA' },
  { color: '#7654DA', accent: '#EC4899' },
  { color: '#F2BB58', accent: '#F97316' },
  { color: '#10B981', accent: '#26C7E8' },
  { color: '#38BDF8', accent: '#F2BB58' },
  { color: '#A855F7', accent: '#38BDF8' },
];

export function buildCosmicUniverse(
  roadmaps: LearningRoadmap[],
  lok: LokProgression | null,
): CosmicUniverseModel {
  const illuminatedSet = new Set(lok?.illuminatedStars ?? []);
  const completedConstellations = new Set(lok?.completedConstellations ?? []);

  const effectiveRoadmaps: Array<LearningRoadmap & { isStarterPreview?: boolean }> =
    roadmaps.length > 0
      ? roadmaps
      : [
          {
            id: 'starter-frontier',
            uid: 'starter',
            title: 'MERN Stack Frontier',
            targetSkill: 'Full-Stack Web Engineering',
            summary: 'Starter cosmic solar system. Generate your personalized roadmap in Learning Mode to sculpt your own galaxies!',
            status: 'active',
            progressPercent: 25,
            isStarterPreview: true,
            phases: [
              {
                id: 'phase-1',
                name: 'Foundations',
                order: 1,
                modules: [
                  {
                    id: 'mod-js-core',
                    title: 'JavaScript Foundations',
                    description: 'Modern ES2023 closures, async patterns, and DOM execution.',
                    dependencyType: 'mandatory',
                    prerequisites: [],
                    subskills: ['Closures & Scope', 'Async/Await', 'ES Modules', 'DOM APIs'],
                    exercises: ['Build async fetch retry helper', 'Event loop visualizer'],
                    projectIdea: 'Interactive Task Radar',
                    assessmentTopic: 'Asynchronous JavaScript',
                    estimatedHours: 14,
                    status: 'completed',
                    xpReward: 140,
                  },
                  {
                    id: 'mod-react-planet',
                    title: 'React Architecture',
                    description: 'Component trees, unidirectional props, custom hooks, and state design.',
                    dependencyType: 'mandatory',
                    prerequisites: ['JavaScript Foundations'],
                    subskills: ['Components', 'Props', 'Hooks', 'State Management'],
                    exercises: ['Build custom debounce hook', 'Stateful multi-step wizard'],
                    projectIdea: 'Real-time Cosmic Telemetry Board',
                    assessmentTopic: 'React Hooks & State',
                    estimatedHours: 18,
                    status: 'available',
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
                    id: 'mod-node-api',
                    title: 'Node & Express APIs',
                    description: 'RESTful routing, validation middleware, and secure authentication.',
                    dependencyType: 'mandatory',
                    prerequisites: ['JavaScript Foundations'],
                    subskills: ['Express Routing', 'Middleware', 'JWT Auth', 'Error Boundaries'],
                    exercises: ['Design rate-limited API route', 'Auth middleware guard'],
                    projectIdea: 'Learning Sync Microservice',
                    assessmentTopic: 'Backend API Design',
                    estimatedHours: 16,
                    status: 'locked',
                    xpReward: 200,
                  },
                  {
                    id: 'mod-mongo-nebula',
                    title: 'Database Modeling',
                    description: 'Schema modeling, indexing, and aggregation pipelines.',
                    dependencyType: 'recommended',
                    prerequisites: ['Node & Express APIs'],
                    subskills: ['Document Schemas', 'Indexes', 'Aggregations', 'Transactions'],
                    exercises: ['Optimize query index plan', 'Pipeline analytics'],
                    projectIdea: 'Course Catalog Search Engine',
                    assessmentTopic: 'NoSQL Indexing',
                    estimatedHours: 12,
                    status: 'locked',
                    xpReward: 180,
                  },
                ],
              },
            ],
            certifications: [],
          },
        ];

  const galaxyMap = new Map<string, CosmicGalaxyNode>();

  effectiveRoadmaps.forEach((rm, rmIdx) => {
    const palette = classifyGalaxy(rm.targetSkill || rm.title);
    if (!galaxyMap.has(palette.domainKey)) {
      const gIdx = galaxyMap.size;
      const gAngle = gIdx * ((Math.PI * 2) / Math.max(1, Math.min(5, effectiveRoadmaps.length + 1)));
      const gDist = gIdx === 0 ? 0 : 54;
      galaxyMap.set(palette.domainKey, {
        id: `galaxy-${palette.domainKey}`,
        name: palette.name,
        domainKey: palette.domainKey,
        center: gIdx === 0 ? [0, 0, 0] : [Math.cos(gAngle) * gDist, (gIdx % 2 === 0 ? 4 : -4), Math.sin(gAngle) * gDist],
        coreColor: palette.coreColor,
        armColor: palette.armColor,
        suns: [],
      });
    }

    const galaxy = galaxyMap.get(palette.domainKey)!;
    const sunIdx = galaxy.suns.length;
    const sunAngle = sunIdx * 2.1;
    const sunRadius = sunIdx === 0 ? 0 : 18 + sunIdx * 8;
    const sunPos: [number, number, number] = [
      galaxy.center[0] + (sunIdx === 0 ? 0 : Math.cos(sunAngle) * sunRadius),
      galaxy.center[1] + (sunIdx % 2 === 0 ? 0 : 2.5),
      galaxy.center[2] + (sunIdx === 0 ? 0 : Math.sin(sunAngle) * sunRadius),
    ];

    const planets: CosmicPlanetNode[] = [];
    let flatModuleIdx = 0;

    for (const phase of rm.phases ?? []) {
      for (const mod of phase.modules ?? []) {
        const starKey = `${rm.id ?? rm.targetSkill}::${mod.id}`;
        const isIlluminated = mod.status === 'completed' || illuminatedSet.has(starKey);
        const theme = PLANET_THEMES[(flatModuleIdx + rmIdx) % PLANET_THEMES.length];
        const orbitRadius = 5.4 + flatModuleIdx * 2.75;
        const planetSize = 0.62 + Math.min(0.42, (mod.estimatedHours || 10) * 0.018);

        const moons: CosmicMoonNode[] = (mod.subskills ?? ['Core Concept', 'Hands-On Lab', 'Synthesis'])
          .slice(0, 5)
          .map((sub, mIdx) => ({
            id: `${mod.id}-moon-${mIdx}`,
            title: sub,
            planetId: mod.id,
            orbitRadius: planetSize + 0.85 + mIdx * 0.42,
            orbitSpeed: 0.45 + mIdx * 0.14,
            phaseOffset: mIdx * 1.45,
            illuminated: isIlluminated || (mod.status === 'in_progress' && mIdx === 0),
            color: mIdx % 2 === 0 ? '#E2E8F0' : theme.accent,
          }));

        planets.push({
          id: `${rm.id ?? rmIdx}-${mod.id}`,
          roadmapId: rm.id ?? '',
          title: mod.title,
          description: mod.description,
          phaseName: phase.name,
          status: mod.status,
          dependencyType: mod.dependencyType,
          prerequisites: mod.prerequisites ?? [],
          exercises: mod.exercises ?? [],
          projectIdea: mod.projectIdea,
          assessmentTopic: mod.assessmentTopic,
          estimatedHours: mod.estimatedHours || 10,
          xpReward: mod.xpReward || 120,
          orbitRadius,
          orbitSpeed: Math.max(0.05, 0.24 - flatModuleIdx * 0.02),
          phaseOffset: flatModuleIdx * 1.35 + rmIdx * 0.9,
          size: planetSize,
          color: theme.color,
          accentColor: theme.accent,
          hasRing: phase.name === 'Advanced' || phase.name === 'Capstone & Deployment',
          illuminated: isIlluminated,
          moons,
          rawModule: mod,
        });
        flatModuleIdx += 1;
      }
    }

    const constellationComplete =
      rm.progressPercent >= 100 ||
      rm.status === 'completed' ||
      completedConstellations.has(rm.targetSkill);

    galaxy.suns.push({
      id: `sun-${rm.id ?? rmIdx}`,
      roadmapId: rm.id ?? '',
      title: rm.title,
      targetSkill: rm.targetSkill,
      galaxyId: galaxy.id,
      position: sunPos,
      progressPercent: rm.progressPercent,
      constellationComplete,
      starColor: palette.coreColor,
      coronaColor: palette.armColor,
      planets,
      isStarterPreview: rm.isStarterPreview,
    });
  });

  const galaxies = Array.from(galaxyMap.values());
  const totalStarsIlluminated = galaxies.reduce(
    (acc, g) =>
      acc + g.suns.reduce((sAcc, s) => sAcc + s.planets.filter((p) => p.illuminated).length, 0),
    0,
  );
  const totalConstellations = galaxies.reduce(
    (acc, g) => acc + g.suns.filter((s) => s.constellationComplete).length,
    0,
  );

  return { galaxies, totalStarsIlluminated, totalConstellations };
}

export interface EvolutionStageMeta {
  id: EvolutionStageId;
  title: string;
  subtitle: string;
  requirement: string;
  accent: string;
  outfitName: string;
  perks: string;
}

export const EVOLUTION_STAGES: EvolutionStageMeta[] = [
  {
    id: 'ANVESHAK',
    title: 'Anveshak',
    subtitle: 'Stage 1 · Beginner Explorer',
    requirement: 'Starting stage for every explorer entering Naksh Lok',
    accent: '#26C7E8',
    outfitName: 'Explorer Tunic',
    perks: 'Access to Drishti vision & Hamsa companion',
  },
  {
    id: 'SADHAK',
    title: 'Sadhak',
    subtitle: 'Stage 2 · Disciplined Learner',
    requirement: 'Reach 450 XP through real lessons & quests',
    accent: '#38BDF8',
    outfitName: 'Sadhak Starlight Cloak',
    perks: 'Unlocks Kavach streak shield & Garuda companion',
  },
  {
    id: 'YODDHA',
    title: 'Yoddha',
    subtitle: 'Stage 3 · Skilled Challenger',
    requirement: '1,400+ XP and 1 mastered constellation or Boss victory',
    accent: '#7654DA',
    outfitName: 'Yoddha Nebula Armor',
    perks: 'Unlocks Astra boss challenges & Tejas XP boost',
  },
  {
    id: 'DHANURDHAR',
    title: 'Dhanurdhar',
    subtitle: 'Stage 4 · Advanced Master',
    requirement: '2,600+ XP and 2 constellations or Boss victories',
    accent: '#F59E0B',
    outfitName: 'Dhanurdhar Celestial Mantle',
    perks: 'Equips luminous Cosmic Bow & Garuda Gati fast travel',
  },
  {
    id: 'ARJUN',
    title: 'Arjun',
    subtitle: 'Stage 5 · Legendary Achiever',
    requirement: '4,500+ XP, 3 constellations & 3 Boss victories',
    accent: '#F2BB58',
    outfitName: 'Arjun Sovereign Radiance',
    perks: 'Full celestial crown, aura halo & Celestial Dragon bond',
  },
];

export interface PowerMeta {
  id: PowerId;
  tagline: string;
  description: string;
  unlockHint: string;
  color: string;
}

export const POWERS_CATALOG: PowerMeta[] = [
  {
    id: 'Drishti',
    tagline: 'Prerequisite Cosmic Vision',
    description: 'Reveals glowing dependency beams between planets in 3D space so you always see what unlocks next.',
    unlockHint: 'Unlocked from Day 1',
    color: '#26C7E8',
  },
  {
    id: 'Smriti',
    tagline: 'Memory & Revision Synthesis',
    description: 'Summons instant concept hints in Boss Battles and guides spaced-repetition recall.',
    unlockHint: 'Reach 300 XP or illuminate 2 stars',
    color: '#38BDF8',
  },
  {
    id: 'Kavach',
    tagline: 'Streak & Focus Shield',
    description: 'Protects your daily learning momentum and restores unbroken focus if you miss a cycle.',
    unlockHint: 'Reach 500 XP (Sadhak stage)',
    color: '#10B981',
  },
  {
    id: 'Astra',
    tagline: 'Guardian Boss Key',
    description: 'Unlocks high-stakes Guardian Boss encounters for rapid XP, badges, and companion bonds.',
    unlockHint: 'Reach 900 XP or defeat 1 Boss',
    color: '#7654DA',
  },
  {
    id: 'Tejas',
    tagline: 'Radiant Challenge Surge',
    description: 'Activates +25% bonus XP during Boss Battles and mastery assessments.',
    unlockHint: 'Reach 1,400 XP or complete 1 constellation',
    color: '#F2BB58',
  },
  {
    id: 'Garuda Gati',
    tagline: 'Hyper-Orbit Fast Travel',
    description: 'Instant zero-delay camera warp directly to any Galaxy, Sun, or Planet across Naksh Lok.',
    unlockHint: 'Reach 2,200 XP or defeat 2 Bosses',
    color: '#EC4899',
  },
];

export interface CompanionMeta {
  id: CompanionId;
  archetype: string;
  personality: string;
  blessing: string;
  primaryColor: string;
  accentColor: string;
  unlockHint: string;
}

export const COMPANIONS_CATALOG: CompanionMeta[] = [
  {
    id: 'Hamsa',
    archetype: 'Celestial Swan of Discernment',
    personality: 'Serene, analytical, and graceful—separates noise from signal.',
    blessing: '+10% clarity on foundation modules',
    primaryColor: '#F8FAFC',
    accentColor: '#F2BB58',
    unlockHint: 'Starter companion',
  },
  {
    id: 'Garuda',
    archetype: 'Solar Eagle of Velocity',
    personality: 'Bold, sharp-eyed, and fearless across vast skill frontiers.',
    blessing: 'Enhances rapid exploration & momentum',
    primaryColor: '#F59E0B',
    accentColor: '#DC2626',
    unlockHint: '400 XP or 3 illuminated stars',
  },
  {
    id: 'Phoenix',
    archetype: 'Immortal Starfire Bird',
    personality: 'Resilient and inspiring—turns every debugging setback into mastery.',
    blessing: 'Boosts recovery after tough quizzes',
    primaryColor: '#FB923C',
    accentColor: '#FDE047',
    unlockHint: '900 XP or 1 Boss victory',
  },
  {
    id: 'Airavata',
    archetype: 'Cloud-Born Cosmic Guardian',
    personality: 'Steady, mighty, and grounded—supports deep architectural projects.',
    blessing: 'Anchors long-horizon capstone builds',
    primaryColor: '#E2E8F0',
    accentColor: '#26C7E8',
    unlockHint: '1,500 XP or 1 constellation',
  },
  {
    id: 'Pegasus',
    archetype: 'Starlight Winged Steed',
    personality: 'Swift and imaginative—bridges cross-disciplinary domains.',
    blessing: 'Accelerates multi-galaxy exploration',
    primaryColor: '#CBD5E1',
    accentColor: '#7654DA',
    unlockHint: '2,400 XP or 2 Boss victories',
  },
  {
    id: 'Celestial Dragon',
    archetype: 'Sovereign Nebula Wyrm',
    personality: 'Ancient, luminous, and legendary—signifies true polymath mastery.',
    blessing: 'Legendary aura across all cosmic sectors',
    primaryColor: '#10B981',
    accentColor: '#F2BB58',
    unlockHint: '3,800 XP or 3 Boss victories',
  },
];

export const BOSS_CATALOG: BossBattleDefinition[] = [
  {
    id: 'boss-syntax-leviathan',
    name: 'Syntax Leviathan',
    domain: 'Programming',
    title: 'Keeper of Clean Architecture & Runtime Truth',
    hp: 100,
    xpReward: 280,
    unlockPower: 'Astra',
    unlockCompanion: 'Phoenix',
  },
  {
    id: 'boss-matrix-colossus',
    name: 'Matrix Colossus',
    domain: 'Mathematics',
    title: 'Titan of Linear Spaces, Probability & Proofs',
    hp: 100,
    xpReward: 300,
    unlockPower: 'Tejas',
    unlockCompanion: 'Airavata',
  },
  {
    id: 'boss-cipher-sentinel',
    name: 'Cipher Sentinel',
    domain: 'Cybersecurity',
    title: 'Warden of Zero-Trust & Cryptographic Defense',
    hp: 100,
    xpReward: 310,
    unlockPower: 'Kavach',
    unlockCompanion: 'Pegasus',
  },
  {
    id: 'boss-neural-titan',
    name: 'Neural Titan',
    domain: 'AI',
    title: 'Sovereign of Embeddings, Attention & Agents',
    hp: 120,
    xpReward: 340,
    unlockPower: 'Garuda Gati',
    unlockCompanion: 'Celestial Dragon',
  },
  {
    id: 'boss-logic-sphinx',
    name: 'Logic Sphinx',
    domain: 'Logical Reasoning',
    title: 'Oracle of Deduction, Invariants & Strategy',
    hp: 100,
    xpReward: 260,
    unlockPower: 'Smriti',
    unlockCompanion: 'Garuda',
  },
];

let activeAudioElement: HTMLAudioElement | null = null;

export function stopCharacterSpeech(): void {
  if (activeAudioElement) {
    activeAudioElement.pause();
    activeAudioElement = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export async function speakCharacterLine(
  text: string,
  character: 'hanuman' | 'madhav',
  onEnd?: () => void,
): Promise<void> {
  stopCharacterSpeech();
  const cleanText = text.trim();
  if (!cleanText) {
    onEnd?.();
    return;
  }

  try {
    const res = await fetch('/api/ai/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: cleanText, character }),
    });
    const data = (await res.json()) as { audioBase64?: string | null; mimeType?: string | null };
    if (data.audioBase64) {
      const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
      activeAudioElement = audio;
      audio.onended = () => {
        activeAudioElement = null;
        onEnd?.();
      };
      audio.onerror = () => {
        activeAudioElement = null;
        fallbackBrowserSpeech(cleanText, character, onEnd);
      };
      await audio.play();
      return;
    }
  } catch {
    // Fall back to browser SpeechSynthesis below
  }

  fallbackBrowserSpeech(cleanText, character, onEnd);
}

function fallbackBrowserSpeech(
  text: string,
  character: 'hanuman' | 'madhav',
  onEnd?: () => void,
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return;
  }
  try {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.pitch = character === 'hanuman' ? 1.22 : 0.96;
    utterance.rate = character === 'hanuman' ? 1.04 : 0.95;
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utterance);
  } catch {
    onEnd?.();
  }
}
