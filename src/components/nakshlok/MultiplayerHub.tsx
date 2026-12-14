import { useEffect, useState } from 'react';
import { Award, Building2, Plus, Trophy, UserPlus, Users, X } from 'lucide-react';
import type { LeaderboardEntry, LokProgression, TeamChallenge, UserProfile } from '../../types/naksh';
import {
  createTeamChallenge,
  joinTeamChallenge,
  listGlobalLeaderboard,
  listTeamChallenges,
  syncLeaderboardEntry,
} from '../../lib/firestoreService';

interface MultiplayerHubProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  lok: LokProgression;
  onUpdateCollegeAndFriends: (updates: { college?: string; friends?: string[] }) => Promise<void>;
}

export default function MultiplayerHub({
  isOpen,
  onClose,
  profile,
  lok,
  onUpdateCollegeAndFriends,
}: MultiplayerHubProps) {
  const [tab, setTab] = useState<'global' | 'college' | 'friends' | 'challenges'>('global');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [challenges, setChallenges] = useState<TeamChallenge[]>([]);
  const [loading, setLoading] = useState(false);
  const [collegeInput, setCollegeInput] = useState(lok.college || '');
  const [friendUidInput, setFriendUidInput] = useState('');
  const [newChallengeTitle, setNewChallengeTitle] = useState('');
  const [newChallengeDomain, setNewChallengeDomain] = useState('Programming & AI');
  const [busy, setBusy] = useState(false);

  const loadSocialData = async () => {
    setLoading(true);
    try {
      await syncLeaderboardEntry(profile, lok);
      const [lb, tc] = await Promise.all([listGlobalLeaderboard(50), listTeamChallenges()]);
      setEntries(lb);
      setChallenges(tc);
    } catch (err) {
      console.warn('Multiplayer hub load error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setCollegeInput(lok.college || '');
      void loadSocialData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const collegeEntries = entries.filter(
    (e) =>
      lok.college.trim().length > 0 &&
      e.college.trim().toLowerCase() === lok.college.trim().toLowerCase(),
  );

  const friendEntries = entries.filter(
    (e) => e.uid === profile.uid || lok.friends.includes(e.uid),
  );

  const activeRows =
    tab === 'global' ? entries : tab === 'college' ? collegeEntries : friendEntries;

  const handleSaveCollege = async () => {
    setBusy(true);
    try {
      await onUpdateCollegeAndFriends({ college: collegeInput.trim().slice(0, 140) });
      await loadSocialData();
    } finally {
      setBusy(false);
    }
  };

  const handleAddFriend = async () => {
    const uid = friendUidInput.trim();
    if (!uid || uid === profile.uid || lok.friends.includes(uid)) return;
    setBusy(true);
    try {
      await onUpdateCollegeAndFriends({ friends: [...lok.friends, uid] });
      setFriendUidInput('');
      await loadSocialData();
    } finally {
      setBusy(false);
    }
  };

  const handleCreateChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChallengeTitle.trim() || busy) return;
    setBusy(true);
    try {
      const created = await createTeamChallenge(
        profile.uid,
        profile.displayName,
        newChallengeTitle.trim(),
        newChallengeDomain,
        12,
      );
      setChallenges((prev) => [created, ...prev]);
      setNewChallengeTitle('');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinChallenge = async (challenge: TeamChallenge) => {
    setBusy(true);
    try {
      const updated = await joinTeamChallenge(challenge, profile.uid, profile.displayName);
      setChallenges((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
      <div className="w-full max-w-4xl rounded-2xl border border-[#26C7E8]/35 bg-[#10172F] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-white/10 bg-[#172145]">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-[#F2BB58]" />
            <div>
              <h3 className="text-base font-bold text-white">Cosmic Guild &amp; Achievement Leaderboards</h3>
              <p className="text-xs text-slate-300">
                Ranked strictly by real learning achievements, constellations, and boss victories—never screen time.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg border border-white/10 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-nav */}
        <div className="flex flex-wrap items-center gap-2 px-5 py-3 border-b border-white/10 bg-[#0D1329]">
          {[
            { id: 'global', label: 'Global Leaderboard', icon: Trophy },
            { id: 'college', label: 'College Leaderboard', icon: Building2 },
            { id: 'friends', label: 'Friends', icon: Users },
            { id: 'challenges', label: 'Weekly Team Challenges', icon: Award },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer inline-flex items-center gap-1.5 ${
                  tab === item.id
                    ? 'border-[#26C7E8] bg-[#26C7E8]/20 text-white'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {tab === 'college' && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-[#0A1022] p-3.5">
              <input
                type="text"
                value={collegeInput}
                onChange={(e) => setCollegeInput(e.target.value)}
                placeholder="Enter your college / university name..."
                className="flex-1 min-w-[200px] bg-[#10172F] border border-white/15 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#26C7E8]"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSaveCollege()}
                className="px-3.5 py-1.5 rounded-lg bg-[#26C7E8] text-[#10172F] text-xs font-bold cursor-pointer"
              >
                Save College
              </button>
            </div>
          )}

          {tab === 'friends' && (
            <div className="rounded-xl border border-white/10 bg-[#0A1022] p-3.5 space-y-2.5">
              <div className="text-xs text-slate-300">
                Your Explorer ID: <code className="px-2 py-0.5 rounded bg-white/10 text-[#F2BB58]">{profile.uid}</code>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={friendUidInput}
                  onChange={(e) => setFriendUidInput(e.target.value)}
                  placeholder="Paste a friend's Explorer ID to compare achievements..."
                  className="flex-1 min-w-[220px] bg-[#10172F] border border-white/15 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#26C7E8]"
                />
                <button
                  type="button"
                  disabled={busy || !friendUidInput.trim()}
                  onClick={() => void handleAddFriend()}
                  className="px-3.5 py-1.5 rounded-lg bg-[#F2BB58] text-[#10172F] text-xs font-bold cursor-pointer inline-flex items-center gap-1"
                >
                  <UserPlus className="w-3.5 h-3.5" /> Add Friend
                </button>
              </div>
            </div>
          )}

          {tab !== 'challenges' ? (
            loading ? (
              <p className="text-sm text-slate-300 text-center py-8">Loading cosmic standings...</p>
            ) : activeRows.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-8">
                {tab === 'college'
                  ? 'Set your college name above to compare achievements with classmates.'
                  : 'No ranked explorers found in this view yet.'}
              </p>
            ) : (
              <div className="space-y-2">
                {activeRows.map((row, idx) => {
                  const isMe = row.uid === profile.uid;
                  return (
                    <div
                      key={row.uid}
                      className={`rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
                        isMe ? 'border-[#F2BB58] bg-[#F2BB58]/10' : 'border-white/10 bg-[#0A1022]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-7 h-7 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-xs font-bold text-[#F2BB58]">
                          #{idx + 1}
                        </span>
                        <div>
                          <div className="text-sm font-bold text-white">
                            {row.displayName} {isMe && <span className="text-[11px] text-[#F2BB58]">(You)</span>}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {row.evolutionStage} · Lv {row.level}
                            {row.college ? ` · ${row.college}` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 text-xs text-slate-300">
                        <span>{row.constellationsCount} Constellations</span>
                        <span>{row.bossesDefeated} Bosses</span>
                        <span className="font-bold text-[#26C7E8]">{row.achievementScore} Score</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            <div className="space-y-4">
              <form
                onSubmit={handleCreateChallenge}
                className="rounded-xl border border-white/10 bg-[#0A1022] p-4 grid sm:grid-cols-[1fr_180px_auto] gap-2.5"
              >
                <input
                  type="text"
                  value={newChallengeTitle}
                  onChange={(e) => setNewChallengeTitle(e.target.value)}
                  placeholder="Create weekly team sprint (e.g., 12 React Stars this week)..."
                  className="bg-[#10172F] border border-white/15 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#26C7E8]"
                />
                <select
                  value={newChallengeDomain}
                  onChange={(e) => setNewChallengeDomain(e.target.value)}
                  className="bg-[#10172F] border border-white/15 rounded-lg px-2.5 py-2 text-xs text-white"
                >
                  <option>Programming &amp; AI</option>
                  <option>Mathematics &amp; Logic</option>
                  <option>Robotics &amp; Systems</option>
                  <option>Cybersecurity &amp; Cloud</option>
                </select>
                <button
                  type="submit"
                  disabled={busy || !newChallengeTitle.trim()}
                  className="px-3.5 py-2 rounded-lg bg-[#26C7E8] text-[#10172F] text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Launch Sprint
                </button>
              </form>

              <div className="grid sm:grid-cols-2 gap-3.5">
                {challenges.length === 0 ? (
                  <p className="text-sm text-slate-400 col-span-2 text-center py-6">
                    No weekly team challenges yet—launch the first cosmic sprint above!
                  </p>
                ) : (
                  challenges.map((ch) => {
                    const joined = ch.memberUids.includes(profile.uid);
                    const pct = Math.min(100, Math.round((ch.currentProgress / ch.targetAchievements) * 100));
                    return (
                      <div
                        key={ch.id}
                        className="rounded-xl border border-white/15 bg-[#0A1022] p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[11px] uppercase tracking-wider text-[#26C7E8] font-semibold">
                              {ch.domain} · {ch.weekKey}
                            </span>
                            <h4 className="text-sm font-bold text-white mt-0.5">{ch.title}</h4>
                          </div>
                          {!joined ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleJoinChallenge(ch)}
                              className="px-3 py-1 rounded-lg bg-[#F2BB58] text-[#10172F] text-xs font-bold cursor-pointer"
                            >
                              Join
                            </button>
                          ) : (
                            <span className="text-[11px] font-semibold text-emerald-300">Joined</span>
                          )}
                        </div>

                        <div>
                          <div className="flex justify-between text-xs text-slate-300 mb-1">
                            <span>Team Achievements</span>
                            <span>{ch.currentProgress} / {ch.targetAchievements}</span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-[#26C7E8] to-[#F2BB58]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        <p className="text-[11px] text-slate-400">
                          Squad ({ch.memberNames.length}): {ch.memberNames.slice(0, 5).join(', ')}
                        </p>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
