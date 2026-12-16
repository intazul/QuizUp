import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  Clock,
  Download,
  Infinity as InfinityIcon,
  Moon,
  Sparkles,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { DifficultyMode, StudyPreferences } from '../types/study';
import { SUBJECT_DOMAINS } from '../data/questionBank';
import { CARTOON_ASSETS, TOPIC_VISUALS } from '../assets/cartoonAssets';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface SettingsViewProps {
  preferences: StudyPreferences;
  localStats: {
    reviews: number;
    trackedCards: number;
    flagged: number;
    notes: number;
  };
  onUpdatePreferences: (next: StudyPreferences) => Promise<void>;
  onExportBackup: () => Promise<void>;
  onImportBackup: (json: string) => Promise<void>;
  onResetProgress: () => Promise<void>;
  onBack: () => void;
  onHapticTap: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  preferences,
  localStats,
  onUpdatePreferences,
  onExportBackup,
  onImportBackup,
  onResetProgress,
  onBack,
  onHapticTap,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const update = (patch: Partial<StudyPreferences>) => {
    onHapticTap();
    void onUpdatePreferences({ ...preferences, ...patch });
  };

  const selectedTopics = preferences.selectedTopics ?? [];
  const allTopicsActive =
    selectedTopics.length === 0 || selectedTopics.length >= SUBJECT_DOMAINS.length;

  const toggleTopic = (topicId: string) => {
    if (allTopicsActive) {
      update({ selectedTopics: [topicId] });
      return;
    }
    if (selectedTopics.includes(topicId)) {
      const next = selectedTopics.filter((id) => id !== topicId);
      update({ selectedTopics: next });
    } else {
      const next = [...selectedTopics, topicId];
      update({
        selectedTopics: next.length >= SUBJECT_DOMAINS.length ? [] : next,
      });
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await onImportBackup(text);
      setStatusMsg('Offline backup restored successfully!');
    } catch {
      setStatusMsg('Could not read backup file.');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-5xl mx-auto space-y-6 pb-8"
    >
      {/* Top Return Row (Requested <a> and <p> removed cleanly) */}
      <div className="relative flex flex-wrap items-center justify-between gap-4 pb-4">
        <div>
          <button
            type="button"
            onClick={() => {
              onHapticTap();
              onBack();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border-2 border-indigo-950/15 dark:border-white/15 bg-white dark:bg-[#1E2242] text-xs font-bold text-[#1E1B4B] dark:text-white hover:border-amber-400 transition-colors mb-2 cursor-pointer cartoon-btn-3d"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Dashboard
          </button>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1E1B4B] dark:text-white">
            Settings
          </h1>
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1 rounded-full bg-gradient-to-r from-amber-300 via-sky-300 to-emerald-300 dark:from-amber-500/40 dark:via-sky-500/40 dark:to-emerald-500/40"
        />
      </div>

      {/* Topic Selection Studio Card */}
      <section className="p-5 sm:p-7 rounded-[2rem] border-3 border-sky-300 dark:border-sky-500/40 bg-white/95 dark:bg-[#1B1F3B] atelier-surface space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1E1B4B] dark:text-white">
              Choose Quiz Topics
            </h2>
            <p className="text-xs font-semibold text-indigo-900/70 dark:text-indigo-200/80">
              {allTopicsActive
                ? `All ${SUBJECT_DOMAINS.length} Topics Active — mix & match any subjects you love!`
                : `${selectedTopics.length} Topic${selectedTopics.length === 1 ? '' : 's'} Active for Roadmap & Quizzes`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => update({ selectedTopics: [] })}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-bold border-2 transition-all cursor-pointer cartoon-btn-3d ${
              allTopicsActive
                ? 'bg-amber-400 text-[#1E1B4B] border-amber-500'
                : 'bg-sky-50 dark:bg-[#242A50] text-[#1E1B4B] dark:text-white border-sky-300 dark:border-sky-500/40 hover:border-amber-400'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            All Topics
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {SUBJECT_DOMAINS.map((dom) => {
            const isSelected = allTopicsActive || selectedTopics.includes(dom.id);
            const visual = TOPIC_VISUALS[dom.id];
            return (
              <motion.button
                key={dom.id}
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => toggleTopic(dom.id)}
                className={`text-left p-3 rounded-2xl border-2 flex items-center gap-3 transition-all cursor-pointer ${
                  isSelected
                    ? `${visual?.accentBg || 'bg-amber-50 dark:bg-amber-950/30'} ${visual?.accentBorder || 'border-amber-300'} shadow-[0_4px_0_rgba(30,27,75,0.08)]`
                    : 'bg-zinc-50/70 dark:bg-[#14172E]/70 border-indigo-950/10 dark:border-white/10 opacity-65 hover:opacity-100'
                }`}
              >
                <div className="w-12 h-12 rounded-xl overflow-hidden border-2 border-white dark:border-white/20 bg-amber-100 shrink-0 shadow-xs">
                  <img
                    src={visual?.image || CARTOON_ASSETS.owlMascot}
                    alt={dom.label}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-display text-sm font-bold text-[#1E1B4B] dark:text-white truncate">
                    {dom.label}
                  </div>
                  <div className="text-[11px] font-semibold text-indigo-900/65 dark:text-indigo-200/75 truncate">
                    {dom.subtitle}
                  </div>
                </div>
                <div
                  className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${
                    isSelected
                      ? 'bg-emerald-500 border-emerald-600 text-white'
                      : 'border-indigo-950/20 dark:border-white/25 bg-white/70 dark:bg-white/5'
                  }`}
                >
                  {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Two-Column Cartoon Calibration Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Column: Game Calibration + Sounds */}
        <div className="lg:col-span-7 space-y-6">
          <section className="p-6 sm:p-7 rounded-[2rem] border-3 border-amber-300 dark:border-amber-500/40 bg-white/95 dark:bg-[#1B1F3B] atelier-surface space-y-5">
            <h2 className="font-display text-xl font-bold text-[#1E1B4B] dark:text-white border-b-2 border-amber-200/70 dark:border-white/10 pb-2.5">
              Play & Timer Settings
            </h2>

            <div className="space-y-4">
              {/* Theme Switcher */}
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-bold text-[#1E1B4B] dark:text-white">
                    Sky Theme
                  </div>
                  <div className="text-xs font-semibold text-indigo-900/65 dark:text-indigo-200/75">
                    Sunny Cream Day or Cozy Starry Night
                  </div>
                </div>
                <div className="inline-flex p-1 rounded-2xl bg-amber-100/80 dark:bg-[#13152A] border-2 border-amber-200 dark:border-white/10 shrink-0">
                  <button
                    type="button"
                    onClick={() => update({ theme: 'light' })}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                      preferences.theme === 'light'
                        ? 'bg-white text-[#1E1B4B] shadow-xs'
                        : 'text-indigo-900/60 dark:text-indigo-200/70'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5 text-amber-500" /> Sunny
                  </button>
                  <button
                    type="button"
                    onClick={() => update({ theme: 'dark' })}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                      preferences.theme === 'dark'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-indigo-900/60 dark:text-indigo-200/70'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5 text-amber-300" /> Night
                  </button>
                </div>
              </div>

              {/* Time-Bound On / Off */}
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-bold text-[#1E1B4B] dark:text-white">
                    Time-Bound Mode
                  </div>
                  <div className="text-xs font-semibold text-indigo-900/65 dark:text-indigo-200/75">
                    5.0s countdown race vs. relaxed untimed play
                  </div>
                </div>
                <div className="inline-flex p-1 rounded-2xl bg-sky-100/80 dark:bg-[#13152A] border-2 border-sky-200 dark:border-white/10 shrink-0">
                  <button
                    type="button"
                    onClick={() => update({ timedMode: true })}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                      preferences.timedMode
                        ? 'bg-amber-400 text-[#1E1B4B] shadow-xs'
                        : 'text-indigo-900/60 dark:text-indigo-200/70'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" /> 5s On
                  </button>
                  <button
                    type="button"
                    onClick={() => update({ timedMode: false })}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                      !preferences.timedMode
                        ? 'bg-emerald-500 text-white shadow-xs'
                        : 'text-indigo-900/60 dark:text-indigo-200/70'
                    }`}
                  >
                    <InfinityIcon className="w-3.5 h-3.5" /> Off
                  </button>
                </div>
              </div>

              {/* Difficulty Curve */}
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-bold text-[#1E1B4B] dark:text-white">
                    Challenge Level
                  </div>
                  <div className="text-xs font-semibold text-indigo-900/65 dark:text-indigo-200/75">
                    Progressive starts gentle and climbs higher
                  </div>
                </div>
                <select
                  value={preferences.difficultyMode}
                  onChange={(e) => update({ difficultyMode: e.target.value as DifficultyMode })}
                  className="px-3 py-2 text-xs font-bold rounded-2xl border-2 border-indigo-200 dark:border-white/15 bg-amber-50/70 dark:bg-[#13152A] text-[#1E1B4B] dark:text-white focus:outline-none focus:border-amber-400"
                >
                  <option value="progressive">Easy → Hard (Auto)</option>
                  <option value="easy">Easy Only</option>
                  <option value="medium">Medium Only</option>
                  <option value="hard">Hard Only</option>
                </select>
              </div>

              {/* Daily Goal */}
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-bold text-[#1E1B4B] dark:text-white">
                    Daily Quest Goal
                  </div>
                  <div className="text-xs font-semibold text-indigo-900/65 dark:text-indigo-200/75">
                    Questions per day (+10 XP each correct!)
                  </div>
                </div>
                <input
                  type="number"
                  min={5}
                  max={500}
                  value={preferences.dailyGoal}
                  onChange={(e) =>
                    update({ dailyGoal: Math.max(5, Math.min(500, Number(e.target.value) || 25)) })
                  }
                  className="w-20 px-3 py-1.5 text-sm font-mono font-bold text-center rounded-2xl border-2 border-indigo-200 dark:border-white/15 bg-amber-50/70 dark:bg-[#13152A] text-[#1E1B4B] dark:text-white focus:outline-none focus:border-amber-400 tabular-nums"
                />
              </div>

              {/* Domain Sprint Length */}
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-bold text-[#1E1B4B] dark:text-white">
                    Quick Sprint Length
                  </div>
                  <div className="text-xs font-semibold text-indigo-900/65 dark:text-indigo-200/75">
                    Questions per topic sprint
                  </div>
                </div>
                <div className="inline-flex p-1 rounded-2xl bg-emerald-100/70 dark:bg-[#13152A] border-2 border-emerald-200 dark:border-white/10 shrink-0">
                  {[8, 10, 15, 20].map((len) => (
                    <button
                      key={len}
                      type="button"
                      onClick={() => update({ quizLength: len })}
                      className={`px-3 py-1 text-xs font-mono font-bold rounded-xl transition-all cursor-pointer tabular-nums ${
                        preferences.quizLength === len
                          ? 'bg-white dark:bg-emerald-500 text-[#1E1B4B] dark:text-white shadow-xs'
                          : 'text-indigo-900/60 dark:text-indigo-200/70'
                      }`}
                    >
                      {len}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="p-6 sm:p-7 rounded-[2rem] border-3 border-purple-300 dark:border-purple-500/40 bg-white/95 dark:bg-[#1B1F3B] atelier-surface space-y-4">
            <h2 className="font-display text-xl font-bold text-[#1E1B4B] dark:text-white border-b-2 border-purple-200/70 dark:border-white/10 pb-2.5">
              Fun & Sound Effects
            </h2>

            <div className="space-y-4">
              {[
                {
                  title: 'Quick-Fire Auto-Advance',
                  desc: 'Jump to the next question 0.95s after answering',
                  active: preferences.autoAdvanceQuiz,
                  onToggle: () => update({ autoAdvanceQuiz: !preferences.autoAdvanceQuiz }),
                },
                {
                  title: 'Tactile Vibrations',
                  desc: 'Gentle buzz feedback when tapping answers',
                  active: preferences.hapticsEnabled,
                  onToggle: () => update({ hapticsEnabled: !preferences.hapticsEnabled }),
                },
                {
                  title: 'Playful Audio Chimes',
                  desc: 'Cheerful sound pops, combos & celebration notes',
                  active: preferences.soundEnabled,
                  onToggle: () => update({ soundEnabled: !preferences.soundEnabled }),
                },
              ].map((item) => (
                <div key={item.title} className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-bold text-[#1E1B4B] dark:text-white">
                      {item.title}
                    </div>
                    <div className="text-xs font-semibold text-indigo-900/65 dark:text-indigo-200/75">
                      {item.desc}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={item.onToggle}
                    className={`px-4 py-1.5 text-xs font-bold rounded-2xl border-2 transition-all cursor-pointer cartoon-btn-3d ${
                      item.active
                        ? 'bg-emerald-500 text-white border-emerald-600'
                        : 'bg-zinc-100 dark:bg-[#13152A] border-indigo-200 dark:border-white/15 text-indigo-900/60 dark:text-indigo-200/70'
                    }`}
                  >
                    {item.active ? 'On' : 'Off'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right Column: Progress Counts + Offline Backup */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <section className="p-6 sm:p-7 rounded-[2rem] border-3 border-emerald-300 dark:border-emerald-500/40 bg-white/95 dark:bg-[#1B1F3B] atelier-surface space-y-4">
            <h2 className="font-display text-xl font-bold text-[#1E1B4B] dark:text-white border-b-2 border-emerald-200/70 dark:border-white/10 pb-2.5">
              Saved on Your Device
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border-2 border-amber-200 dark:border-amber-500/30">
                <div className="font-mono text-2xl font-bold gold-foil-text tabular-nums">
                  {localStats.reviews.toLocaleString('en-US')}
                </div>
                <div className="text-xs font-bold text-indigo-900/70 dark:text-indigo-200/80 mt-0.5">
                  Questions Played
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-sky-50 dark:bg-sky-950/30 border-2 border-sky-200 dark:border-sky-500/30">
                <div className="font-mono text-2xl font-bold text-sky-700 dark:text-sky-300 tabular-nums">
                  {localStats.trackedCards.toLocaleString('en-US')}
                </div>
                <div className="text-xs font-bold text-indigo-900/70 dark:text-indigo-200/80 mt-0.5">
                  Cards Learned
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border-2 border-rose-200 dark:border-rose-500/30">
                <div className="font-mono text-2xl font-bold text-rose-600 dark:text-rose-300 tabular-nums">
                  {localStats.flagged}
                </div>
                <div className="text-xs font-bold text-indigo-900/70 dark:text-indigo-200/80 mt-0.5">
                  Saved Favorites
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-purple-50 dark:bg-purple-950/30 border-2 border-purple-200 dark:border-purple-500/30">
                <div className="font-mono text-2xl font-bold text-purple-700 dark:text-purple-300 tabular-nums">
                  {localStats.notes}
                </div>
                <div className="text-xs font-bold text-indigo-900/70 dark:text-indigo-200/80 mt-0.5">
                  Study Notes
                </div>
              </div>
            </div>
          </section>

          <section className="flex-1 p-6 sm:p-7 rounded-[2rem] border-3 border-orange-300 dark:border-orange-500/40 bg-white/95 dark:bg-[#1B1F3B] atelier-surface flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <h2 className="font-display text-xl font-bold text-[#1E1B4B] dark:text-white border-b-2 border-orange-200/70 dark:border-white/10 pb-2.5">
                Offline Backup & App
              </h2>

              {!isInstalled && (isInstallable || isIOS) && (
                <div className="p-4 rounded-2xl border-2 border-amber-300 bg-amber-50 dark:bg-amber-950/30 space-y-2.5">
                  <div className="text-xs font-bold text-[#1E1B4B] dark:text-white">
                    Install Offline App
                  </div>
                  {isInstallable ? (
                    <button
                      type="button"
                      onClick={() => {
                        onHapticTap();
                        void install();
                      }}
                      className="w-full py-2.5 text-xs font-bold rounded-2xl bg-amber-400 text-[#1E1B4B] border-2 border-amber-500 cartoon-btn-3d cursor-pointer"
                    >
                      Install QuizUp on Device
                    </button>
                  ) : (
                    <p className="text-xs font-semibold text-indigo-900/70 dark:text-indigo-200/80 leading-relaxed">
                      On iOS Safari: tap Share, then "Add to Home Screen" for full offline play!
                    </p>
                  )}
                </div>
              )}

              {statusMsg && (
                <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  {statusMsg}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onHapticTap();
                    void onExportBackup().then(() => setStatusMsg('Exported local JSON backup!'));
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-bold rounded-2xl border-2 border-sky-300 dark:border-sky-500/40 bg-sky-50 dark:bg-sky-950/30 text-[#1E1B4B] dark:text-white hover:border-amber-400 transition-colors cursor-pointer cartoon-btn-3d"
                >
                  <Download className="w-3.5 h-3.5" /> Export Save
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onHapticTap();
                    fileInputRef.current?.click();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-bold rounded-2xl border-2 border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 text-[#1E1B4B] dark:text-white hover:border-amber-400 transition-colors cursor-pointer cartoon-btn-3d"
                >
                  <Upload className="w-3.5 h-3.5" /> Restore Save
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>
            </div>

            <div className="pt-4 border-t-2 border-amber-200/60 dark:border-white/10 flex items-center justify-between gap-3">
              <span className="text-xs font-bold text-indigo-900/65 dark:text-indigo-200/75">
                Clear saved scores & XP
              </span>
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => {
                    onHapticTap();
                    setConfirmReset(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-2xl border-2 border-rose-300 dark:border-rose-500/40 text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Reset Stats
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onHapticTap();
                    void onResetProgress().then(() => {
                      setConfirmReset(false);
                      setStatusMsg('All local progress cleared.');
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-2xl bg-rose-500 text-white border-2 border-rose-600 cartoon-btn-3d cursor-pointer"
                >
                  Confirm Reset
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    </motion.div>
  );
};
