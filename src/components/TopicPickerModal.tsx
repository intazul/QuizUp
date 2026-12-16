import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Check, Sparkles, X } from 'lucide-react';
import { SUBJECT_DOMAINS } from '../data/questionBank';
import { CARTOON_ASSETS, TOPIC_VISUALS } from '../assets/cartoonAssets';

interface TopicPickerModalProps {
  selectedTopics: string[];
  onSaveTopics: (topics: string[]) => void;
  onClose: () => void;
  onHapticTap: () => void;
}

export const TopicPickerModal: React.FC<TopicPickerModalProps> = ({
  selectedTopics,
  onSaveTopics,
  onClose,
  onHapticTap,
}) => {
  const [draft, setDraft] = useState<string[]>(selectedTopics);

  const allSelected = draft.length === 0 || draft.length === SUBJECT_DOMAINS.length;

  const toggleTopic = (id: string) => {
    onHapticTap();
    if (draft.length === 0) {
      // Transitioning from "All" to picking specific topics: start with just the clicked one
      setDraft([id]);
      return;
    }
    if (draft.includes(id)) {
      const next = draft.filter((t) => t !== id);
      // If none left, snap back to All Topics ([])
      setDraft(next);
    } else {
      const next = [...draft, id];
      if (next.length >= SUBJECT_DOMAINS.length) {
        setDraft([]);
      } else {
        setDraft(next);
      }
    }
  };

  const handleSelectAll = () => {
    onHapticTap();
    setDraft([]);
  };

  const handleApply = () => {
    onHapticTap();
    onSaveTopics(draft);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1B4B]/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 8 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-[2rem] border-4 border-amber-300 dark:border-amber-400/70 bg-[#FFFDF7] dark:bg-[#1A1D38] atelier-surface overflow-hidden"
      >
        {/* Cheerful Header */}
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 bg-gradient-to-r from-amber-100 via-sky-100 to-emerald-100 dark:from-[#23274D] dark:via-[#262B54] dark:to-[#1F2D4A] border-b-2 border-amber-200/80 dark:border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl border-2 border-white dark:border-amber-300/60 overflow-hidden bg-amber-100 shrink-0 shadow-sm">
              <img
                src={CARTOON_ASSETS.owlMascot}
                alt="Explorer Owl Mascot"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1E1B4B] dark:text-white leading-tight">
                Choose Your Topics!
              </h2>
              <p className="text-xs font-semibold text-indigo-900/70 dark:text-indigo-200/80 truncate">
                Pick one, mix a few, or explore every subject!
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close topic picker"
            className="p-2 rounded-2xl border-2 border-indigo-950/15 dark:border-white/15 bg-white/80 dark:bg-white/10 text-[#1E1B4B] dark:text-white hover:bg-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Select All / Active Summary Bar */}
        <div className="px-5 sm:px-6 pt-4 pb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-indigo-950/75 dark:text-indigo-200/85">
            {allSelected
              ? `All ${SUBJECT_DOMAINS.length} Adventure Topics Active`
              : `${draft.length} Topic${draft.length === 1 ? '' : 's'} Selected`}
          </span>
          <button
            type="button"
            onClick={handleSelectAll}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold border-2 transition-all cursor-pointer cartoon-btn-3d ${
              allSelected
                ? 'bg-amber-400 text-[#1E1B4B] border-amber-500'
                : 'bg-white dark:bg-[#23274D] text-[#1E1B4B] dark:text-white border-indigo-200 dark:border-white/15 hover:border-amber-400'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Play All Topics
          </button>
        </div>

        {/* Topic Grid */}
        <div className="p-5 sm:p-6 pt-2 max-h-[55vh] overflow-y-auto atelier-scroll grid grid-cols-1 sm:grid-cols-2 gap-3">
          {SUBJECT_DOMAINS.map((dom) => {
            const isActive = allSelected || draft.includes(dom.id);
            const isExplicitlyPicked = draft.includes(dom.id);
            const visual = TOPIC_VISUALS[dom.id];

            return (
              <motion.button
                key={dom.id}
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => toggleTopic(dom.id)}
                className={`relative text-left p-3 rounded-2xl border-2 transition-all flex items-center gap-3 cursor-pointer ${
                  isExplicitlyPicked || allSelected
                    ? `${visual?.accentBg || 'bg-amber-50 dark:bg-amber-950/30'} ${visual?.accentBorder || 'border-amber-300'} shadow-[0_4px_0_rgba(30,27,75,0.08)]`
                    : 'bg-white/70 dark:bg-[#22264B]/60 border-indigo-950/10 dark:border-white/10 opacity-75 hover:opacity-100'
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
                  <div className="text-[11px] font-semibold text-indigo-900/65 dark:text-indigo-200/75 line-clamp-1">
                    {dom.subtitle}
                  </div>
                </div>
                <div
                  className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                    isActive
                      ? 'bg-emerald-500 border-emerald-600 text-white'
                      : 'border-indigo-950/20 dark:border-white/25 bg-white/70 dark:bg-white/5'
                  }`}
                >
                  {isActive && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Footer CTA */}
        <div className="px-5 sm:px-6 py-4 bg-amber-50/80 dark:bg-[#14172E] border-t-2 border-amber-200/70 dark:border-white/10 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-bold rounded-xl text-indigo-900/70 dark:text-indigo-200 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="px-6 py-2.5 text-xs sm:text-sm font-bold rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 text-[#1E1B4B] border-2 border-amber-500 cartoon-btn-3d cursor-pointer"
          >
            Save Topics
          </button>
        </div>
      </motion.div>
    </div>
  );
};
