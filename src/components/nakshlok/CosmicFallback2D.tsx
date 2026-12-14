import { Compass, Orbit, Sparkles, Star } from 'lucide-react';
import type {
  CosmicGalaxyNode,
  CosmicMoonNode,
  CosmicPlanetNode,
  CosmicSunNode,
  CosmicUniverseModel,
} from './cosmicHierarchy';

interface CosmicFallback2DProps {
  universe: CosmicUniverseModel;
  selectedPlanetId: string | null;
  drishtiEnabled: boolean;
  onSelectGalaxy: (galaxy: CosmicGalaxyNode) => void;
  onSelectSun: (sun: CosmicSunNode) => void;
  onSelectPlanet: (planet: CosmicPlanetNode, sun: CosmicSunNode) => void;
  onSelectMoon: (moon: CosmicMoonNode, planet: CosmicPlanetNode) => void;
}

export default function CosmicFallback2D({
  universe,
  selectedPlanetId,
  drishtiEnabled,
  onSelectGalaxy,
  onSelectSun,
  onSelectPlanet,
  onSelectMoon,
}: CosmicFallback2DProps) {
  return (
    <div className="w-full h-full overflow-y-auto p-6 pb-28 bg-[radial-gradient(circle_at_top,_rgba(118,84,218,0.22),_#080D1E_65%)]">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[#26C7E8] font-semibold">
              Naksh Lok · Interactive Star Chart (2D Orbital View)
            </p>
            <h2 className="text-xl font-bold text-white mt-1">
              Explore Galaxies, Skill Suns, Subskill Planets &amp; Module Moons
            </h2>
          </div>
          <div className="text-xs text-slate-300 flex items-center gap-4">
            <span>{universe.totalStarsIlluminated} Stars Illuminated</span>
            <span>·</span>
            <span>{universe.totalConstellations} Constellations Complete</span>
          </div>
        </div>

        <div className="space-y-6">
          {universe.galaxies.map((galaxy) => (
            <div
              key={galaxy.id}
              className="rounded-2xl border border-white/15 bg-[#10172F]/90 p-5 space-y-5"
            >
              <button
                type="button"
                onClick={() => onSelectGalaxy(galaxy)}
                className="flex items-center gap-3 text-left group cursor-pointer"
              >
                <span
                  className="w-3.5 h-3.5 rounded-full shrink-0"
                  style={{ backgroundColor: galaxy.armColor, boxShadow: `0 0 12px ${galaxy.armColor}` }}
                />
                <span className="text-lg font-bold text-white group-hover:text-[#26C7E8] transition-colors">
                  {galaxy.name}
                </span>
                <span className="text-xs text-slate-400">
                  {galaxy.suns.length} Solar System{galaxy.suns.length === 1 ? '' : 's'}
                </span>
              </button>

              <div className="grid gap-5 md:grid-cols-2">
                {galaxy.suns.map((sun) => (
                  <div
                    key={sun.id}
                    className="rounded-xl border border-white/10 bg-[#0B1124] p-4 space-y-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onSelectSun(sun)}
                        className="flex items-center gap-2.5 text-left cursor-pointer group"
                      >
                        <span
                          className="w-5 h-5 rounded-full shrink-0"
                          style={{
                            backgroundColor: sun.starColor,
                            boxShadow: `0 0 18px ${sun.starColor}`,
                          }}
                        />
                        <div>
                          <div className="text-sm font-bold text-white group-hover:text-[#F2BB58] transition-colors">
                            {sun.targetSkill} Sun
                          </div>
                          <div className="text-xs text-slate-400">
                            {sun.progressPercent}% Mastery
                            {sun.constellationComplete ? ' · Constellation Lit' : ''}
                          </div>
                        </div>
                      </button>
                      {sun.constellationComplete && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#F2BB58]">
                          <Sparkles className="w-3.5 h-3.5" /> Mastered
                        </span>
                      )}
                    </div>

                    <div className="space-y-2.5">
                      {sun.planets.map((planet, pIdx) => {
                        const isSelected = selectedPlanetId === planet.id;
                        return (
                          <div
                            key={planet.id}
                            className={`rounded-lg border p-3 transition-colors ${
                              isSelected
                                ? 'border-[#26C7E8] bg-[#26C7E8]/10'
                                : 'border-white/10 bg-white/[0.02] hover:border-white/25'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => onSelectPlanet(planet, sun)}
                                className="flex items-center gap-2.5 text-left cursor-pointer"
                              >
                                <span
                                  className="w-3.5 h-3.5 rounded-full shrink-0"
                                  style={{ backgroundColor: planet.color }}
                                />
                                <div>
                                  <div className="text-sm font-semibold text-white">
                                    {planet.title}
                                  </div>
                                  <div className="text-[11px] text-slate-400">
                                    {planet.phaseName} · {planet.estimatedHours}h · +{planet.xpReward} XP
                                  </div>
                                </div>
                              </button>
                              <div className="flex items-center gap-2 text-xs">
                                {planet.illuminated ? (
                                  <span className="inline-flex items-center gap-1 text-[#F2BB58] font-medium">
                                    <Star className="w-3.5 h-3.5 fill-[#F2BB58]" /> Lit
                                  </span>
                                ) : (
                                  <span className="text-slate-400 capitalize">{planet.status.replace('_', ' ')}</span>
                                )}
                              </div>
                            </div>

                            {drishtiEnabled && planet.prerequisites.length > 0 && (
                              <div className="mt-2 text-[11px] text-[#26C7E8] flex items-center gap-1.5">
                                <Compass className="w-3 h-3 shrink-0" />
                                <span>Drishti Prerequisites: {planet.prerequisites.join(' -> ')}</span>
                              </div>
                            )}

                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                              {planet.moons.map((moon) => (
                                <button
                                  key={moon.id}
                                  type="button"
                                  onClick={() => onSelectMoon(moon, planet)}
                                  className={`px-2 py-0.5 rounded text-[11px] border cursor-pointer transition-colors ${
                                    moon.illuminated
                                      ? 'border-[#F2BB58]/50 bg-[#F2BB58]/15 text-[#F2BB58]'
                                      : 'border-white/10 bg-white/5 text-slate-300 hover:border-[#26C7E8]/60'
                                  }`}
                                >
                                  <Orbit className="w-2.5 h-2.5 inline mr-1" />
                                  {moon.title}
                                </button>
                              ))}
                            </div>
                            {drishtiEnabled && pIdx < sun.planets.length - 1 && (
                              <div className="mt-1.5 text-[10px] text-slate-500">
                                Leads to: {sun.planets[pIdx + 1].title}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
