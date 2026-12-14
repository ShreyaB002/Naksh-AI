import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Mic, MicOff, Send, ArrowRight, CheckCircle2, RotateCcw, Loader2 } from 'lucide-react';
import type { DiscoveryMessage, DiscoveryProfile, DiscoveryTurnResponse, GatekeeperExpression } from '../types/naksh';
import { CharacterStage3D } from './nakshlok/CharacterStage3D';

interface DiscoveryEngineProps {
  uid: string;
  initialProfile: DiscoveryProfile | null;
  onSaveProfile: (profile: Omit<DiscoveryProfile, 'id' | 'uid' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onProceedToFeasibility: (targetSkill: string) => void;
  onProceedToRoadmap: (targetSkill: string) => void;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

const INITIAL_MESSAGE: DiscoveryMessage = {
  role: 'assistant',
  scenarioLabel: 'Background & Sparks',
  text: "Welcome aboard. Forget stiff forms—let's figure out your trajectory through a quick conversation. Tell me what you're currently studying or working on, and describe one thing you'd love to build or understand better (no technical jargon needed).",
  choices: [
    "I'm an engineering student curious about coding, robotics, or automation",
    "I want to build modern web apps and launch full-stack products",
    "I'm fascinated by AI, data, and solving real-world problems",
    "I'm switching fields and want to discover where my strengths fit best",
  ],
};

function mergeArrays(existing: string[] = [], incoming: string[] = []): string[] {
  const seen = new Map<string, string>();
  for (const item of [...existing, ...incoming]) {
    const clean = item.trim();
    if (clean && !seen.has(clean.toLowerCase())) {
      seen.set(clean.toLowerCase(), clean);
    }
  }
  return Array.from(seen.values());
}

export function DiscoveryEngine({
  uid,
  initialProfile,
  onSaveProfile,
  onProceedToFeasibility,
  onProceedToRoadmap,
}: DiscoveryEngineProps) {
  const [messages, setMessages] = useState<DiscoveryMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [completeness, setCompleteness] = useState(initialProfile ? 85 : 15);
  const [suggestedTargets, setSuggestedTargets] = useState<string[]>(
    initialProfile?.targetSkills ?? [],
  );
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const [draftProfile, setDraftProfile] = useState<Omit<DiscoveryProfile, 'id' | 'uid' | 'createdAt' | 'updatedAt'>>({
    educationalBackground: initialProfile?.educationalBackground ?? '',
    degree: initialProfile?.degree ?? '',
    specialization: initialProfile?.specialization ?? '',
    academicYear: initialProfile?.academicYear ?? '',
    existingSkills: initialProfile?.existingSkills ?? [],
    interests: initialProfile?.interests ?? [],
    favouriteSubjects: initialProfile?.favouriteSubjects ?? [],
    careerAmbitions: initialProfile?.careerAmbitions ?? '',
    targetSkills: initialProfile?.targetSkills ?? [],
    previousCourses: initialProfile?.previousCourses ?? [],
    learningPreferences: initialProfile?.learningPreferences ?? '',
    dailyHours: initialProfile?.dailyHours ?? 2,
    commitments: initialProfile?.commitments ?? '',
    targetDeadline: initialProfile?.targetDeadline ?? '3 months',
    conversationSummary: initialProfile?.conversationSummary ?? '',
  });

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    setError(null);
    const nextHistory: DiscoveryMessage[] = [...messages, { role: 'user', text: trimmed }];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/discovery-turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          currentProfile: draftProfile,
        }),
      });
      const data = (await res.json()) as DiscoveryTurnResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Discovery engine request failed');
      }

      const ext = data.extractedProfile ?? {};
      const updatedProfile: Omit<DiscoveryProfile, 'id' | 'uid' | 'createdAt' | 'updatedAt'> = {
        educationalBackground: ext.educationalBackground || draftProfile.educationalBackground,
        degree: ext.degree || draftProfile.degree,
        specialization: ext.specialization || draftProfile.specialization,
        academicYear: ext.academicYear || draftProfile.academicYear,
        existingSkills: mergeArrays(draftProfile.existingSkills, ext.existingSkills),
        interests: mergeArrays(draftProfile.interests, ext.interests),
        favouriteSubjects: mergeArrays(draftProfile.favouriteSubjects, ext.favouriteSubjects),
        careerAmbitions: ext.careerAmbitions || draftProfile.careerAmbitions,
        targetSkills: mergeArrays(draftProfile.targetSkills, ext.targetSkills?.length ? ext.targetSkills : data.suggestedTargets),
        previousCourses: mergeArrays(draftProfile.previousCourses, ext.previousCourses),
        learningPreferences: ext.learningPreferences || draftProfile.learningPreferences,
        dailyHours: typeof ext.dailyHours === 'number' && ext.dailyHours >= 0.5 ? ext.dailyHours : draftProfile.dailyHours,
        commitments: ext.commitments || draftProfile.commitments,
        targetDeadline: ext.targetDeadline || draftProfile.targetDeadline,
        conversationSummary: ext.conversationSummary || draftProfile.conversationSummary || trimmed,
      };

      setDraftProfile(updatedProfile);
      setCompleteness(Math.min(100, Math.max(completeness, data.completeness ?? 40)));
      if (data.suggestedTargets?.length) {
        setSuggestedTargets(mergeArrays(suggestedTargets, data.suggestedTargets));
      }

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: data.reply,
          scenarioLabel: data.scenarioLabel,
          choices: data.choices,
        },
      ]);

      // Persist automatically when meaningful fields are extracted
      if (uid && (data.readyForAnalysis || updatedProfile.targetSkills.length > 0)) {
        await onSaveProfile(updatedProfile);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI discovery service.');
    } finally {
      setLoading(false);
    }
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const toggleVoice = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setError('Voice input is not supported in this browser. You can type or tap scenario choices below.');
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => {
      setListening(false);
    };
    recognition.onend = () => {
      setListening(false);
    };
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  const handleManualSave = async () => {
    setSaving(true);
    setSaveNotice(null);
    setError(null);
    try {
      await onSaveProfile(draftProfile);
      setSaveNotice('Profile synced to cloud');
      setTimeout(() => setSaveNotice(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const primaryTarget = draftProfile.targetSkills[0] || suggestedTargets[0] || '';
  const hanumanMood: GatekeeperExpression = listening
    ? 'listening'
    : loading
      ? 'thinking'
      : completeness >= 75
        ? 'celebrating'
        : messages.length > 1
          ? 'talking'
          : 'greeting';

  const hanumanBubble = listening
    ? "I'm listening! Tell me about your studies, favorite subjects, or what you'd like to build."
    : loading
      ? 'Mapping your interests and background into skill constellations...'
      : completeness >= 75
        ? `Awesome progress (${completeness}% mapped)! Check Skill Feasibility or launch your first Roadmap anytime.`
        : 'Welcome to AI Discovery! Share your background or tap a scenario card so we can chart your constellation.';

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Conversational Discovery Panel */}
      <div className="xl:col-span-7 bg-[#10172F] border border-[#263D78] rounded-xl flex flex-col h-[680px]">
        <div className="px-6 py-4 border-b border-[#263D78] flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-[#26C7E8]">AI Discovery Engine</p>
            <h2 className="font-display text-lg font-semibold text-white">
              Conversational Skill &amp; Ambition Explorer
            </h2>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs font-mono text-[#F2BB58] tabular-nums">
              {completeness}% Mapped
            </span>
            <button
              type="button"
              onClick={() => setMessages([INITIAL_MESSAGE])}
              title="Restart discovery conversation"
              className="p-2 rounded-lg border border-[#263D78] text-slate-300 hover:text-white hover:border-[#26C7E8] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Message History */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {messages.map((msg, idx) => (
            <div key={idx} className={msg.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
              <div
                className={`max-w-[88%] rounded-xl px-4 py-3.5 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#263D78] text-white'
                    : 'bg-[#0B1022] border border-[#263D78] text-slate-200'
                }`}
              >
                {msg.scenarioLabel && msg.role === 'assistant' && (
                  <p className="text-[11px] font-mono text-[#F2BB58] mb-1.5">
                    {msg.scenarioLabel}
                  </p>
                )}
                <p>{msg.text}</p>

                {msg.role === 'assistant' && msg.choices && msg.choices.length > 0 && idx === messages.length - 1 && (
                  <div className="mt-3.5 space-y-2">
                    {msg.choices.map((choice, cIdx) => (
                      <button
                        key={cIdx}
                        type="button"
                        disabled={loading}
                        onClick={() => sendMessage(choice)}
                        className="w-full text-left px-3.5 py-2.5 rounded-lg bg-[#10172F] border border-[#263D78] text-xs text-slate-200 hover:border-[#26C7E8] hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {choice}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-xs text-[#26C7E8] font-mono">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Analyzing your response and mapping skill signals...</span>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {error && (
          <div className="mx-6 mb-2 px-3.5 py-2 rounded-lg bg-rose-950/70 border border-rose-500/40 text-xs text-rose-200">
            {error}
          </div>
        )}

        {/* Composer */}
        <form onSubmit={handleFormSubmit} className="p-4 border-t border-[#263D78] flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleVoice}
            aria-label={listening ? 'Stop voice input' : 'Start voice input'}
            className={`p-2.5 rounded-lg border transition-colors shrink-0 cursor-pointer ${
              listening
                ? 'bg-rose-600/20 border-rose-500 text-rose-300'
                : 'bg-[#0B1022] border-[#263D78] text-slate-300 hover:text-white hover:border-[#26C7E8]'
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Describe your background, interests, schedule, or goals in plain language..."
            className="flex-1 bg-[#0B1022] border border-[#263D78] rounded-lg px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#26C7E8]"
          />

          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-4 py-2.5 rounded-lg bg-[#26C7E8] text-[#0B1022] font-semibold text-sm flex items-center gap-1.5 hover:bg-[#49D3F0] transition-colors disabled:opacity-50 shrink-0 cursor-pointer"
          >
            <span>Send</span>
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>

      {/* Live 3D Onboarding Companion + Extracted Profile */}
      <div className="xl:col-span-5 space-y-5">
        <CharacterStage3D
          character="hanuman"
          showPortal
          expression={hanumanMood}
          subtitle="Gatekeeper · Lord Hanuman"
          title="Bal Hanuman · Skill Explorer"
          heightClass="h-56"
          showExpressionBar={false}
          speechText={hanumanBubble}
        />

        <div className="bg-[#10172F] border border-[#263D78] rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-mono text-[#F2BB58]">Live Learner Profile</p>
              <h3 className="font-display text-lg font-semibold text-white">
                Extracted Signals &amp; Constraints
              </h3>
            </div>
          <button
            type="button"
            onClick={handleManualSave}
            disabled={saving}
            className="px-3.5 py-2 rounded-lg border border-[#263D78] text-xs font-medium text-white hover:border-[#26C7E8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>

        {saveNotice && (
          <div className="flex items-center gap-2 text-xs text-emerald-300">
            <CheckCircle2 className="w-4 h-4" />
            <span>{saveNotice}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-[11px] font-mono text-slate-400 mb-1">Degree / Background</label>
            <input
              type="text"
              value={draftProfile.degree}
              onChange={(e) => setDraftProfile((p) => ({ ...p, degree: e.target.value }))}
              placeholder="e.g. B.Tech Mechanical"
              className="w-full bg-[#0B1022] border border-[#263D78] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#26C7E8]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-mono text-slate-400 mb-1">Academic Year / Role</label>
            <input
              type="text"
              value={draftProfile.academicYear}
              onChange={(e) => setDraftProfile((p) => ({ ...p, academicYear: e.target.value }))}
              placeholder="e.g. 2nd Year / Junior Engineer"
              className="w-full bg-[#0B1022] border border-[#263D78] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#26C7E8]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-mono text-slate-400 mb-1">Daily Study Hours</label>
            <input
              type="number"
              min={0.5}
              max={14}
              step={0.5}
              value={draftProfile.dailyHours}
              onChange={(e) => setDraftProfile((p) => ({ ...p, dailyHours: Number(e.target.value) || 1 }))}
              className="w-full bg-[#0B1022] border border-[#263D78] rounded-lg px-3 py-2 text-xs font-mono text-white tabular-nums focus:outline-none focus:border-[#26C7E8]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-mono text-slate-400 mb-1">Target Deadline</label>
            <input
              type="text"
              value={draftProfile.targetDeadline}
              onChange={(e) => setDraftProfile((p) => ({ ...p, targetDeadline: e.target.value }))}
              placeholder="e.g. 12 weeks / June 2027"
              className="w-full bg-[#0B1022] border border-[#263D78] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#26C7E8]"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-mono text-slate-400 mb-1">
            College / School / Job Commitments
          </label>
          <input
            type="text"
            value={draftProfile.commitments}
            onChange={(e) => setDraftProfile((p) => ({ ...p, commitments: e.target.value }))}
            placeholder="e.g. Classes Mon-Fri 9am-4pm, lab on Wed"
            className="w-full bg-[#0B1022] border border-[#263D78] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#26C7E8]"
          />
        </div>

        <div>
          <label className="block text-[11px] font-mono text-slate-400 mb-1">
            Target Skills to Explore (comma separated)
          </label>
          <input
            type="text"
            value={draftProfile.targetSkills.join(', ')}
            onChange={(e) =>
              setDraftProfile((p) => ({
                ...p,
                targetSkills: e.target.value
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
              }))
            }
            placeholder="e.g. Robotics & ROS 2, MERN Stack, AI & Machine Learning"
            className="w-full bg-[#0B1022] border border-[#263D78] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#26C7E8]"
          />
        </div>

        <div className="pt-2 border-t border-[#263D78] space-y-2 text-xs">
          <div className="flex justify-between gap-4">
            <span className="text-slate-400">Existing Skills</span>
            <span className="text-slate-200 text-right">
              {draftProfile.existingSkills.length ? draftProfile.existingSkills.join(' · ') : 'None listed yet'}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-400">Interests &amp; Subjects</span>
            <span className="text-slate-200 text-right">
              {mergeArrays(draftProfile.interests, draftProfile.favouriteSubjects).length
                ? mergeArrays(draftProfile.interests, draftProfile.favouriteSubjects).join(' · ')
                : 'Exploring via chat'}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-400">Learning Style</span>
            <span className="text-slate-200 text-right">
              {draftProfile.learningPreferences || 'Adaptive mix'}
            </span>
          </div>
        </div>

        {suggestedTargets.length > 0 && (
          <div className="pt-3 border-t border-[#263D78]">
            <p className="text-[11px] font-mono text-[#26C7E8] mb-2">
              Inferred Skill Directions
            </p>
            <div className="flex flex-wrap gap-2">
              {suggestedTargets.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onProceedToFeasibility(t)}
                  className="px-3 py-1.5 rounded-lg bg-[#0B1022] border border-[#263D78] text-xs text-white hover:border-[#26C7E8] transition-colors cursor-pointer"
                >
                  Analyze {t}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="pt-3 border-t border-[#263D78] flex flex-wrap gap-3">
          <button
            type="button"
            disabled={!primaryTarget}
            onClick={() => onProceedToFeasibility(primaryTarget)}
            className="flex-1 py-2.5 px-4 rounded-lg bg-[#7654DA] text-white font-semibold text-xs flex items-center justify-center gap-1.5 hover:bg-[#8766E5] transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            <span>Check Skill Feasibility</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!primaryTarget}
            onClick={() => onProceedToRoadmap(primaryTarget)}
            className="flex-1 py-2.5 px-4 rounded-lg bg-[#26C7E8] text-[#0B1022] font-semibold text-xs flex items-center justify-center gap-1.5 hover:bg-[#49D3F0] transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            <span>Generate Roadmap</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        </div>
      </div>
    </div>
  );
}
