import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BarChart3,
  Clock,
  Compass,
  Infinity as InfinityIcon,
  Moon,
  Play,
  Search,
  Settings,
  Sparkles,
  Sun,
  User,
  X,
} from 'lucide-react';
import { DIFFICULTY_LABELS, Question } from '../types/study';
import { SUBJECT_DOMAINS, searchBankQuestions } from '../data/questionBank';
import { CARTOON_ASSETS, TOPIC_VISUALS } from '../assets/cartoonAssets';

interface CommandPaletteModalProps {
  theme: 'light' | 'dark';
  timedMode: boolean;
  quizLength: number;
  dailyCompleted: boolean;
  onLaunchDailyChallenge: () => void;
  onLaunchDomainSprint: (domainId: string, label: string) => void;
  onPracticeSingle: (q: Question) => void;
  onNavigate: (view: 'roadmap' | 'profile' | 'stats' | 'settings') => void;
  onToggleTheme: () => void;
  onToggleTimedMode: () => void;
  onClose: () => void;
  onHapticTap: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  theme,
  timedMode,
  quizLength,
  dailyCompleted,
  onLaunchDailyChallenge,
  onLaunchDomainSprint,
  onPracticeSingle,
  onNavigate,
  onToggleTheme,
  onToggleTimedMode,
  onClose,
  onHapticTap,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const searchResults = useMemo(() => {
    const q = query.trim();
    if (!q) return [];
    return searchBankQuestions(q, 'all', 0, 5).items;
  }, [query]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[8vh] bg-[#1E1B4B]/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: -8, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8, scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-[2rem] border-3 border-amber-300 dark:border-amber-400/60 bg-[#FFFDF7] dark:bg-[#1B1F3B] atelier-surface overflow-hidden"
      >
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 px-5 py-4 border-b-2 border-amber-100 dark:border-white/10">
          <Search className="w-4 h-4 text-amber-500 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 12.5B+ QuizUp questions or pick a topic sprint..."
            className="flex-1 bg-transparent text-sm font-bold text-[#1E1B4B] dark:text-white placeholder:text-indigo-900/45 dark:placeholder:text-indigo-200/45 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-indigo-400 hover:text-[#1E1B4B] dark:hover:text-white hover:bg-amber-100/60 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[66vh] overflow-y-auto atelier-scroll p-4 space-y-4">
          {searchResults.length > 0 && (
            <div className="space-y-1.5">
              <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-300">
                Question Matches
              </div>
              {searchResults.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    onHapticTap();
                    onPracticeSingle(q);
                    onClose();
                  }}
                  className="w-full text-left px-3.5 py-2.5 rounded-2xl hover:bg-amber-50 dark:hover:bg-white/5 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono font-bold text-sky-600 dark:text-sky-300 tabular-nums">
                      #{q.index?.toLocaleString('en-US')} · {DIFFICULTY_LABELS[q.difficulty]} · {q.domainLabel}
                    </div>
                    <div className="text-xs font-bold text-[#1E1B4B] dark:text-white truncate">
                      {q.prompt}
                    </div>
                  </div>
                  <Play className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                </button>
              ))}
            </div>
          )}

          {/* Quick Actions */}
          <div className="space-y-2">
            <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-indigo-900/55 dark:text-indigo-200/60">
              Quick Actions
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  onHapticTap();
                  onLaunchDailyChallenge();
                  onClose();
                }}
                className="flex items-center justify-between px-3 py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 text-[#1E1B4B] border-2 border-amber-500 cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                  <Sparkles className="w-3.5 h-3.5" />
                  Daily Quest
                </span>
                <span className="text-[10px] font-mono font-bold opacity-80">
                  {dailyCompleted ? 'Done' : 'New'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onHapticTap();
                  onToggleTimedMode();
                }}
                className="flex items-center justify-between px-3 py-2.5 rounded-2xl border-2 border-sky-200 dark:border-white/15 bg-sky-50 dark:bg-[#23274D] text-[#1E1B4B] dark:text-white cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                  {timedMode ? <Clock className="w-3.5 h-3.5 text-amber-500" /> : <InfinityIcon className="w-3.5 h-3.5 text-emerald-500" />}
                  {timedMode ? '5s Mode' : 'Relaxed'}
                </span>
                <span className="text-[10px] font-mono font-bold opacity-65">Flip</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onHapticTap();
                  onToggleTheme();
                }}
                className="flex items-center justify-between px-3 py-2.5 rounded-2xl border-2 border-purple-200 dark:border-white/15 bg-purple-50 dark:bg-[#23274D] text-[#1E1B4B] dark:text-white cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                  {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-indigo-500" />}
                  {theme === 'dark' ? 'Sunny' : 'Night'}
                </span>
                <ArrowRight className="w-3 h-3 opacity-60" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2 pt-0.5">
              {[
                { id: 'roadmap' as const, label: 'Map', icon: Compass },
                { id: 'profile' as const, label: 'Profile', icon: User },
                { id: 'stats' as const, label: 'Stats', icon: BarChart3 },
                { id: 'settings' as const, label: 'Settings', icon: Settings },
              ].map((nav) => {
                const Icon = nav.icon;
                return (
                  <button
                    key={nav.id}
                    type="button"
                    onClick={() => {
                      onHapticTap();
                      onNavigate(nav.id);
                      onClose();
                    }}
                    className="flex flex-col items-center justify-center gap-1 py-2.5 rounded-2xl border-2 border-amber-100 dark:border-white/10 bg-white dark:bg-[#23274D] hover:border-amber-400 text-[#1E1B4B] dark:text-white transition-colors cursor-pointer"
                  >
                    <Icon className="w-4 h-4 text-sky-500" />
                    <span className="text-[11px] font-bold">{nav.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Topic Sprints with Offline Cartoon Images */}
          <div className="space-y-2">
            <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-indigo-900/55 dark:text-indigo-200/60">
              Topic Sprints ({quizLength} Randomized Questions)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {SUBJECT_DOMAINS.map((dom) => {
                const visual = TOPIC_VISUALS[dom.id];
                return (
                  <button
                    key={dom.id}
                    type="button"
                    onClick={() => {
                      onHapticTap();
                      onLaunchDomainSprint(dom.id, dom.label);
                      onClose();
                    }}
                    className={`text-left p-2.5 rounded-2xl border-2 transition-colors flex items-center gap-2.5 cursor-pointer ${
                      visual?.accentBg || 'bg-amber-50 dark:bg-amber-950/30'
                    } ${visual?.accentBorder || 'border-amber-200'} hover:border-amber-400`}
                  >
                    <img
                      src={visual?.image || CARTOON_ASSETS.owlMascot}
                      alt={dom.label}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-xl object-cover border border-white shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-display text-xs font-bold text-[#1E1B4B] dark:text-white truncate">
                        {dom.label}
                      </div>
                      <div className="text-[10px] font-semibold text-indigo-900/65 dark:text-indigo-200/75 truncate">
                        {dom.subtitle}
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
