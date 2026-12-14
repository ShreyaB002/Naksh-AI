import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Compass,
  Crown,
  Eye,
  EyeOff,
  Globe,
  MessageCircle,
  RotateCcw,
  Sparkles,
  Star,
  Swords,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import type {
  BossBattleDefinition,
  CompanionId,
  LearningRoadmap,
  LokProgression,
  RoadmapModule,
  UserProfile,
} from '../types/naksh';
import {
  buildCosmicUniverse,
  type CosmicGalaxyNode,
  type CosmicMoonNode,
  type CosmicPlanetNode,
  type CosmicSunNode,
} from './nakshlok/cosmicHierarchy';
import CosmicUniverseCanvas, { type CameraFocusLevel } from './nakshlok/CosmicUniverseCanvas';
import CosmicFallback2D from './nakshlok/CosmicFallback2D';
import BalHanumanDock from './nakshlok/BalHanumanDock';
import MadhavGuideModal from './nakshlok/MadhavGuideModal';
import BossBattleArena from './nakshlok/BossBattleArena';
import PowersAndEvolutionDrawer from './nakshlok/PowersAndEvolutionDrawer';
import MultiplayerHub from './nakshlok/MultiplayerHub';

interface AdventureUniverse3DProps {
  userProfile: UserProfile;
  roadmaps: LearningRoadmap[];
  lokProgression: LokProgression;
  onCompleteQuest: (roadmap: LearningRoadmap, mod: RoadmapModule) => Promise<void>;
  onUpdateLok: (nextLok: LokProgression) => Promise<void>;
  onBossVictory: (boss: BossBattleDefinition, xpEarned: number) => Promise<void>;
  onSwitchToLearning: () => void;
  onCreateRoadmap: () => void;
  onOpenDiscovery: () => void;
}

const hasWebGLSupport = (() => {
  if (typeof document === 'undefined') return true;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (gl) {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return true;
    }
    return false;
  } catch {
    return false;
  }
})();

