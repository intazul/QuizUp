import { AvatarId } from '../types/study';
import owlMascotImg from './images/cartoon_owl_mascot_1797397878101.jpg';
import roadmapCastleImg from './images/cartoon_roadmap_castle_1797397879244.jpg';
import topicChemistryImg from './images/cartoon_topic_chemistry_1797397877936.jpg';
import topicHistoryImg from './images/cartoon_topic_history_1797397879241.jpg';
import topicNatureImg from './images/cartoon_topic_nature_1797397879901.jpg';
import trophyCelebrationImg from './images/cartoon_trophy_celebration_1797397880146.jpg';

export const CARTOON_ASSETS = {
  owlMascot: owlMascotImg,
  roadmapCastle: roadmapCastleImg,
  topicChemistry: topicChemistryImg,
  topicHistory: topicHistoryImg,
  topicNature: topicNatureImg,
  trophyCelebration: trophyCelebrationImg,
} as const;

export const AVATAR_CHOICES: Array<{ id: AvatarId; label: string; image: string }> = [
  { id: 'owl', label: 'Professor Owl', image: owlMascotImg },
  { id: 'chemistry', label: 'Potion Lab', image: topicChemistryImg },
  { id: 'nature', label: 'Forest Spirit', image: topicNatureImg },
  { id: 'history', label: 'Globe Explorer', image: topicHistoryImg },
  { id: 'castle', label: 'Sky Castle', image: roadmapCastleImg },
  { id: 'trophy', label: 'Gold Champion', image: trophyCelebrationImg },
];

export function getAvatarImage(avatarId?: AvatarId): string {
  return AVATAR_CHOICES.find((a) => a.id === avatarId)?.image || owlMascotImg;
}

export interface TopicVisualStyle {
  image: string;
  accentBg: string;
  accentBorder: string;
  badgeText: string;
}

export const TOPIC_VISUALS: Record<string, TopicVisualStyle> = {
  Chemistry: {
    image: topicChemistryImg,
    accentBg: 'bg-emerald-50 dark:bg-emerald-950/40',
    accentBorder: 'border-emerald-300 dark:border-emerald-700',
    badgeText: 'text-emerald-700 dark:text-emerald-300',
  },
  'Molecular Biology': {
    image: topicNatureImg,
    accentBg: 'bg-lime-50 dark:bg-lime-950/40',
    accentBorder: 'border-lime-300 dark:border-lime-700',
    badgeText: 'text-lime-700 dark:text-lime-300',
  },
  Neuroanatomy: {
    image: topicNatureImg,
    accentBg: 'bg-purple-50 dark:bg-purple-950/40',
    accentBorder: 'border-purple-300 dark:border-purple-700',
    badgeText: 'text-purple-700 dark:text-purple-300',
  },
  Geography: {
    image: topicHistoryImg,
    accentBg: 'bg-sky-50 dark:bg-sky-950/40',
    accentBorder: 'border-sky-300 dark:border-sky-700',
    badgeText: 'text-sky-700 dark:text-sky-300',
  },
  'World History': {
    image: topicHistoryImg,
    accentBg: 'bg-amber-50 dark:bg-amber-950/40',
    accentBorder: 'border-amber-300 dark:border-amber-700',
    badgeText: 'text-amber-700 dark:text-amber-300',
  },
  Economics: {
    image: trophyCelebrationImg,
    accentBg: 'bg-orange-50 dark:bg-orange-950/40',
    accentBorder: 'border-orange-300 dark:border-orange-700',
    badgeText: 'text-orange-700 dark:text-orange-300',
  },
  Etymology: {
    image: owlMascotImg,
    accentBg: 'bg-rose-50 dark:bg-rose-950/40',
    accentBorder: 'border-rose-300 dark:border-rose-700',
    badgeText: 'text-rose-700 dark:text-rose-300',
  },
  'Astronomy & Earth': {
    image: roadmapCastleImg,
    accentBg: 'bg-indigo-50 dark:bg-indigo-950/40',
    accentBorder: 'border-indigo-300 dark:border-indigo-700',
    badgeText: 'text-indigo-700 dark:text-indigo-300',
  },
};
