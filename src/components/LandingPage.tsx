import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Compass, GitBranch, Globe2, CalendarClock, Sparkles, Shield, Star } from 'lucide-react';
import { AuthModal } from './AuthModal';
import { NakshLogo } from './NakshLogo';
import { CharacterStage3D } from './nakshlok/CharacterStage3D';
import { LEGENDARY_HERO_ROSTER, type NakshModelKey } from './nakshlok/CharacterAssets3D';

const HERO_NEBULA = '/src/assets/images/hero_jwst_nebula_1797184889926.jpg';
const CONSTELLATION_CHART = '/src/assets/images/cosmic_constellation_preview_1797184889821.jpg';
const OBSERVATORY_IMG = '/src/assets/images/career_observatory_card_1797184890335.jpg';

interface InspectorEntry {
  key: NakshModelKey;
  name: string;
  archetype: string;
  specialty: string;
  accent: string;
  emblem: string;
  quote: string;
  category: 'hero' | 'companion';
}

const INSPECTOR_ROSTER: InspectorEntry[] = [
  ...LEGENDARY_HERO_ROSTER.map((h) => ({ ...h, key: h.id as NakshModelKey, category: 'hero' as const })),
  {
    key: 'nova',
    name: 'Nova',
    archetype: 'Your Starlight Learning Companion',
    specialty: 'Real-Time Streaks, Encouragement & Quest Alerts',
    accent: '#26C7E8',
    emblem: 'Solar Sprite',
    quote: 'Every streak spark fuels your next breakthrough across Naksh Lok!',
    category: 'companion',
  },
  {
    key: 'garuda',
    name: 'Garuda',
    archetype: 'Solar Eagle of Velocity',
    specialty: 'Fast Exploration & Skill Frontier Mastery',
    accent: '#F59E0B',
    emblem: 'Amrita Kalash',
    quote: 'Soar above scattered tutorials straight to core mastery.',
    category: 'companion',
  },
  {
    key: 'airavata',
    name: 'Airavata',
    archetype: 'Cloud-Born Cosmic Guardian',
    specialty: 'Architectural Depth & Capstone Stamina',
    accent: '#CBD5E1',
    emblem: 'Jeweled Crown',
    quote: 'Unshakeable foundations carry the grandest builds.',
    category: 'companion',
  },
  {
    key: 'hamsa',
    name: 'Hamsa',
    archetype: 'Celestial Swan of Discernment',
    specialty: 'Clarity of Signal, Logic & Synthesis',
    accent: '#F2BB58',
    emblem: 'Lotus Mandala',
    quote: 'Separate true insight from noise with calm precision.',
    category: 'companion',
  },
];