export function AdventureUniverse3D({
  userProfile,
  roadmaps,
  lokProgression,
  onCompleteQuest,
  onUpdateLok,
  onBossVictory,
  onSwitchToLearning,
  onCreateRoadmap,
  onOpenDiscovery,
}: AdventureUniverse3DProps) {
  const universe = useMemo(
    () => buildCosmicUniverse(roadmaps, lokProgression),
    [roadmaps, lokProgression],
  );

  const [focusLevel, setFocusLevel] = useState<CameraFocusLevel>('universe');
  const [selectedGalaxyId, setSelectedGalaxyId] = useState<string | null>(
    universe.galaxies[0]?.id ?? null,
  );
  const [selectedSunId, setSelectedSunId] = useState<string | null>(
    universe.galaxies[0]?.suns[0]?.id ?? null,
  );
  const [selectedPlanetId, setSelectedPlanetId] = useState<string | null>(null);
  const [selectedMoon, setSelectedMoon] = useState<CosmicMoonNode | null>(null);

  const [use2DMode, setUse2DMode] = useState(!hasWebGLSupport);
  const [drishtiEnabled, setDrishtiEnabled] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [completing, setCompleting] = useState(false);

  // Interactive Overlay States
  const [hanumanOpen, setHanumanOpen] = useState(false);
  const [madhavOpen, setMadhavOpen] = useState(false);
  const [madhavTopic, setMadhavTopic] = useState('Cosmic Path');
  const [madhavContext, setMadhavContext] = useState('');
  const [madhavMistake, setMadhavMistake] = useState('');
  const [bossOpen, setBossOpen] = useState(false);
  const [powersOpen, setPowersOpen] = useState(false);
  const [multiplayerOpen, setMultiplayerOpen] = useState(false);

  const activeGalaxy =
    universe.galaxies.find((g) => g.id === selectedGalaxyId) ?? universe.galaxies[0] ?? null;
  const activeSun =
    activeGalaxy?.suns.find((s) => s.id === selectedSunId) ??
    universe.galaxies.flatMap((g) => g.suns).find((s) => s.id === selectedSunId) ??
    activeGalaxy?.suns[0] ??
    null;
  const activePlanet =
    activeSun?.planets.find((p) => p.id === selectedPlanetId) ??
    universe.galaxies
      .flatMap((g) => g.suns)
      .flatMap((s) => s.planets)
      .find((p) => p.id === selectedPlanetId) ??
    null;

  const activeRoadmap =
    roadmaps.find((r) => r.id === activeSun?.roadmapId) ?? roadmaps[0] ?? null;

  const handleSelectGalaxy = (galaxy: CosmicGalaxyNode) => {
    setSelectedGalaxyId(galaxy.id);
    setSelectedSunId(galaxy.suns[0]?.id ?? null);
    setSelectedPlanetId(null);
    setSelectedMoon(null);
    setFocusLevel('galaxy');
  };

  const handleSelectSun = (sun: CosmicSunNode) => {
    setSelectedGalaxyId(sun.galaxyId);
    setSelectedSunId(sun.id);
    setSelectedPlanetId(null);
    setSelectedMoon(null);
    setFocusLevel('sun');
  };

  const handleSelectPlanet = (planet: CosmicPlanetNode, sun: CosmicSunNode) => {
    setSelectedGalaxyId(sun.galaxyId);
    setSelectedSunId(sun.id);
    setSelectedPlanetId(planet.id);
    setSelectedMoon(null);
    setFocusLevel('planet');
  };

  const handleSelectMoon = (moon: CosmicMoonNode, planet: CosmicPlanetNode) => {
    const parentSun = universe.galaxies
      .flatMap((g) => g.suns)
      .find((s) => s.planets.some((p) => p.id === planet.id));
    if (parentSun) {
      setSelectedGalaxyId(parentSun.galaxyId);
      setSelectedSunId(parentSun.id);
    }
    setSelectedPlanetId(planet.id);
    setSelectedMoon(moon);
    setFocusLevel('planet');
  };

  const handleReturnUp = () => {
    if (focusLevel === 'planet') {
      setSelectedPlanetId(null);
      setSelectedMoon(null);
      setFocusLevel('sun');
    } else if (focusLevel === 'sun') {
      setFocusLevel('galaxy');
    } else {
      setFocusLevel('universe');
    }
  };

  const handleQuestComplete = async () => {
    if (!activePlanet || !activeRoadmap || activeSun?.isStarterPreview || completing) return;
    setCompleting(true);
    try {
      await onCompleteQuest(activeRoadmap, activePlanet.rawModule);
    } finally {
      setCompleting(false);
    }
  };

  const openMadhavForTopic = (topic: string, context: string, mistake = '') => {
    setMadhavTopic(topic);
    setMadhavContext(context);
    setMadhavMistake(mistake);
    setMadhavOpen(true);
  };

  const handleSelectCompanion = async (companion: CompanionId) => {
    await onUpdateLok({ ...lokProgression, activeCompanion: companion });
  };

  const handleSelectOutfit = async (outfit: string) => {
    await onUpdateLok({ ...lokProgression, activeOutfit: outfit });
  };

  const handleUpdateCollegeAndFriends = async (updates: {
    college?: string;
    friends?: string[];
  }) => {
    await onUpdateLok({
      ...lokProgression,
      ...(updates.college !== undefined ? { college: updates.college } : {}),
      ...(updates.friends !== undefined ? { friends: updates.friends } : {}),
    });
  };

  return (
    <div className="relative h-[calc(100vh-88px)] min-h-[600px] w-full rounded-xl overflow-hidden border border-[#263D78] bg-[#080D1E]">
      {/* Minimal Top-Left Astronomical Telemetry & Hierarchy Breadcrumb */}
      <div className="absolute top-4 left-4 z-20 flex flex-wrap items-center gap-3 px-4 py-2.5 rounded-xl bg-[#10172F]/95 border border-[#263D78] text-xs">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#F2BB58]">
            NAKSH LOK · {lokProgression.evolutionStage}
          </p>
          <p className="font-semibold text-white">
            {activePlanet
              ? `Planet ${activePlanet.title}`
              : activeSun
                ? `${activeSun.targetSkill} System`
                : activeGalaxy?.name || 'Cosmic Observatory'}
          </p>
        </div>
        <div className="h-6 w-px bg-[#263D78]" />
        <div className="flex items-center gap-3 font-mono text-slate-200 tabular-nums">
          <span className="text-[#26C7E8] flex items-center gap-1">
            <Trophy className="w-3.5 h-3.5 text-[#F2BB58]" />
            {userProfile.xp} XP
          </span>
          <span className="text-[#F2BB58] flex items-center gap-1">
            <Star className="w-3.5 h-3.5" />
            {universe.totalStarsIlluminated} Stars
          </span>
          <span className="hidden md:inline text-slate-300">
            Companion: {lokProgression.activeCompanion}
          </span>
        </div>

        {focusLevel !== 'universe' && (
          <button
            type="button"
            onClick={handleReturnUp}
            className="ml-1 px-2.5 py-1 rounded-lg border border-[#26C7E8]/40 bg-[#26C7E8]/15 text-[#26C7E8] text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
        )}
      </div>

      {/* Top-Right View Toggle (3D Universe / 2D Star Chart) */}
      <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setDrishtiEnabled((v) => !v)}
          className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer inline-flex items-center gap-1.5 ${
            drishtiEnabled
              ? 'bg-[#10172F]/95 border-[#26C7E8] text-[#26C7E8]'
              : 'bg-[#10172F]/95 border-[#263D78] text-slate-300'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          Drishti
        </button>
        <button
          type="button"
          onClick={() => setUse2DMode((v) => !v)}
          className="px-3 py-1.5 rounded-lg bg-[#10172F]/95 border border-[#263D78] text-xs font-medium text-slate-200 hover:border-[#26C7E8] cursor-pointer inline-flex items-center gap-1.5"
        >
          <Globe className="w-3.5 h-3.5 text-[#26C7E8]" />
          {use2DMode ? '3D Universe' : '2D Star Chart'}
        </button>
      </div>

      {/* Primary Viewport: 3D Cosmic Universe or 2D Orbital Map */}
      {use2DMode ? (
        <CosmicFallback2D
          universe={universe}
          selectedPlanetId={selectedPlanetId}
          drishtiEnabled={drishtiEnabled}
          onSelectGalaxy={handleSelectGalaxy}
          onSelectSun={handleSelectSun}
          onSelectPlanet={handleSelectPlanet}
          onSelectMoon={handleSelectMoon}
        />
      ) : (
        <CosmicUniverseCanvas
          universe={universe}
          focusLevel={focusLevel}
          selectedGalaxyId={selectedGalaxyId}
          selectedSunId={selectedSunId}
          selectedPlanetId={selectedPlanetId}
          drishtiEnabled={drishtiEnabled}
          evolutionStage={lokProgression.evolutionStage}
          activeCompanion={lokProgression.activeCompanion}
          onSelectGalaxy={handleSelectGalaxy}
          onSelectSun={handleSelectSun}
          onSelectPlanet={handleSelectPlanet}
          onSelectMoon={handleSelectMoon}
          onClickBalHanuman={() => setHanumanOpen(true)}
          onWebGLFailure={() => setUse2DMode(true)}
        />
      )}

      {/* Collapsible Bottom Control Dock (Zero Center Occlusion) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(980px,95vw)] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="mb-1 px-3 py-1 rounded-t-lg bg-[#10172F]/95 border border-b-0 border-[#263D78] text-[11px] font-mono text-slate-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
        >
          {dockCollapsed ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
          <span>{dockCollapsed ? 'Show Controls' : 'Hide Controls'}</span>
        </button>

        {!dockCollapsed && (
          <div className="w-full rounded-xl bg-[#10172F]/96 border border-[#263D78] p-3.5 shadow-2xl space-y-3">
            {/* Active Planet / Moon Inspector OR Starter Prompt */}
            {activePlanet ? (
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[#263D78]">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#F2BB58]">
                    <span>{activePlanet.phaseName.toUpperCase()}</span>
                    <span>·</span>
                    <span>+{activePlanet.xpReward} XP</span>
                    <span>·</span>
                    <span>{activePlanet.estimatedHours}h</span>
                    {selectedMoon && (
                      <>
                        <span>·</span>
                        <span className="text-[#26C7E8]">Moon: {selectedMoon.title}</span>
                      </>
                    )}
                  </div>
                  <h3 className="font-display text-base font-bold text-white truncate">
                    {activePlanet.title}
                  </h3>
                  <p className="text-xs text-slate-300 line-clamp-2">
                    {selectedMoon
                      ? `Subskill Focus (${selectedMoon.title}) — Project: ${activePlanet.projectIdea}`
                      : activePlanet.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      openMadhavForTopic(
                        activePlanet.title,
                        `${activePlanet.description} Project: ${activePlanet.projectIdea}`,
                      )
                    }
                    className="px-3 py-1.5 rounded-lg border border-[#26C7E8]/50 bg-[#26C7E8]/15 text-xs font-medium text-[#26C7E8] cursor-pointer"
                  >
                    Ask Madhav
                  </button>
                  {activeSun?.isStarterPreview ? (
                    <button
                      type="button"
                      onClick={onCreateRoadmap}
                      className="px-3.5 py-1.5 rounded-lg bg-[#F2BB58] text-[#10172F] font-bold text-xs cursor-pointer"
                    >
                      Build My Real Roadmap
                    </button>
                  ) : activePlanet.illuminated ? (
                    <span className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-xs font-medium text-emerald-300 inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" /> Star Illuminated
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={completing}
                      onClick={() => void handleQuestComplete()}
                      className="px-3.5 py-1.5 rounded-lg bg-[#F2BB58] text-[#10172F] font-bold text-xs hover:bg-[#fbcd74] cursor-pointer"
                    >
                      {completing ? 'Illuminating...' : `Illuminate Star (+${activePlanet.xpReward} XP)`}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#263D78] text-xs text-slate-300">
                <span>
                  Drag to orbit · Scroll to zoom · Click Galaxies, Suns, Planets &amp; Moons to explore your skill universe.
                </span>
                {roadmaps.length === 0 && (
                  <button
                    type="button"
                    onClick={onCreateRoadmap}
                    className="px-3 py-1 rounded-lg bg-[#26C7E8] text-[#10172F] font-bold text-xs cursor-pointer"
                  >
                    Create Your Own Roadmap
                  </button>
                )}
              </div>
            )}

            {/* Bottom Action Bar: Systems + Gatekeeper + Madhav + Bosses + Powers + Guild */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              {/* Galaxy / Sun Switcher */}
              <div className="flex flex-wrap items-center gap-1.5">
                {universe.galaxies.flatMap((g) => g.suns).map((sun) => (
                  <button
                    key={sun.id}
                    type="button"
                    onClick={() => handleSelectSun(sun)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer border transition-colors ${
                      activeSun?.id === sun.id && focusLevel !== 'universe'
                        ? 'bg-[#F2BB58]/20 border-[#F2BB58] text-[#F2BB58]'
                        : 'bg-[#0B1022] border-[#263D78] text-slate-300 hover:text-white'
                    }`}
                  >
                    {sun.targetSkill} ({sun.progressPercent}%)
                  </button>
                ))}
              </div>

              {/* Signature NAKSH LOK Feature Triggers */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setHanumanOpen((v) => !v)}
                  className="px-2.5 py-1.5 rounded-lg border border-[#F2BB58]/50 bg-[#F2BB58]/15 text-[#F2BB58] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Bal Hanuman
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openMadhavForTopic(
                      activePlanet?.title || activeSun?.targetSkill || 'Learning Strategy',
                      activeRoadmap?.summary || 'Guide me on the next highest-leverage step.',
                    )
                  }
                  className="px-2.5 py-1.5 rounded-lg border border-[#26C7E8]/50 bg-[#26C7E8]/15 text-[#26C7E8] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Compass className="w-3.5 h-3.5" />
                  Madhav
                </button>
                <button
                  type="button"
                  onClick={() => setBossOpen(true)}
                  className="px-2.5 py-1.5 rounded-lg border border-[#7654DA] bg-[#7654DA]/25 text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Swords className="w-3.5 h-3.5 text-[#F2BB58]" />
                  Boss Arena
                </button>
                <button
                  type="button"
                  onClick={() => setPowersOpen(true)}
                  className="px-2.5 py-1.5 rounded-lg border border-white/15 bg-white/5 text-slate-200 hover:border-[#26C7E8] text-xs font-medium cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Crown className="w-3.5 h-3.5 text-[#F2BB58]" />
                  Evolution &amp; Powers
                </button>
                <button
                  type="button"
                  onClick={() => setMultiplayerOpen(true)}
                  className="px-2.5 py-1.5 rounded-lg border border-white/15 bg-white/5 text-slate-200 hover:border-[#26C7E8] text-xs font-medium cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Users className="w-3.5 h-3.5 text-[#26C7E8]" />
                  Guild
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPlanetId(null);
                    setSelectedMoon(null);
                    setFocusLevel('universe');
                  }}
                  title="Reset camera to Universe overview"
                  className="p-1.5 rounded-lg border border-[#263D78] text-slate-300 hover:text-white cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onSwitchToLearning}
                  className="px-3 py-1.5 rounded-lg bg-[#263D78] text-xs font-semibold text-white hover:bg-[#33519B] cursor-pointer inline-flex items-center gap-1"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#26C7E8]" />
                  Learning
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Interactive Gatekeeper: Bal Hanuman */}
      <BalHanumanDock
        isOpen={hanumanOpen}
        onClose={() => setHanumanOpen(false)}
        learnerName={userProfile.displayName}
        evolutionStage={lokProgression.evolutionStage}
        xp={userProfile.xp}
        streak={userProfile.streak}
        roadmapsCount={roadmaps.length}
        completedStars={universe.totalStarsIlluminated}
        activeGalaxy={activeGalaxy?.name}
        activePlanet={activePlanet?.title}
        onNavigateDiscovery={onOpenDiscovery}
      />

      {/* Personal Guide: Madhav */}
      <MadhavGuideModal
        isOpen={madhavOpen}
        onClose={() => setMadhavOpen(false)}
        learnerName={userProfile.displayName}
        initialTopic={madhavTopic}
        initialContext={madhavContext}
        initialMistake={madhavMistake}
        roadmapSummary={activeRoadmap?.summary}
      />

      {/* Interactive Boss Battles */}
      <BossBattleArena
        isOpen={bossOpen}
        onClose={() => setBossOpen(false)}
        learnerLevel={userProfile.level}
        evolutionStage={lokProgression.evolutionStage}
        unlockedPowers={lokProgression.unlockedPowers}
        defeatedBosses={lokProgression.defeatedBosses}
        targetSkillContext={activeSun?.targetSkill}
        onVictory={onBossVictory}
        onAskMadhavMistake={(topic, mistakeSummary) => {
          setBossOpen(false);
          openMadhavForTopic(topic, mistakeSummary, mistakeSummary);
        }}
      />

      {/* Powers, Evolution Stages & Mythological Companions */}
      <PowersAndEvolutionDrawer
        isOpen={powersOpen}
        onClose={() => setPowersOpen(false)}
        profile={userProfile}
        lok={lokProgression}
        universe={universe}
        drishtiEnabled={drishtiEnabled}
        onToggleDrishti={() => setDrishtiEnabled((v) => !v)}
        onSelectCompanion={handleSelectCompanion}
        onSelectOutfit={handleSelectOutfit}
        onFastTravelGalaxy={(galaxy) => {
          handleSelectGalaxy(galaxy);
        }}
        onOpenBossArena={() => setBossOpen(true)}
        onOpenMadhavRevision={() =>
          openMadhavForTopic(
            activePlanet?.title || activeSun?.targetSkill || 'Spaced Revision',
            'Help me review key concepts and strengthen retention with Smriti revision.',
          )
        }
      />

      {/* Multiplayer Guild: Global, College, Friends & Weekly Team Challenges */}
      <MultiplayerHub
        isOpen={multiplayerOpen}
        onClose={() => setMultiplayerOpen(false)}
        profile={userProfile}
        lok={lokProgression}
        onUpdateCollegeAndFriends={handleUpdateCollegeAndFriends}
      />
    </div>
  );
}
