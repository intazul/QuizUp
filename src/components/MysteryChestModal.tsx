import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Gift, Shield, Sparkles, Ticket, X } from 'lucide-react';
import { ChestReward } from '../types/study';

interface MysteryChestModalProps {
  reward: ChestReward;
  onClaimAndClose: () => void;
  onHapticChest: () => void;
  onHapticTap: () => void;
}

export const MysteryChestModal: React.FC<MysteryChestModalProps> = ({
  reward,
  onClaimAndClose,
  onHapticChest,
  onHapticTap,
}) => {
  const [opened, setOpened] = useState(false);

  const handleOpen = () => {
    if (opened) return;
    onHapticChest();
    setOpened(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1B4B]/65 p-4 backdrop-blur-sm"
      onClick={() => {
        if (opened) onClaimAndClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.92, y: 12 }}
        transition={{ type: 'spring', stiffness: 320, damping: 24 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[2rem] border-4 border-amber-400 bg-gradient-to-b from-[#FFFDF7] to-amber-50 dark:from-[#1B1F3B] dark:to-[#23274D] p-7 sm:p-8 text-center space-y-6 atelier-surface relative"
      >
        {opened && (
          <button
            type="button"
            onClick={onClaimAndClose}
            aria-label="Close reward chest"
            className="absolute top-5 right-5 p-2 rounded-xl border-2 border-indigo-950/15 dark:border-white/15 bg-white/80 dark:bg-white/10 text-[#1E1B4B] dark:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        <div className="space-y-1.5">
          <div className="text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-300">
            {reward.source}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1E1B4B] dark:text-white">
            {opened ? 'Treasure Unlocked!' : 'Mystery Chest Drop!'}
          </h2>
        </div>

        {!opened ? (
          <div className="py-4 flex flex-col items-center gap-5">
            <motion.button
              type="button"
              onClick={handleOpen}
              animate={{ rotate: [0, -4, 4, -3, 3, 0], scale: [1, 1.04, 1] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.94 }}
              className="w-36 h-36 rounded-[2rem] bg-gradient-to-br from-amber-300 via-amber-400 to-orange-500 border-4 border-white dark:border-amber-200 shadow-[0_14px_30px_rgba(245,158,11,0.45)] flex flex-col items-center justify-center gap-1 cursor-pointer"
            >
              <Gift className="w-16 h-16 text-[#1E1B4B]" />
              <span className="font-display text-xs font-bold text-[#1E1B4B]">TAP ME!</span>
            </motion.button>
            <p className="text-sm font-semibold text-indigo-900/75 dark:text-indigo-200/80">
              Tap the glowing chest to reveal your bonus XP, shields, or rare sticker!
            </p>
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 gap-3 text-left">
              <div className="flex items-center justify-between p-4 rounded-2xl border-2 border-amber-300 dark:border-amber-500/40 bg-white dark:bg-[#13152A]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-400 text-[#1E1B4B] flex items-center justify-center">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <span className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
                    Bonus Experience
                  </span>
                </div>
                <span className="font-mono text-xl font-bold gold-foil-text tabular-nums">
                  +{reward.xp} XP
                </span>
              </div>

              {reward.shields > 0 && (
                <div className="flex items-center justify-between p-4 rounded-2xl border-2 border-sky-300 dark:border-sky-500/40 bg-white dark:bg-[#13152A]">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-sky-400 text-[#1E1B4B] flex items-center justify-center">
                      <Shield className="w-5 h-5" />
                    </div>
                    <span className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
                      Streak Shield
                    </span>
                  </div>
                  <span className="font-mono text-xl font-bold text-sky-600 dark:text-sky-300 tabular-nums">
                    +{reward.shields}
                  </span>
                </div>
              )}

              {reward.spinTokens > 0 && (
                <div className="flex items-center justify-between p-4 rounded-2xl border-2 border-emerald-300 dark:border-emerald-500/40 bg-white dark:bg-[#13152A]">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-400 text-[#1E1B4B] flex items-center justify-center">
                      <Ticket className="w-5 h-5" />
                    </div>
                    <span className="font-display text-base font-bold text-[#1E1B4B] dark:text-white">
                      Wheel Spin Token
                    </span>
                  </div>
                  <span className="font-mono text-xl font-bold text-emerald-600 dark:text-emerald-300 tabular-nums">
                    +{reward.spinTokens}
                  </span>
                </div>
              )}

              {reward.sticker && (
                <div className="flex items-center justify-between p-4 rounded-2xl border-2 border-purple-400 bg-purple-50 dark:bg-purple-950/40">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-white dark:bg-[#1B1F3B] border-2 border-purple-300 flex items-center justify-center text-2xl shrink-0">
                      {reward.sticker.emoji}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold uppercase text-purple-600 dark:text-purple-300">
                        New {reward.sticker.rarity} Sticker!
                      </div>
                      <div className="font-display text-base font-bold text-[#1E1B4B] dark:text-white truncate">
                        {reward.sticker.name}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                onHapticTap();
                onClaimAndClose();
              }}
              className="w-full py-3.5 text-base font-display font-bold rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 text-[#1E1B4B] border-2 border-amber-500 cartoon-btn-3d cursor-pointer"
            >
              Collect Rewards!
            </button>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
};
