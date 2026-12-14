import { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Mic, MicOff, Send, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import type { EvolutionStageId, GatekeeperExpression } from '../../types/naksh';
import { BalHanuman3D } from './CharacterModels3D';
import { speakCharacterLine, stopCharacterSpeech } from './cosmicHierarchy';

interface BalHanumanDockProps {
  isOpen: boolean;
  onClose: () => void;
  learnerName: string;
  evolutionStage: EvolutionStageId;
  xp: number;
  streak: number;
  roadmapsCount: number;
  completedStars: number;
  activeGalaxy?: string;
  activePlanet?: string;
  onNavigateDiscovery?: () => void;
}

interface GatekeeperMsg {
  role: 'assistant' | 'user';
  text: string;
}

interface SpeechRecInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export default function BalHanumanDock({
  isOpen,
  onClose,
  learnerName,
  evolutionStage,
  xp,
  streak,
  roadmapsCount,
  completedStars,
  activeGalaxy,
  activePlanet,
  onNavigateDiscovery,
}: BalHanumanDockProps) {
  const [expression, setExpression] = useState<GatekeeperExpression>('greeting');
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [listening, setListening] = useState(false);
  const [sending, setSending] = useState(false);
  const [input, setInput] = useState('');
  const [suggestedReplies, setSuggestedReplies] = useState<string[]>([
    'Welcome me to Naksh Lok!',
    'What should I learn next?',
    'How do I unlock companions?',
  ]);
  const [messages, setMessages] = useState<GatekeeperMsg[]>([
    {
      role: 'assistant',
      text:
        roadmapsCount === 0
          ? `Namaste ${learnerName}! I am Bal Hanuman, Gatekeeper of Naksh Lok. Tell me what sparks your curiosity so we can light your very first Sun!`
          : `Namaste ${learnerName}! You already have ${completedStars} illuminated star${completedStars === 1 ? '' : 's'} at stage ${evolutionStage}. Which planet shall we conquer today?`,
    },
  ]);

  const recognitionRef = useRef<SpeechRecInstance | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!isOpen) {
      stopCharacterSpeech();
      recognitionRef.current?.stop();
      setListening(false);
    } else if (voiceEnabled && messages.length === 1) {
      setExpression('greeting');
      void speakCharacterLine(messages[0].text, 'hanuman', () => setExpression('encouraging'));
    }
    return () => {
      stopCharacterSpeech();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;

    const nextMessages: GatekeeperMsg[] = [...messages, { role: 'user', text: trimmed }];
    setMessages(nextMessages);
    setInput('');
    setSending(true);
    setExpression('thinking');

    try {
      const res = await fetch('/api/ai/gatekeeper', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          learnerName,
          evolutionStage,
          xp,
          streak,
          activeGalaxy,
          activePlanet,
          roadmapsCount,
          completedStars,
          messages: nextMessages,
        }),
      });
      const data = (await res.json()) as {
        reply?: string;
        expression?: GatekeeperExpression;
        suggestedReplies?: string[];
      };
      const replyText =
        data.reply ||
        'Keep exploring with courage! Every small lesson lights up a brighter star across Naksh Lok.';
      const nextExpr = data.expression || 'talking';
      setMessages((prev) => [...prev, { role: 'assistant', text: replyText }]);
      if (Array.isArray(data.suggestedReplies) && data.suggestedReplies.length > 0) {
        setSuggestedReplies(data.suggestedReplies);
      }

      if (voiceEnabled) {
        setExpression('talking');
        await speakCharacterLine(replyText, 'hanuman', () => setExpression(nextExpr));
      } else {
        setExpression(nextExpr);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: 'Whoa, a cosmic solar flare blinked our signal! Ask me again in a moment, explorer.',
        },
      ]);
      setExpression('encouraging');
    } finally {
      setSending(false);
    }
  };

  const toggleVoiceInput = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      setExpression('encouraging');
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecInstance;
      webkitSpeechRecognition?: new () => SpeechRecInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: 'Voice microphone recognition is unavailable in this browser—feel free to type or tap a quick prompt below!',
        },
      ]);
      setExpression('encouraging');
      return;
    }

    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        void sendMessage(transcript);
      }
    };
    rec.onerror = () => {
      setListening(false);
      setExpression('encouraging');
    };
    rec.onend = () => {
      setListening(false);
    };
    recognitionRef.current = rec;
    setListening(true);
    setExpression('listening');
    rec.start();
  };

  const expressionOptions: GatekeeperExpression[] = [
    'waving',
    'walking',
    'talking',
    'thinking',
    'celebrating',
    'encouraging',
  ];

  return (
    <div className="fixed bottom-20 left-4 z-40 w-[min(420px,calc(100vw-2rem))] rounded-2xl border border-[#F2BB58]/40 bg-[#10172F]/96 shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-[#182246]">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#F2BB58] font-semibold">
            Official Gatekeeper
          </p>
          <h3 className="text-sm font-bold text-white">Bal Hanuman · Naksh Lok</h3>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              const next = !voiceEnabled;
              setVoiceEnabled(next);
              if (!next) stopCharacterSpeech();
            }}
            title={voiceEnabled ? 'Mute voice' : 'Enable voice'}
            className="p-1.5 rounded-lg border border-white/10 text-slate-300 hover:text-white hover:border-[#26C7E8] cursor-pointer"
          >
            {voiceEnabled ? <Volume2 className="w-4 h-4 text-[#26C7E8]" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg border border-white/10 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 3D Animated Bal Hanuman Stage */}
      <div className="relative h-48 bg-[radial-gradient(circle_at_center,_rgba(249,115,22,0.22),_#0B1124_75%)] border-b border-white/10 shrink-0">
        <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0.35, 2.35], fov: 40 }}>
          <ambientLight intensity={0.75} />
          <directionalLight position={[2, 3, 3]} intensity={1.8} color="#FFFBEB" />
          <pointLight position={[-2, 1, 2]} intensity={1.2} color="#26C7E8" />
          <Suspense fallback={null}>
            <BalHanuman3D expression={expression} position={[0, -0.05, 0]} scale={1.15} />
          </Suspense>
          <OrbitControls enableZoom={false} enablePan={false} minPolarAngle={1.1} maxPolarAngle={1.9} />
        </Canvas>
        <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-1 pointer-events-auto">
          <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-[#10172F]/90 border border-[#F2BB58]/30 text-[#F2BB58]">
            Mood: {expression}
          </span>
          <div className="flex gap-1">
            {expressionOptions.map((expr) => (
              <button
                key={expr}
                type="button"
                onClick={() => setExpression(expr)}
                className={`px-1.5 py-0.5 rounded text-[10px] capitalize cursor-pointer border ${
                  expression === expr
                    ? 'border-[#F2BB58] bg-[#F2BB58]/20 text-white'
                    : 'border-white/10 bg-[#10172F]/80 text-slate-400 hover:text-white'
                }`}
              >
                {expr.slice(0, 5)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Conversation Feed */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-3.5 space-y-2.5 min-h-[150px] max-h-[210px]">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`text-xs leading-relaxed rounded-xl px-3 py-2 ${
              msg.role === 'assistant'
                ? 'bg-[#192347] border border-[#F2BB58]/25 text-slate-100 mr-4'
                : 'bg-[#26C7E8]/15 border border-[#26C7E8]/35 text-white ml-6'
            }`}
          >
            {msg.text}
          </div>
        ))}
        {sending && (
          <div className="text-xs text-[#F2BB58] px-2 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 animate-spin" />
            Bal Hanuman is thinking...
          </div>
        )}
      </div>

      {/* Quick Prompts & Input */}
      <div className="p-3 border-t border-white/10 space-y-2 bg-[#0D1329]">
        <div className="flex flex-wrap gap-1.5">
          {suggestedReplies.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => void sendMessage(s)}
              className="px-2.5 py-1 rounded-lg border border-white/15 bg-white/5 hover:border-[#F2BB58]/60 text-[11px] text-slate-200 cursor-pointer transition-colors"
            >
              {s}
            </button>
          ))}
          {roadmapsCount === 0 && onNavigateDiscovery && (
            <button
              type="button"
              onClick={onNavigateDiscovery}
              className="px-2.5 py-1 rounded-lg border border-[#26C7E8]/50 bg-[#26C7E8]/15 text-[11px] font-semibold text-[#26C7E8] cursor-pointer"
            >
              Launch AI Discovery
            </button>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="flex items-center gap-2"
        >
          <button
            type="button"
            onClick={toggleVoiceInput}
            title="Voice input"
            className={`p-2 rounded-lg border cursor-pointer shrink-0 ${
              listening
                ? 'border-rose-400 bg-rose-500/20 text-rose-300'
                : 'border-white/15 bg-white/5 text-slate-300 hover:text-white'
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={listening ? 'Listening to your voice...' : 'Ask Bal Hanuman anything...'}
            className="flex-1 bg-[#10172F] border border-white/15 rounded-lg px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#F2BB58]"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="px-3 py-1.5 rounded-lg bg-[#F2BB58] text-[#10172F] font-semibold text-xs hover:bg-[#fbcd74] disabled:opacity-40 cursor-pointer inline-flex items-center gap-1"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