export function LandingPage() {
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [selectedRosterKey, setSelectedRosterKey] = useState<NakshModelKey>('arjun');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const selectedEntry =
    INSPECTOR_ROSTER.find((entry) => entry.key === selectedRosterKey) ?? INSPECTOR_ROSTER[2];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let animationId = 0;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const stars = Array.from({ length: 150 }, (_, i) => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: (i % 7 === 0 ? 1.8 : 0.9) + Math.random() * 0.55,
      alpha: 0.25 + Math.random() * 0.65,
      speed: 0.05 + Math.random() * 0.14,
      color: i % 9 === 0 ? '#F2BB58' : i % 5 === 0 ? '#26C7E8' : '#FFFFFF',
    }));

    // Subtle 2D background shooting streaks on landing starfield
    const meteors = Array.from({ length: 3 }, (_, idx) => ({
      x: Math.random() * canvas.width,
      y: Math.random() * (canvas.height * 0.5),
      vx: 7 + idx * 2.2,
      vy: 3.5 + idx,
      len: 75 + idx * 25,
      wait: idx * 140,
    }));

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const star of stars) {
        if (!prefersReduced) {
          star.y -= star.speed;
          if (star.y < -4) {
            star.y = canvas.height + 4;
            star.x = Math.random() * canvas.width;
          }
        }
        ctx.globalAlpha = star.alpha;
        ctx.fillStyle = star.color;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!prefersReduced) {
        for (const m of meteors) {
          if (m.wait > 0) {
            m.wait -= 1;
            continue;
          }
          const grad = ctx.createLinearGradient(m.x, m.y, m.x - m.len, m.y - m.len * 0.48);
          grad.addColorStop(0, 'rgba(255, 251, 235, 0.92)');
          grad.addColorStop(0.35, 'rgba(38, 199, 232, 0.45)');
          grad.addColorStop(1, 'rgba(38, 199, 232, 0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(m.x, m.y);
          ctx.lineTo(m.x - m.len, m.y - m.len * 0.48);
          ctx.stroke();

          m.x += m.vx;
          m.y += m.vy;
          if (m.x > canvas.width + 120 || m.y > canvas.height + 120) {
            m.x = -60 + Math.random() * (canvas.width * 0.6);
            m.y = -30;
            m.wait = 160 + Math.random() * 180;
          }
        }
      }

      ctx.globalAlpha = 1;
      if (!prefersReduced) {
        animationId = requestAnimationFrame(render);
      }
    };

    render();

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const openAuth = (mode: 'login' | 'register') => {
    setAuthMode(mode);
    setAuthModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#0B1022] text-white relative overflow-x-hidden">
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-0 opacity-80"
      />

      {/* Top Bar Contract: [Brand title, one line] — [4 nav links] — [1 primary action] */}
      <header className="relative z-20 max-w-7xl mx-auto px-6 lg:px-10 py-4 flex items-center justify-between gap-8 border-b border-[#263D78]/60">
        <a href="#top" className="whitespace-nowrap shrink-0">
          <NakshLogo size="md" />
        </a>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
          <a href="#heroes" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Heroes
          </a>
          <a href="#discovery" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Discovery
          </a>
          <a href="#courses" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Global Courses
          </a>
          <a href="#modes" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Naksh Lok
          </a>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => openAuth('login')}
            className="px-4 py-2 text-sm font-semibold rounded-lg bg-[#26C7E8] text-[#0B1022] hover:bg-[#49D3F0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Get Started
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <main id="top" className="relative z-10">
        <section className="max-w-7xl mx-auto px-6 lg:px-10 pt-12 pb-16 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-mono tracking-wider text-[#F2BB58] mb-3 uppercase">
                Discover. Learn. Evolve. · Ancient Wisdom. Infinite Possibilities.
              </p>
              <h1
                className="font-display font-bold tracking-tight text-white leading-[1.08] mb-5"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.6rem)', textWrap: 'balance' }}
              >
                Chart your personal constellation from curiosity to career mastery.
              </h1>
              <p className="text-base lg:text-lg text-slate-300 leading-relaxed max-w-xl mb-7">
                NAKSH AI transforms your natural strengths, academic background, and daily schedule into dependency-validated roadmaps, verified global courses, and an interactive 3D cosmic universe.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => openAuth('register')}
                  className="px-6 py-3.5 rounded-lg bg-[#26C7E8] text-[#0B1022] font-semibold text-sm flex items-center gap-2 hover:bg-[#49D3F0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Start AI Discovery</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => openAuth('login')}
                  className="px-5 py-3.5 rounded-lg border border-[#263D78] bg-[#10172F] text-white font-medium text-sm hover:border-[#7654DA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sign In to Dashboard
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-col gap-4">
              <CharacterStage3D
                character="hanuman"
                showPortal
                subtitle="Official Gatekeeper · 3D Celestial Portal"
                title="Bal Hanuman · Naksh Lok"
                heightClass="h-64 lg:h-72"
                speechText="Jai Shree Ram! Welcome, Explorer. Step through the golden stargate—drag to orbit or tap Wave!"
                actionButton={
                  <button
                    type="button"
                    onClick={() => openAuth('register')}
                    className="px-2.5 py-1 rounded-lg bg-[#F2BB58] text-[#0B1022] text-[11px] font-bold hover:bg-[#fbcd74] transition-colors cursor-pointer"
                  >
                    Enter Lok
                  </button>
                }
              />

              <div className="relative w-full h-32 rounded-xl overflow-hidden border border-[#263D78] bg-[#10172F]">
                <img
                  src={HERO_NEBULA}
                  alt="Deep space nebula and distant star clusters representing Naksh AI skill constellations"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B1022]/90 via-[#0B1022]/35 to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-2">
                  <p className="text-[11px] font-mono text-[#26C7E8]">
                    Dual-Mode Intelligence · RPG Learning Dashboard + Three.js 3D Universe
                  </p>
                  <span className="text-[11px] font-mono text-[#F2BB58] hidden sm:inline">Buildathon 2026</span>
                </div>
              </div>
            </div>
          </div>

          {/* Full-width 4-column summary strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-12 pt-8 border-t border-[#263D78]/60">
            <div>
              <p className="font-mono text-2xl font-semibold text-[#F2BB58] tabular-nums">15+ Platforms</p>
              <p className="text-xs text-slate-400 mt-1">Coursera, edX, NPTEL, freeCodeCamp, MIT OCW, CS50 &amp; more</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-[#26C7E8] tabular-nums">5 Heroes + Nova</p>
              <p className="text-xs text-slate-400 mt-1">Hanuman, Sita, Arjun, Krishna, Shiva &amp; cosmic companions</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-white tabular-nums">2 Interconnected Modes</p>
              <p className="text-xs text-slate-400 mt-1">Professional dashboard synced with 3D cosmic quests</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-[#7654DA] tabular-nums">Adaptive Timing</p>
              <p className="text-xs text-slate-400 mt-1">Timetables built around classes, work &amp; deadlines</p>
            </div>
          </div>
        </section>

        {/* Meet the 5 Legendary Heroes, Nova & Celestial Guardians */}
        <section id="heroes" className="max-w-7xl mx-auto px-6 lg:px-10 py-14 border-t border-[#263D78]/50">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-mono text-[#F2BB58] mb-2 uppercase tracking-wider">
                Character Roster &amp; Celestial Companions
              </p>
              <h2 className="font-display text-3xl font-semibold text-white">
                Meet the 5 Legendary Heroes, Nova &amp; Cosmic Guardians
              </h2>
            </div>
            <p className="text-xs text-slate-400 max-w-md">
              Select any hero or mythological companion below to inspect their rigged 3D model, animations, and unique learning philosophy.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5">
              <CharacterStage3D
                character={selectedEntry.key}
                expression={selectedEntry.key === 'garuda' ? 'celebrating' : 'waving'}
                subtitle={`${selectedEntry.category === 'hero' ? 'Legendary Hero' : 'Celestial Companion'} · ${selectedEntry.emblem}`}
                title={`${selectedEntry.name} — ${selectedEntry.archetype}`}
                heightClass="h-80"
                speechText={selectedEntry.quote}
                actionButton={
                  <button
                    type="button"
                    onClick={() => openAuth('register')}
                    className="px-2.5 py-1 rounded-lg bg-[#26C7E8] text-[#0B1022] text-[11px] font-bold hover:bg-[#49D3F0] cursor-pointer"
                  >
                    Play Hero
                  </button>
                }
              />
            </div>

            <div className="lg:col-span-7 space-y-5">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#26C7E8] mb-2.5">
                  The 5 Heroes of Naksh Lok
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {INSPECTOR_ROSTER.filter((e) => e.category === 'hero').map((hero) => {
                    const active = selectedRosterKey === hero.key;
                    return (
                      <button
                        key={hero.key}
                        type="button"
                        onClick={() => setSelectedRosterKey(hero.key)}
                        className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#172145] border-[#F2BB58]'
                            : 'bg-[#10172F] border-[#263D78] hover:border-[#26C7E8]/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="font-display text-base font-bold text-white">{hero.name}</span>
                          <Star className="w-3.5 h-3.5 shrink-0" style={{ color: hero.accent }} />
                        </div>
                        <p className="text-[11px] font-mono mb-1.5" style={{ color: hero.accent }}>
                          {hero.archetype}
                        </p>
                        <p className="text-xs text-slate-300 leading-snug">{hero.specialty}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#F2BB58] mb-2.5">
                  Nova &amp; Unlockable Mythological Companions
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {INSPECTOR_ROSTER.filter((e) => e.category === 'companion').map((comp) => {
                    const active = selectedRosterKey === comp.key;
                    return (
                      <button
                        key={comp.key}
                        type="button"
                        onClick={() => setSelectedRosterKey(comp.key)}
                        className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#172145] border-[#26C7E8]'
                            : 'bg-[#10172F] border-[#263D78] hover:border-[#26C7E8]/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-sm text-white">{comp.name}</span>
                          <Shield className="w-3.5 h-3.5 shrink-0" style={{ color: comp.accent }} />
                        </div>
                        <p className="text-[11px] text-[#26C7E8] mt-0.5">{comp.archetype}</p>
                        <p className="text-xs text-slate-400 mt-1">{comp.specialty}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Capabilities Bento */}
        <section id="discovery" className="max-w-7xl mx-auto px-6 lg:px-10 py-14 border-t border-[#263D78]/50">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-mono text-[#26C7E8] mb-2">01. Core Capabilities</p>
            <h2 className="font-display text-3xl lg:text-4xl font-semibold text-white mb-3" style={{ textWrap: 'balance' }}>
              Built for real learners, cross-disciplinary pivots, and daily momentum.
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Every module in NAKSH AI connects directly to your persistent profile—translating plain-English ambitions into an executable plan.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-[#10172F] border border-[#263D78] rounded-xl p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2.5 text-[#26C7E8] mb-4">
                  <Compass className="w-5 h-5" />
                  <span className="text-sm font-semibold text-white">Conversational AI Discovery &amp; Feasibility</span>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed mb-6">
                  No technical jargon required. Describe what excites you—by text, scenario choices, or voice—and Gemini uncovers transferable skills from your degree. A mechanical engineering student exploring coding discovers direct bridges into Robotics, Simulation, Automation, and Embedded AI.
                </p>
              </div>
              <div className="rounded-lg overflow-hidden border border-[#263D78]/80 h-52">
                <img
                  src={OBSERVATORY_IMG}
                  alt="Astronomical observatory overlooking night sky"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-5 bg-[#10172F] border border-[#263D78] rounded-xl p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2.5 text-[#F2BB58] mb-4">
                  <GitBranch className="w-5 h-5" />
                  <span className="text-sm font-semibold text-white">Validated Skill Dependency Engine</span>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed mb-6">
                  Roadmaps separate mandatory prerequisites from recommended, optional, and parallel tracks—and let you test out of topics you already know.
                </p>
              </div>
              <div className="rounded-lg overflow-hidden border border-[#263D78]/80 h-52">
                <img
                  src={CONSTELLATION_CHART}
                  alt="Astronomical constellation map showing connected skill trajectories"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div id="courses" className="lg:col-span-6 bg-[#10172F] border border-[#263D78] rounded-xl p-7">
              <div className="flex items-center gap-2.5 text-[#26C7E8] mb-3">
                <Globe2 className="w-5 h-5" />
                <h3 className="text-lg font-semibold text-white">02. Verified Global Course Discovery</h3>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed mb-4">
                Browse authentic courses with official links, free/paid status, durations, and certificate availability across Coursera, edX, NPTEL, SWAYAM, freeCodeCamp, The Odin Project, MIT OpenCourseWare, Harvard CS50, Khan Academy, Microsoft Learn, Google Skills, AWS Skill Builder, and Cisco.
              </p>
              <p className="text-xs text-slate-400">
                Track every resource as Interested · Enrolled · In Progress · Completed
              </p>
            </div>

            <div id="roadmaps" className="lg:col-span-6 bg-[#10172F] border border-[#263D78] rounded-xl p-7">
              <div className="flex items-center gap-2.5 text-[#7654DA] mb-3">
                <CalendarClock className="w-5 h-5" />
                <h3 className="text-lg font-semibold text-white">03. Realistic Timetable &amp; Rescheduling</h3>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed mb-4">
                Schedule study blocks, spaced-repetition reviews, project milestones, and restorative breaks around your college classes or job hours—with one-click automatic rescheduling when life shifts.
              </p>
              <p className="text-xs text-slate-400">
                Daily Tasks · Weekly Targets · Deadlines · Automatic Rescheduling
              </p>
            </div>
          </div>
        </section>

        {/* Dual Mode Showcase */}
        <section id="modes" className="max-w-7xl mx-auto px-6 lg:px-10 py-14 border-t border-[#263D78]/50">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
            <div>
              <p className="text-xs font-mono text-[#F2BB58] mb-2">02. Interconnected Modes</p>
              <h2 className="font-display text-3xl font-semibold text-white mb-4">
                Switch seamlessly between analytical focus and 3D cosmic exploration.
              </h2>
              <div className="space-y-5 mt-6">
                <div className="p-5 rounded-xl bg-[#10172F] border border-[#263D78]">
                  <p className="text-sm font-semibold text-[#26C7E8] mb-1">Learning Mode</p>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Your RPG command center for roadmaps, daily quests, epic learning battles, skill trees, guilds, weekly analytics, and timetable rescheduling.
                  </p>
                </div>
                <div className="p-5 rounded-xl bg-[#10172F] border border-[#7654DA]/70">
                  <p className="text-sm font-semibold text-[#F2BB58] mb-1">Naksh Lok (Three.js + React Three Fiber)</p>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Explore spiral galaxies, golden astrolabes, floating domain kingdoms, PBR planetary worlds, shooting stars, and interactive boss arenas synced straight to your dashboard.
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-8 flex flex-col justify-between">
              <div className="flex items-center gap-3 mb-5">
                <Sparkles className="w-5 h-5 text-[#F2BB58]" />
                <h3 className="text-xl font-semibold text-white">Ready to map your trajectory?</h3>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed mb-8">
                Sign in with Google or create your account to launch the AI Discovery Engine, generate your first personalized learning roadmap, and explore your constellation in 3D.
              </p>
              <button
                type="button"
                onClick={() => openAuth('register')}
                className="w-full py-3.5 px-5 rounded-lg bg-[#26C7E8] text-[#0B1022] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#49D3F0] transition-colors cursor-pointer"
              >
                <span>Launch NAKSH AI</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 max-w-7xl mx-auto px-6 lg:px-10 py-8 border-t border-[#263D78]/50 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
        <span>NAKSH AI · Discover. Learn. Evolve.</span>
        <span>Built for Buildathon 2026</span>
      </footer>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        initialMode={authMode}
      />
    </div>
  );
}
