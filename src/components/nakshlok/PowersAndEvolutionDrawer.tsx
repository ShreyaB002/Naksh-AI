import { Suspense, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Check, Compass, Crown, Lock, Sparkles, X, Zap } from 'lucide-react';
import type { CompanionId, LokProgression, PowerId, UserProfile } from '../../types/naksh';
import {
  COMPANIONS_CATALOG,
  type CosmicGalaxyNode,
  type CosmicUniverseModel,
  EVOLUTION_STAGES,
  POWERS_CATALOG,
} from './cosmicHierarchy';
import { LearnerAvatar3D, MythologicalCompanion3D } from './CharacterModels3D';

interface PowersAndEvolutionDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  lok: LokProgression;
  universe: CosmicUniverseModel;
  drishtiEnabled: boolean;
  onToggleDrishti: () => void;
  onSelectCompanion: (companion: CompanionId) => Promise<void>;
  onSelectOutfit: (outfit: string) => Promise<void>;
  onFastTravelGalaxy: (galaxy: CosmicGalaxyNode) => void;
  onOpenBossArena: () => void;
  onOpenMadhavRevision: () => void;
}

export default function PowersAndEvolutionDrawer({
  isOpen,
  onClose,
  profile,
  lok,
  universe,
  drishtiEnabled,
  onToggleDrishti,
  onSelectCompanion,
  onSelectOutfit,
  onFastTravelGalaxy,
  onOpenBossArena,
  onOpenMadhavRevision,
}: PowersAndEvolutionDrawerProps) {
  const [tab, setTab] = useState<'evolution' | 'powers' | 'companions'>('evolution');
  const [previewStage, setPreviewStage] = useState(lok.evolutionStage);
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!isOpen) return null;

  const currentStageIndex = EVOLUTION_STAGES.findIndex((s) => s.id === lok.evolutionStage);

  const handlePowerAction = (powerId: PowerId) => {
    if (!lok.unlockedPowers.includes(powerId)) return;
    if (powerId === 'Drishti') {
      onToggleDrishti();
    } else if (powerId === 'Astra' || powerId === 'Tejas') {
      onClose();
      onOpenBossArena();
    } else if (powerId === 'Smriti') {
      onClose();
      onOpenMadhavRevision();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70">
      <div className="w-full max-w-4xl rounded-2xl border border-[#26C7E8]/35 bg-[#10172F] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-white/10 bg-[#172145]">
          <div className="flex items-center gap-2.5">
            <Crown className="w-5 h-5 text-[#F2BB58]" />
            <div>
              <h3 className="text-base font-bold text-white">Evolution, Cosmic Powers &amp; Companions</h3>
              <p className="text-xs text-slate-300">
                Current Stage: <span className="text-[#F2BB58] font-semibold">{lok.evolutionStage}</span> · {profile.xp} XP · {lok.completedConstellations.length} Constellations
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {(['evolution', 'powers', 'companions'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize border cursor-pointer ${
                  tab === t
                    ? 'border-[#26C7E8] bg-[#26C7E8]/20 text-white'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:text-white'
                }`}
              >
                {t}
              </button>
            ))}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg border border-white/10 text-slate-300 hover:text-white cursor-pointer ml-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto flex-1">
          {tab === 'evolution' && (
            <div className="grid md:grid-cols-[260px_1fr] gap-5">
              {/* 3D Preview Stage */}
              <div className="rounded-xl border border-white/15 bg-[#090E20] p-4 flex flex-col items-center">
                <span className="text-[11px] uppercase tracking-wider text-[#26C7E8] font-semibold">
                  3D Armor Preview · {previewStage}
                </span>
                <div className="h-56 w-full">
                  <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0.25, 2.3], fov: 42 }}>
                    <ambientLight intensity={0.75} />
                    <directionalLight position={[2, 3, 3]} intensity={1.9} />
                    <pointLight position={[-2, 1, 2]} intensity={1.3} color="#7654DA" />
                    <Suspense fallback={null}>
                      <LearnerAvatar3D stage={previewStage} position={[0, -0.1, 0]} scale={1.15} />
                    </Suspense>
                    <OrbitControls enableZoom={false} enablePan={false} />
                  </Canvas>
                </div>
                <p className="text-xs text-slate-400 text-center">
                  Active Outfit: <span className="text-white font-medium">{lok.activeOutfit}</span>
                </p>
              </div>

              {/* 5 Evolution Stages */}
              <div className="space-y-3">
                {EVOLUTION_STAGES.map((stage, idx) => {
                  const unlocked = idx <= currentStageIndex;
                  const isActiveOutfit = lok.activeOutfit === stage.outfitName;
                  return (
                    <div
                      key={stage.id}
                      onMouseEnter={() => setPreviewStage(stage.id)}
                      className={`rounded-xl border p-3.5 transition-colors ${
                        unlocked
                          ? 'border-[#26C7E8]/40 bg-[#0B1228]'
                          : 'border-white/10 bg-[#0B1228]/50 opacity-70'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: stage.accent }}
                            />
                            <h4 className="text-sm font-bold text-white">{stage.title}</h4>
                            <span className="text-xs text-slate-400">{stage.subtitle}</span>
                          </div>
                          <p className="text-xs text-slate-300 mt-1">{stage.perks}</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">Unlock: {stage.requirement}</p>
                        </div>

                        {unlocked ? (
                          <button
                            type="button"
                            disabled={busyId === stage.outfitName}
                            onClick={async () => {
                              setBusyId(stage.outfitName);
                              try {
                                await onSelectOutfit(stage.outfitName);
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                              isActiveOutfit
                                ? 'border-[#F2BB58] bg-[#F2BB58]/20 text-[#F2BB58]'
                                : 'border-[#26C7E8]/50 bg-[#26C7E8]/15 text-white'
                            }`}
                          >
                            {isActiveOutfit ? 'Equipped' : 'Equip Outfit'}
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                            <Lock className="w-3.5 h-3.5" /> Locked
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'powers' && (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {POWERS_CATALOG.map((power) => {
                  const unlocked = lok.unlockedPowers.includes(power.id);
                  const isDrishtiActive = power.id === 'Drishti' && drishtiEnabled;
                  return (
                    <div
                      key={power.id}
                      className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                        unlocked ? 'border-white/20 bg-[#0A1022]' : 'border-white/10 bg-[#0A1022]/50 opacity-70'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span
                            className="text-sm font-bold"
                            style={{ color: power.color }}
                          >
                            {power.id}
                          </span>
                          {unlocked ? (
                            <Zap className="w-4 h-4 text-[#F2BB58]" />
                          ) : (
                            <Lock className="w-4 h-4 text-slate-500" />
                          )}
                        </div>
                        <p className="text-xs font-medium text-white mt-0.5">{power.tagline}</p>
                        <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{power.description}</p>
                      </div>

                      <div className="pt-2 border-t border-white/10">
                        {!unlocked ? (
                          <span className="text-[11px] text-slate-400">Unlock: {power.unlockHint}</span>
                        ) : power.id === 'Garuda Gati' ? (
                          <div className="space-y-1.5">
                            <span className="text-[11px] text-pink-300 font-semibold block">
                              Instant Warp Destination:
                            </span>
                            <div className="flex flex-wrap gap-1">
                              {universe.galaxies.map((g) => (
                                <button
                                  key={g.id}
                                  type="button"
                                  onClick={() => {
                                    onFastTravelGalaxy(g);
                                    onClose();
                                  }}
                                  className="px-2 py-1 rounded bg-pink-500/15 border border-pink-400/40 text-[11px] text-pink-100 cursor-pointer hover:bg-pink-500/25"
                                >
                                  {g.name.replace(' Galaxy', '')}
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : power.id === 'Kavach' ? (
                          <span className="text-[11px] text-emerald-300 font-medium inline-flex items-center gap-1">
                            <Check className="w-3.5 h-3.5" /> Active on Streaks &amp; Boss Shields
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handlePowerAction(power.id)}
                            className={`w-full py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                              isDrishtiActive
                                ? 'border-[#26C7E8] bg-[#26C7E8]/25 text-white'
                                : 'border-white/20 bg-white/5 text-slate-100 hover:border-[#26C7E8]'
                            }`}
                          >
                            {power.id === 'Drishti'
                              ? drishtiEnabled
                                ? 'Drishti Beams: ON'
                                : 'Activate Drishti Beams'
                              : power.id === 'Smriti'
                                ? 'Open Madhav Revision'
                                : 'Use in Boss Arena'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'companions' && (
            <div className="grid md:grid-cols-[240px_1fr] gap-5">
              <div className="rounded-xl border border-white/15 bg-[#090E20] p-4 flex flex-col items-center">
                <span className="text-[11px] uppercase tracking-wider text-[#F2BB58] font-semibold">
                  Active Companion
                </span>
                <div className="h-52 w-full">
                  <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0.2, 2.0], fov: 42 }}>
                    <ambientLight intensity={0.8} />
                    <directionalLight position={[2, 3, 2]} intensity={1.8} />
                    <Suspense fallback={null}>
                      <MythologicalCompanion3D companion={lok.activeCompanion} scale={1.35} />
                    </Suspense>
                    <OrbitControls enableZoom={false} enablePan={false} />
                  </Canvas>
                </div>
                <p className="text-sm font-bold text-white">{lok.activeCompanion}</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                {COMPANIONS_CATALOG.map((comp) => {
                  const unlocked = lok.unlockedCompanions.includes(comp.id);
                  const active = lok.activeCompanion === comp.id;
                  return (
                    <div
                      key={comp.id}
                      className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 ${
                        active
                          ? 'border-[#F2BB58] bg-[#F2BB58]/10'
                          : unlocked
                            ? 'border-white/15 bg-[#0A1022]'
                            : 'border-white/10 bg-[#0A1022]/50 opacity-70'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-white flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5" style={{ color: comp.accentColor }} />
                            {comp.id}
                          </span>
                          {!unlocked && <Lock className="w-3.5 h-3.5 text-slate-500" />}
                        </div>
                        <p className="text-[11px] text-[#26C7E8] font-medium mt-0.5">{comp.archetype}</p>
                        <p className="text-xs text-slate-300 mt-1">{comp.personality}</p>
                        <p className="text-[11px] text-emerald-300 mt-1">Blessing: {comp.blessing}</p>
                      </div>

                      {unlocked ? (
                        <button
                          type="button"
                          disabled={busyId === comp.id || active}
                          onClick={async () => {
                            setBusyId(comp.id);
                            try {
                              await onSelectCompanion(comp.id);
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className={`py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                            active
                              ? 'border-[#F2BB58] bg-[#F2BB58] text-[#10172F]'
                              : 'border-white/20 bg-white/5 text-white hover:border-[#26C7E8]'
                          }`}
                        >
                          {active ? 'Summoned' : 'Summon Companion'}
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          <Compass className="w-3 h-3 inline mr-1" />
                          {comp.unlockHint}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
