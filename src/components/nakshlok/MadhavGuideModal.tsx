import { useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { ArrowRight, Compass, Lightbulb, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import { Madhav3D } from './CharacterModels3D';
import { speakCharacterLine, stopCharacterSpeech } from './cosmicHierarchy';

type MadhavIntent = 'explain_path' | 'module_hint' | 'explain_mistake' | 'next_step' | 'motivate';

interface MadhavGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  learnerName: string;
  initialTopic?: string;
  initialContext?: string;
  initialMistake?: string;
  roadmapSummary?: string;
}

export default function MadhavGuideModal({
  isOpen,
  onClose,
  learnerName,
  initialTopic = 'My Learning Path',
  initialContext = 'Help me understand how to progress smoothly and avoid common pitfalls.',
  initialMistake = '',
  roadmapSummary = '',
}: MadhavGuideModalProps) {
  const [intent, setIntent] = useState<MadhavIntent>(initialMistake ? 'explain_mistake' : 'explain_path');
  const [topic, setTopic] = useState(initialTopic);
  const [contextInput, setContextInput] = useState(initialMistake || initialContext);
  const [loading, setLoading] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [response, setResponse] = useState<{
    guidance: string;
    actionableTip: string;
    recommendedStep: string;
  } | null>(null);

  useEffect(() => {
    setTopic(initialTopic);
    setContextInput(initialMistake || initialContext);
    setIntent(initialMistake ? 'explain_mistake' : 'explain_path');
  }, [initialTopic, initialContext, initialMistake]);

  useEffect(() => {
    if (!isOpen) {
      stopCharacterSpeech();
    }
    return () => stopCharacterSpeech();
  }, [isOpen]);

  if (!isOpen) return null;

  const askMadhav = async (overrideIntent?: MadhavIntent) => {
    const activeIntent = overrideIntent ?? intent;
    if (overrideIntent) setIntent(overrideIntent);
    setLoading(true);
    try {
      const res = await fetch('/api/ai/madhav', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          learnerName,
          intent: activeIntent,
          topic: topic || 'Skill Mastery',
          questionOrContext: contextInput || topic,
          learnerAttempt: activeIntent === 'explain_mistake' ? contextInput : undefined,
          roadmapSummary,
        }),
      });
      const data = (await res.json()) as {
        guidance: string;
        actionableTip: string;
        recommendedStep: string;
      };
      setResponse(data);
      if (voiceEnabled && data.guidance) {
        void speakCharacterLine(`${data.guidance} ${data.actionableTip}`, 'madhav');
      }
    } catch {
      setResponse({
        guidance:
          'Break the concept into inputs, transformation, and outputs. Focus on one verified working example before scaling complexity.',
        actionableTip: 'Write down the exact assumption that broke and test it with a 5-line experiment.',
        recommendedStep: 'Revisit the foundational subskill moon for this planet.',
      });
    } finally {
      setLoading(false);
    }
  };

  const intentButtons: Array<{ id: MadhavIntent; label: string }> = [
    { id: 'explain_path', label: 'Explain Path' },
    { id: 'module_hint', label: 'Module Hint' },
    { id: 'explain_mistake', label: 'Explain Mistake' },
    { id: 'next_step', label: 'Next Step' },
    { id: 'motivate', label: 'Motivate Me' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70">
      <div className="w-full max-w-3xl rounded-2xl border border-[#26C7E8]/35 bg-[#10172F] shadow-2xl overflow-hidden grid md:grid-cols-[240px_1fr]">
        {/* Left Royal-Blue Stage for Madhav 3D */}
        <div className="bg-[radial-gradient(circle_at_top,_rgba(38,61,120,0.6),_#090E20_80%)] border-b md:border-b-0 md:border-r border-white/10 p-4 flex flex-col justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#F2BB58] font-semibold">
              Personal Guide
            </p>
            <h3 className="text-lg font-bold text-white mt-0.5">Madhav</h3>
            <p className="text-xs text-slate-300 mt-1">
              Strategic clarity, mistake diagnostics, and calm mentorship.
            </p>
          </div>

          <div className="h-52 w-full my-2">
            <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0.25, 2.3], fov: 40 }}>
              <ambientLight intensity={0.75} />
              <directionalLight position={[2, 3, 2]} intensity={1.8} color="#FFFFFF" />
              <pointLight position={[-2, 1, 2]} intensity={1.4} color="#26C7E8" />
              <Madhav3D
                expression={loading ? 'thinking' : response ? 'talking' : 'idle'}
                position={[0, -0.05, 0]}
                scale={1.15}
              />
              <OrbitControls enableZoom={false} enablePan={false} />
            </Canvas>
          </div>

          <button
            type="button"
            onClick={() => {
              const next = !voiceEnabled;
              setVoiceEnabled(next);
              if (!next) stopCharacterSpeech();
            }}
            className="w-full py-2 px-3 rounded-xl border border-white/15 bg-white/5 text-xs text-slate-200 flex items-center justify-center gap-2 cursor-pointer hover:border-[#26C7E8]"
          >
            {voiceEnabled ? <Volume2 className="w-4 h-4 text-[#26C7E8]" /> : <VolumeX className="w-4 h-4" />}
            {voiceEnabled ? 'Voice Guidance Active' : 'Voice Muted'}
          </button>
        </div>

        {/* Right Guidance Workspace */}
        <div className="p-5 flex flex-col gap-4 max-h-[82vh] overflow-y-auto">
          <div className="flex items-center justify-between">
            <div className="flex flex-wrap gap-1.5">
              {intentButtons.map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => void askMadhav(btn.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                    intent === btn.id
                      ? 'border-[#26C7E8] bg-[#26C7E8]/20 text-white'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg border border-white/10 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1">
                Topic / Module
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full rounded-lg bg-[#0A1022] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#26C7E8]"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1">
                Question or Mistake Context
              </label>
              <input
                type="text"
                value={contextInput}
                onChange={(e) => setContextInput(e.target.value)}
                placeholder="Paste a confusing concept or wrong answer..."
                className="w-full rounded-lg bg-[#0A1022] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#26C7E8]"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => void askMadhav()}
            disabled={loading}
            className="self-start px-4 py-2 rounded-xl bg-gradient-to-r from-[#263D78] to-[#26C7E8] text-white text-xs font-semibold hover:opacity-95 disabled:opacity-50 cursor-pointer inline-flex items-center gap-2"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {loading ? 'Consulting Madhav...' : 'Ask Madhav for Guidance'}
          </button>

          {response ? (
            <div className="space-y-3 rounded-xl border border-[#26C7E8]/25 bg-[#0A1022] p-4">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#26C7E8] font-semibold mb-1 flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5" /> Insight &amp; Explanation
                </div>
                <p className="text-sm text-slate-100 leading-relaxed">{response.guidance}</p>
              </div>
              <div className="rounded-lg border border-[#F2BB58]/25 bg-[#F2BB58]/10 p-3">
                <div className="text-[11px] uppercase tracking-wider text-[#F2BB58] font-semibold mb-1 flex items-center gap-1.5">
                  <Lightbulb className="w-3.5 h-3.5" /> Practical Trick
                </div>
                <p className="text-xs text-slate-100">{response.actionableTip}</p>
              </div>
              <div className="flex items-center gap-2 text-xs text-emerald-300 pt-1">
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                <span>
                  <strong className="text-white">Recommended Next Step:</strong> {response.recommendedStep}
                </span>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-white/10 bg-[#0A1022]/70 p-4 text-xs text-slate-300">
              Select a guidance mode above or enter any tough module/mistake to receive personalized mentorship from Madhav.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
