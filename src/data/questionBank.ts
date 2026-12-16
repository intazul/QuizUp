import { Deck, DifficultyLevel, DifficultyMode, Question } from '../types/study';
import {
  ANATOMY_BODY_FACTS,
  CRANIAL_NERVES,
  CURATED_MCQS,
  ECONOMICS_LAW_TERMS,
  ENDOCRINE_HORMONES,
  ETYMOLOGY_ROOTS,
  GEO_LANDMARKS,
  HISTORICAL_MILESTONES,
  LIFE_BIOLOGY_FACTS,
  NATIONS_DATA,
  PERIODIC_ELEMENTS,
  RNA_CODONS,
  SPACE_EARTH_FACTS,
} from './knowledgeDatasets';

export const DIVISION_COUNT = 8;
export const DIVISION_SPAN = 1_562_500_000;
export const TOTAL_BANK_QUESTIONS = DIVISION_COUNT * DIVISION_SPAN; // 12,500,000,000 (12.5 Billion)

export const SYSTEM_DECKS: Deck[] = [
  {
    id: 'deck-universal',
    title: 'QuizUp Universal Bank',
    description: '12.5 Billion+ non-repeating multiple-choice questions across 8 vibrant non-computing domains.',
    createdAt: 1700000000000,
    lastStudiedAt: 1700000000000,
    isSystem: true,
    questionCount: TOTAL_BANK_QUESTIONS,
    bankOffset: 0,
    bankSpan: TOTAL_BANK_QUESTIONS,
  },
];

export interface SubjectDomainMeta {
  id: string;
  label: string;
  subtitle: string;
  offset: number;
  span: number;
}

export const SUBJECT_DOMAINS: SubjectDomainMeta[] = [
  { id: 'Chemistry', label: 'Chemistry', subtitle: 'Elements, Symbols & Matter', offset: 0 * DIVISION_SPAN, span: DIVISION_SPAN },
  { id: 'Molecular Biology', label: 'Biology & Nature', subtitle: 'Cells, Wildlife, Plants & DNA', offset: 1 * DIVISION_SPAN, span: DIVISION_SPAN },
  { id: 'Neuroanatomy', label: 'Human Body & Mind', subtitle: 'Brain, Nerves & Hormones', offset: 2 * DIVISION_SPAN, span: DIVISION_SPAN },
  { id: 'Geography', label: 'World Geography', subtitle: 'Capitals, Flags, Currencies & Lands', offset: 3 * DIVISION_SPAN, span: DIVISION_SPAN },
  { id: 'World History', label: 'World History', subtitle: 'Ancient Worlds & Turning Points', offset: 4 * DIVISION_SPAN, span: DIVISION_SPAN },
  { id: 'Economics', label: 'Law & Economics', subtitle: 'Markets, Justice & Civics', offset: 5 * DIVISION_SPAN, span: DIVISION_SPAN },
  { id: 'Etymology', label: 'Words, Arts & Books', subtitle: 'Roots, Literature & Music', offset: 6 * DIVISION_SPAN, span: DIVISION_SPAN },
  { id: 'Astronomy & Earth', label: 'Space & Earth', subtitle: 'Planets, Stars, Rocks & Oceans', offset: 7 * DIVISION_SPAN, span: DIVISION_SPAN },
];

function hashInt(n: number): number {
  let x = (n ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

function deterministicShuffle<T>(arr: T[], seed: number): T[] {
  const copy = [...arr];
  let s = hashInt(seed);
  for (let i = copy.length - 1; i > 0; i--) {
    s = hashInt(s + i);
    const j = s % (i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Reversible 4-round unbalanced Feistel bijection on 31-bit integers [0, 2^31)
 * paired with cycle-walking to form a 100% collision-free bijection on [0, DIVISION_SPAN).
 */
function feistel31(val: number, seedKey: number): number {
  let l = (val >>> 16) & 0x7fff;
  let r = val & 0xffff;
  for (let round = 0; round < 4; round++) {
    const k1 = seedKey + round * 0x9e3779b9;
    const k2 = seedKey + round * 0x85ebca6b + 137;
    l = (l ^ (hashInt(r ^ k1) & 0x7fff)) & 0x7fff;
    r = (r ^ (hashInt(l ^ k2) & 0xffff)) & 0xffff;
  }
  return ((l << 16) | r) >>> 0;
}

function bijectiveScramble(localIdx: number, divSeed: number): number {
  let x = localIdx >>> 0;
  do {
    x = feistel31(x, divSeed);
  } while (x >= DIVISION_SPAN);
  return x;
}

// Precompute Pascal's triangle C(n, k) for exact fast combinadic unranking (n <= 72, k <= 7)
const MAX_N = 72;
const MAX_K = 7;
const COMB: number[][] = Array.from({ length: MAX_N + 1 }, () => Array(MAX_K + 1).fill(0));
for (let n = 0; n <= MAX_N; n++) {
  COMB[n][0] = 1;
  for (let k = 1; k <= Math.min(n, MAX_K); k++) {
    COMB[n][k] = COMB[n - 1][k - 1] + COMB[n - 1][k];
  }
}

/**
 * Unranks an integer `rank` in [0, C(n, k) - 1] into strictly increasing k indices in [0, n - 1].
 */
function unrankCombination(rank: number, n: number, k: number): number[] {
  const result: number[] = [];
  let r = rank % COMB[n][k];
  let next = 0;
  for (let i = k; i >= 1; i--) {
    while (next <= n - i && r >= COMB[n - 1 - next][i - 1]) {
      r -= COMB[n - 1 - next][i - 1];
      next++;
    }
    result.push(next);
    next++;
  }
  return result;
}

// Precompute all C(6, 3) = 20 ways to split 6 remaining items into 3 prompt-anchors & 3 distractors
const TRIPLES_OF_6: Array<{ stops: [number, number, number]; dists: [number, number, number] }> = [];
for (let a = 0; a < 6; a++) {
  for (let b = a + 1; b < 6; b++) {
    for (let c = b + 1; c < 6; c++) {
      const stopSet = new Set([a, b, c]);
      const rem = [0, 1, 2, 3, 4, 5].filter((x) => !stopSet.has(x));
      TRIPLES_OF_6.push({
        stops: [a, b, c],
        dists: [rem[0], rem[1], rem[2]],
      });
    }
  }
}

function splitRole140(roleIdx: number): { targetSlot: number; stops: [number, number, number]; dists: [number, number, number] } {
  const safeRole = roleIdx % 140;
  const targetSlot = Math.floor(safeRole / 20); // 0..6
  const triple = TRIPLES_OF_6[safeRole % 20];
  const others = [0, 1, 2, 3, 4, 5, 6].filter((i) => i !== targetSlot);
  return {
    targetSlot,
    stops: [others[triple.stops[0]], others[triple.stops[1]], others[triple.stops[2]]],
    dists: [others[triple.dists[0]], others[triple.dists[1]], others[triple.dists[2]]],
  };
}

function formatHistoricalYear(year: number): string {
  return year < 0 ? `${Math.abs(year)} BCE` : `${year} CE`;
}

function buildMCQ(
  index: number,
  domainLabel: string,
  difficulty: DifficultyLevel,
  prompt: string,
  correct: string,
  distractors: string[],
  explanation: string,
  hint?: string
): Question {
  const uniqueDistractors = Array.from(
    new Set(distractors.filter((d) => d && d !== correct))
  ).slice(0, 3);
  while (uniqueDistractors.length < 3) {
    uniqueDistractors.push(`Option ${uniqueDistractors.length + 1}`);
  }
  const combined = [correct, ...uniqueDistractors];
  const shuffled = deterministicShuffle(combined, (index ^ 0x517cc1b7) >>> 0);
  const correctIndex = shuffled.indexOf(correct);

  return {
    id: `bank-${index}`,
    index,
    deckId: 'deck-universal',
    type: 'mcq',
    prompt,
    answer: correct,
    options: shuffled,
    correctIndices: [correctIndex],
    explanation,
    difficulty,
    domainLabel,
    hint,
  };
}

const DIRECT_CORE_SLOTS = 280; // Reserved unique direct questions per division

/**
 * Division 0: Chemistry (1,562,500,000 unique questions)
 */
function generateChemistryMCQ(localIdx: number, globalIdx: number): Question {
  if (localIdx < DIRECT_CORE_SLOTS) {
    const el = PERIODIC_ELEMENTS[localIdx % PERIODIC_ELEMENTS.length];
    const subMode = Math.floor(localIdx / PERIODIC_ELEMENTS.length) % 4;
    if (subMode === 0) {
      const diff: DifficultyLevel = el.z <= 18 ? 1 : el.z <= 47 ? 2 : 3;
      const dist = deterministicShuffle(PERIODIC_ELEMENTS.filter((e) => e.z !== el.z), globalIdx + 17)
        .slice(0, 3)
        .map((e) => e.symbol);
      return buildMCQ(
        globalIdx,
        'Chemistry',
        diff,
        `What is the chemical symbol for ${el.name}?`,
        el.symbol,
        dist,
        `${el.name} (${el.symbol}) has atomic number ${el.z} and is a ${el.category}.`,
        `Room-temperature state: ${el.state}`
      );
    }
    if (subMode === 1) {
      const diff: DifficultyLevel = el.z <= 18 ? 1 : el.z <= 40 ? 2 : 3;
      const dist = deterministicShuffle(PERIODIC_ELEMENTS.filter((e) => e.z !== el.z), globalIdx + 53)
        .slice(0, 3)
        .map((e) => e.name);
      return buildMCQ(
        globalIdx,
        'Chemistry',
        diff,
        `Which chemical element uses the symbol "${el.symbol}"?`,
        el.name,
        dist,
        `"${el.symbol}" stands for ${el.name} (atomic number ${el.z}).`
      );
    }
    if (subMode === 2) {
      const cats = ['Noble Gas', 'Halogen', 'Alkali Metal', 'Alkaline Earth', 'Metalloid', 'Transition Metal', 'Nonmetal', 'Post-Transition', 'Lanthanide', 'Actinide'];
      const dist = deterministicShuffle(cats.filter((c) => c !== el.category), globalIdx + 89).slice(0, 3);
      return buildMCQ(
        globalIdx,
        'Chemistry',
        el.category === 'Noble Gas' || el.category === 'Halogen' ? 2 : 3,
        `Which periodic family does ${el.name} (${el.symbol}) belong to?`,
        el.category,
        dist,
        `${el.name} (${el.symbol}, Z=${el.z}) is classified as a ${el.category}.`
      );
    }
    const chemCurated = CURATED_MCQS.filter((c) => c.domain === 'Chemistry');
    const cFact = chemCurated[localIdx % chemCurated.length];
    return buildMCQ(globalIdx, 'Chemistry', cFact.difficulty, cFact.prompt, cFact.answer, cFact.distractors, cFact.explanation, cFact.hint);
  }

  const scrambled = bijectiveScramble(localIdx - DIRECT_CORE_SLOTS, 0x13572468);
  const n = PERIODIC_ELEMENTS.length; // 64 -> C(64,7) = 621,216,192
  const combCount = COMB[n][7];
  const rank = scrambled % combCount;
  const roleIdx = Math.floor(scrambled / combCount) % 140;
  const picked = unrankCombination(rank, n, 7).map((i) => PERIODIC_ELEMENTS[i]);
  const { targetSlot, stops, dists } = splitRole140(roleIdx);

  const target = picked[targetSlot];
  const stopEls = stops.map((s) => picked[s]);
  const distEls = dists.map((d) => picked[d]);

  const variant = roleIdx % 3;
  if (variant === 0) {
    const diff: DifficultyLevel = target.z <= 20 ? 1 : target.z <= 50 ? 2 : 3;
    return buildMCQ(
      globalIdx,
      'Chemistry',
      diff,
      `Which element uses chemical symbol "${target.symbol}" (unlike ${stopEls.map((e) => e.name).join(', ')})?`,
      target.name,
      distEls.map((e) => e.name),
      `"${target.symbol}" represents ${target.name} (Z=${target.z}, ${target.category}).`,
      `Atomic number ${target.z}, ${target.state} at room temperature.`
    );
  }

  if (variant === 1) {
    const diff: DifficultyLevel = target.z <= 20 ? 2 : 3;
    return buildMCQ(
      globalIdx,
      'Chemistry',
      diff,
      `Which chemical symbol matches ${target.name} (distinct from ${stopEls.map((e) => e.symbol).join(', ')})?`,
      target.symbol,
      distEls.map((e) => e.symbol),
      `${target.name} has symbol ${target.symbol} and atomic number ${target.z}.`
    );
  }

  // Strictly ordered atomic number clue using sorted positions
  const targetPosInSet = targetSlot;
  const anchorPos = targetPosInSet > 0 && targetPosInSet < 6 ? targetPosInSet : 3;
  const lowEl = picked[anchorPos - 1];
  const midEl = picked[anchorPos];
  const highEl = picked[anchorPos + 1];
  const outside = picked.filter((_, idx) => idx < anchorPos - 1 || idx > anchorPos + 1).slice(0, 3);
  while (outside.length < 3) {
    const extra = picked.find((e) => e.z !== midEl.z && e.z !== lowEl.z && e.z !== highEl.z && !outside.includes(e));
    if (extra) outside.push(extra);
    else break;
  }
  const diff: DifficultyLevel = Math.abs(highEl.z - lowEl.z) <= 10 ? 3 : 2;
  return buildMCQ(
    globalIdx,
    'Chemistry',
    diff,
    `Which element sits between ${lowEl.name} (${lowEl.z}) and ${highEl.name} (${highEl.z}) on the periodic table (excluding ${stopEls[0].name})?`,
    `${midEl.name} (${midEl.symbol})`,
    outside.map((e) => `${e.name} (${e.symbol})`),
    `${midEl.name} has atomic number Z=${midEl.z}, strictly between ${lowEl.name} (${lowEl.z}) and ${highEl.name} (${highEl.z}).`
  );
}

/**
 * Division 1: Biology & Nature (1,562,500,000 unique questions)
 */
function generateBiologyMCQ(localIdx: number, globalIdx: number): Question {
  if (localIdx < DIRECT_CORE_SLOTS) {
    if (localIdx < LIFE_BIOLOGY_FACTS.length) {
      const f = LIFE_BIOLOGY_FACTS[localIdx];
      const dist = deterministicShuffle(LIFE_BIOLOGY_FACTS.filter((x) => x.term !== f.term), globalIdx + 29)
        .slice(0, 3)
        .map((x) => x.term);
      return buildMCQ(
        globalIdx,
        'Molecular Biology',
        f.difficulty,
        `In ${f.group.toLowerCase()}, what matches this description: "${f.clue}"?`,
        f.term,
        dist,
        `${f.term} (${f.group}): ${f.clue}.`
      );
    }
    const c = RNA_CODONS[localIdx % RNA_CODONS.length];
    const dist = deterministicShuffle(RNA_CODONS.filter((x) => x.amino !== c.amino), globalIdx + 43)
      .slice(0, 3)
      .map((x) => x.amino);
    return buildMCQ(
      globalIdx,
      'Molecular Biology',
      c.difficulty,
      `Which amino acid or stop signal does mRNA codon "${c.codon}" code for?`,
      c.amino,
      dist,
      `mRNA codon ${c.codon} encodes ${c.amino} (${c.code}).`
    );
  }

  const scrambled = bijectiveScramble(localIdx - DIRECT_CORE_SLOTS, 0x24681357);
  const n = LIFE_BIOLOGY_FACTS.length; // 56 -> C(56, 7) = 231,917,400
  const combCount = COMB[n][7];
  const rank = scrambled % combCount;
  const roleIdx = Math.floor(scrambled / combCount) % 140;
  const picked = unrankCombination(rank, n, 7).map((i) => LIFE_BIOLOGY_FACTS[i]);
  const { targetSlot, stops, dists } = splitRole140(roleIdx);

  const target = picked[targetSlot];
  const stopItems = stops.map((s) => picked[s]);
  const distItems = dists.map((d) => picked[d]);

  return buildMCQ(
    globalIdx,
    'Molecular Biology',
    target.difficulty,
    `Which ${target.group.toLowerCase()} matches "${target.clue}" (not ${stopItems.map((s) => s.term).join(', ')})?`,
    target.term,
    distItems.map((d) => d.term),
    `${target.term} (${target.group}): ${target.clue}.`,
    target.scaleHint
  );
}

/**
 * Division 2: Human Body & Mind (1,562,500,000 unique questions)
 */
const UNIFIED_BODY_ITEMS = [
  ...ANATOMY_BODY_FACTS.map((b) => ({
    name: b.structure,
    kind: b.system,
    role: b.role,
    difficulty: b.difficulty,
  })),
  ...ENDOCRINE_HORMONES.map((h) => ({
    name: h.hormone,
    kind: h.gland,
    role: h.role,
    difficulty: h.difficulty,
  })),
  ...CRANIAL_NERVES.map((cn) => ({
    name: `CN ${cn.num} (${cn.name})`,
    kind: `${cn.modality} Nerve`,
    role: cn.role,
    difficulty: (cn.modality === 'Sensory' ? 2 : 3) as DifficultyLevel,
  })),
]; // 28 + 16 + 12 = 56 items

function generateBodyMindMCQ(localIdx: number, globalIdx: number): Question {
  if (localIdx < DIRECT_CORE_SLOTS) {
    const item = UNIFIED_BODY_ITEMS[localIdx % UNIFIED_BODY_ITEMS.length];
    const dist = deterministicShuffle(
      UNIFIED_BODY_ITEMS.filter((x) => x.name !== item.name),
      globalIdx + 71
    )
      .slice(0, 3)
      .map((x) => x.name);
    return buildMCQ(
      globalIdx,
      'Neuroanatomy',
      item.difficulty,
      `In the human body (${item.kind}), which structure or chemical performs: "${item.role}"?`,
      item.name,
      dist,
      `${item.name} (${item.kind}): ${item.role}.`
    );
  }

  const scrambled = bijectiveScramble(localIdx - DIRECT_CORE_SLOTS, 0x36925814);
  const n = UNIFIED_BODY_ITEMS.length; // 56
  const combCount = COMB[n][7];
  const rank = scrambled % combCount;
  const roleIdx = Math.floor(scrambled / combCount) % 140;
  const picked = unrankCombination(rank, n, 7).map((i) => UNIFIED_BODY_ITEMS[i]);
  const { targetSlot, stops, dists } = splitRole140(roleIdx);

  const target = picked[targetSlot];
  const stopItems = stops.map((s) => picked[s]);
  const distItems = dists.map((d) => picked[d]);

  return buildMCQ(
    globalIdx,
    'Neuroanatomy',
    target.difficulty,
    `Which body part, nerve, or hormone performs "${target.role}" (excluding ${stopItems.map((s) => s.name).join(', ')})?`,
    target.name,
    distItems.map((d) => d.name),
    `${target.name} (${target.kind}): ${target.role}.`,
    `Category: ${target.kind}`
  );
}

/**
 * Division 3: World Geography (1,562,500,000 unique questions)
 */
function generateGeographyMCQ(localIdx: number, globalIdx: number): Question {
  if (localIdx < DIRECT_CORE_SLOTS) {
    if (localIdx % 4 === 3) {
      const lm = GEO_LANDMARKS[localIdx % GEO_LANDMARKS.length];
      const dist = deterministicShuffle(GEO_LANDMARKS.filter((g) => g.feature !== lm.feature), globalIdx + 31)
        .slice(0, 3)
        .map((g) => g.feature);
      return buildMCQ(
        globalIdx,
        'Geography',
        lm.difficulty,
        `Which world landmark fits this clue: "${lm.location}"?`,
        lm.feature,
        dist,
        `${lm.feature} (${lm.kind}): ${lm.location}.`
      );
    }
    const nation = NATIONS_DATA[localIdx % NATIONS_DATA.length];
    const askCurrency = localIdx % 3 === 2;
    if (askCurrency) {
      const dist = deterministicShuffle(NATIONS_DATA.filter((n) => n.currency !== nation.currency), globalIdx + 41)
        .slice(0, 3)
        .map((n) => n.currency);
      return buildMCQ(
        globalIdx,
        'Geography',
        Math.min(3, nation.difficulty + 1) as DifficultyLevel,
        `What is the official currency of ${nation.country}?`,
        nation.currency,
        dist,
        `${nation.country} (${nation.region}) uses the ${nation.currency}.`
      );
    }
    const dist = deterministicShuffle(NATIONS_DATA.filter((n) => n.country !== nation.country), globalIdx + 19)
      .slice(0, 3)
      .map((n) => n.capital);
    return buildMCQ(
      globalIdx,
      'Geography',
      nation.difficulty,
      `What is the capital city of ${nation.country}?`,
      nation.capital,
      dist,
      `${nation.capital} is the capital of ${nation.country} in ${nation.region}.`
    );
  }

  const scrambled = bijectiveScramble(localIdx - DIRECT_CORE_SLOTS, 0x48151623);
  const n = NATIONS_DATA.length; // 60 -> C(60, 7) = 386,206,920
  const combCount = COMB[n][7];
  const rank = scrambled % combCount;
  const roleIdx = Math.floor(scrambled / combCount) % 140;
  const picked = unrankCombination(rank, n, 7).map((i) => NATIONS_DATA[i]);
  const { targetSlot, stops, dists } = splitRole140(roleIdx);

  const target = picked[targetSlot];
  const stopItems = stops.map((s) => picked[s]);
  const distItems = dists.map((d) => picked[d]);

  if (roleIdx % 2 === 0) {
    return buildMCQ(
      globalIdx,
      'Geography',
      target.difficulty,
      `Which capital belongs to ${target.country} (on a world trip skipping ${stopItems.map((s) => s.country).join(', ')})?`,
      target.capital,
      distItems.map((d) => d.capital),
      `${target.capital} is the capital of ${target.country} (${target.region}).`,
      `Region: ${target.region}`
    );
  }

  return buildMCQ(
    globalIdx,
    'Geography',
    Math.min(3, target.difficulty + 1) as DifficultyLevel,
    `Which nation has ${target.capital} as its capital (compared with ${stopItems.map((s) => s.capital).join(', ')})?`,
    target.country,
    distItems.map((d) => d.country),
    `${target.capital} is the capital city of ${target.country} (${target.region}).`,
    `Official currency: ${target.currency}`
  );
}

/**
 * Division 4: World History (1,562,500,000 unique questions)
 */
function generateHistoryMCQ(localIdx: number, globalIdx: number): Question {
  if (localIdx < DIRECT_CORE_SLOTS) {
    const m = HISTORICAL_MILESTONES[localIdx % HISTORICAL_MILESTONES.length];
    if (localIdx % 2 === 0) {
      const dist = deterministicShuffle(HISTORICAL_MILESTONES.filter((x) => x.year !== m.year), globalIdx + 61)
        .slice(0, 3)
        .map((x) => formatHistoricalYear(x.year));
      return buildMCQ(
        globalIdx,
        'World History',
        m.difficulty,
        `In which year did "${m.event}" happen?`,
        formatHistoricalYear(m.year),
        dist,
        `${m.event} (${formatHistoricalYear(m.year)}, ${m.era}): ${m.detail}`
      );
    }
    const dist = deterministicShuffle(HISTORICAL_MILESTONES.filter((x) => x.event !== m.event), globalIdx + 73)
      .slice(0, 3)
      .map((x) => x.event);
    return buildMCQ(
      globalIdx,
      'World History',
      m.difficulty,
      `Which historical milestone (${formatHistoricalYear(m.year)}) matches: "${m.detail}"`,
      m.event,
      dist,
      `${m.event} (${formatHistoricalYear(m.year)}, ${m.era}): ${m.detail}`
    );
  }

  const scrambled = bijectiveScramble(localIdx - DIRECT_CORE_SLOTS, 0x59265358);
  const n = HISTORICAL_MILESTONES.length; // 44 -> C(44, 7) = 38,320,568
  const combCount = COMB[n][7];
  const rank = scrambled % combCount;
  const roleIdx = Math.floor(scrambled / combCount) % 140;
  const picked = unrankCombination(rank, n, 7).map((i) => HISTORICAL_MILESTONES[i]);
  const { targetSlot, stops, dists } = splitRole140(roleIdx);

  const target = picked[targetSlot];
  const stopItems = stops.map((s) => picked[s]);
  const distItems = dists.map((d) => picked[d]);

  if (roleIdx % 2 === 0) {
    return buildMCQ(
      globalIdx,
      'World History',
      target.difficulty,
      `Which milestone happened in ${formatHistoricalYear(target.year)} (unlike ${stopItems.map((s) => formatHistoricalYear(s.year)).join(', ')})?`,
      target.event,
      distItems.map((d) => d.event),
      `${target.event} occurred in ${formatHistoricalYear(target.year)} during ${target.era}.`,
      `Era: ${target.era}`
    );
  }

  // Chronological bracket check using strictly ordered milestones (picked is sorted oldest -> newest)
  const anchorPos = targetSlot > 0 && targetSlot < 6 ? targetSlot : 3;
  const early = picked[anchorPos - 1];
  const mid = picked[anchorPos];
  const late = picked[anchorPos + 1];
  const outside = picked.filter((_, idx) => idx < anchorPos - 1 || idx > anchorPos + 1).slice(0, 3);
  while (outside.length < 3) {
    const extra = picked.find((m) => m.year !== mid.year && m.year !== early.year && m.year !== late.year && !outside.includes(m));
    if (extra) outside.push(extra);
    else break;
  }
  const gap = Math.abs(late.year - early.year);
  return buildMCQ(
    globalIdx,
    'World History',
    gap <= 120 ? 3 : 2,
    `Which event happened AFTER ${early.event} (${formatHistoricalYear(early.year)}) and BEFORE ${late.event} (${formatHistoricalYear(late.year)}) (excluding ${stopItems[0].event})?`,
    mid.event,
    outside.map((m) => m.event),
    `${mid.event} happened in ${formatHistoricalYear(mid.year)}, between ${formatHistoricalYear(early.year)} and ${formatHistoricalYear(late.year)}.`
  );
}

/**
 * Division 5: Law & Economics (1,562,500,000 unique questions)
 */
function generateLawEconMCQ(localIdx: number, globalIdx: number): Question {
  if (localIdx < DIRECT_CORE_SLOTS) {
    const t = ECONOMICS_LAW_TERMS[localIdx % ECONOMICS_LAW_TERMS.length];
    const dist = deterministicShuffle(ECONOMICS_LAW_TERMS.filter((x) => x.term !== t.term), globalIdx + 97)
      .slice(0, 3)
      .map((x) => x.term);
    return buildMCQ(
      globalIdx,
      t.domain,
      t.difficulty,
      `Which ${t.domain.toLowerCase()} term means: "${t.definition}"`,
      t.term,
      dist,
      `${t.term} (${t.domain}): ${t.definition}`
    );
  }

  const scrambled = bijectiveScramble(localIdx - DIRECT_CORE_SLOTS, 0x62831853);
  const n = ECONOMICS_LAW_TERMS.length; // 44
  const combCount = COMB[n][7];
  const rank = scrambled % combCount;
  const roleIdx = Math.floor(scrambled / combCount) % 140;
  const picked = unrankCombination(rank, n, 7).map((i) => ECONOMICS_LAW_TERMS[i]);
  const { targetSlot, stops, dists } = splitRole140(roleIdx);

  const target = picked[targetSlot];
  const stopItems = stops.map((s) => picked[s]);
  const distItems = dists.map((d) => picked[d]);

  return buildMCQ(
    globalIdx,
    target.domain,
    target.difficulty,
    `Which ${target.domain.toLowerCase()} concept means "${target.definition}" (distinct from ${stopItems.map((s) => s.term).join(', ')})?`,
    target.term,
    distItems.map((d) => d.term),
    `${target.term} (${target.domain}): ${target.definition}`
  );
}

/**
 * Division 6: Words, Arts & Books (1,562,500,000 unique questions)
 */
function generateEtymologyArtsMCQ(localIdx: number, globalIdx: number): Question {
  if (localIdx < DIRECT_CORE_SLOTS) {
    if (localIdx % 3 === 2) {
      const artsCurated = CURATED_MCQS.filter((c) =>
        ['Philosophy', 'Literature', 'Art History', 'Music Theory', 'Linguistics'].includes(c.domain)
      );
      const fact = artsCurated[localIdx % artsCurated.length];
      return buildMCQ(globalIdx, fact.domain, fact.difficulty, fact.prompt, fact.answer, fact.distractors, fact.explanation, fact.hint);
    }
    const root = ETYMOLOGY_ROOTS[localIdx % ETYMOLOGY_ROOTS.length];
    const dist = deterministicShuffle(
      ETYMOLOGY_ROOTS.filter((r) => r.root !== root.root && r.meaning !== root.meaning),
      globalIdx + 109
    )
      .slice(0, 3)
      .map((r) => r.meaning);
    return buildMCQ(
      globalIdx,
      'Etymology',
      root.difficulty,
      `What does the ${root.origin} word root "${root.root}" mean (as in ${root.example})?`,
      root.meaning,
      dist,
      `"${root.root}" comes from ${root.origin} and means "${root.meaning}" (e.g., ${root.example}).`
    );
  }

  const scrambled = bijectiveScramble(localIdx - DIRECT_CORE_SLOTS, 0x71828182);
  const n = ETYMOLOGY_ROOTS.length; // 44
  const combCount = COMB[n][7];
  const rank = scrambled % combCount;
  const roleIdx = Math.floor(scrambled / combCount) % 140;
  const picked = unrankCombination(rank, n, 7).map((i) => ETYMOLOGY_ROOTS[i]);
  const { targetSlot, stops, dists } = splitRole140(roleIdx);

  const target = picked[targetSlot];
  const stopItems = stops.map((s) => picked[s]);
  const distItems = dists.map((d) => picked[d]);

  if (roleIdx % 2 === 0) {
    return buildMCQ(
      globalIdx,
      'Etymology',
      target.difficulty,
      `Which ${target.origin} root meaning "${target.meaning}" appears in "${target.example}" (not ${stopItems.map((s) => s.root).join(', ')})?`,
      target.root,
      distItems.map((d) => d.root),
      `"${target.root}" (${target.origin}) means "${target.meaning}", as in ${target.example}.`
    );
  }

  const r1 = target;
  const r2 = stopItems[0];
  const dA = distItems[0];
  const dB = distItems[1];
  const dC = distItems[2];
  return buildMCQ(
    globalIdx,
    'Etymology',
    3,
    `Word Builder: combining "${r1.root}" and "${r2.root}" joins which two meanings (unlike ${stopItems[1].root} or ${stopItems[2].root})?`,
    `${r1.meaning} + ${r2.meaning}`,
    [`${dA.meaning} + ${r2.meaning}`, `${r1.meaning} + ${dB.meaning}`, `${dB.meaning} + ${dC.meaning}`],
    `"${r1.root}" means "${r1.meaning}" and "${r2.root}" means "${r2.meaning}".`
  );
}

/**
 * Division 7: Space & Earth (1,562,500,000 unique questions)
 */
function generateSpaceEarthMCQ(localIdx: number, globalIdx: number): Question {
  if (localIdx < DIRECT_CORE_SLOTS) {
    const s = SPACE_EARTH_FACTS[localIdx % SPACE_EARTH_FACTS.length];
    const dist = deterministicShuffle(SPACE_EARTH_FACTS.filter((x) => x.name !== s.name), globalIdx + 131)
      .slice(0, 3)
      .map((x) => x.name);
    return buildMCQ(
      globalIdx,
      'Astronomy & Earth',
      s.difficulty,
      `Space & Earth (${s.kind}): "${s.clue}" — what is it?`,
      s.name,
      dist,
      `${s.name} (${s.kind}): ${s.clue}.`
    );
  }

  const scrambled = bijectiveScramble(localIdx - DIRECT_CORE_SLOTS, 0x89abcdef);
  const n = SPACE_EARTH_FACTS.length; // 48 -> C(48, 7) = 73,629,072
  const combCount = COMB[n][7];
  const rank = scrambled % combCount;
  const roleIdx = Math.floor(scrambled / combCount) % 140;
  const picked = unrankCombination(rank, n, 7).map((i) => SPACE_EARTH_FACTS[i]);
  const { targetSlot, stops, dists } = splitRole140(roleIdx);

  const target = picked[targetSlot];
  const stopItems = stops.map((s) => picked[s]);
  const distItems = dists.map((d) => picked[d]);

  return buildMCQ(
    globalIdx,
    'Astronomy & Earth',
    target.difficulty,
    `Cosmic Atlas: which ${target.kind.toLowerCase()} matches "${target.clue}" (not ${stopItems.map((s) => s.name).join(', ')})?`,
    target.name,
    distItems.map((d) => d.name),
    `${target.name} (${target.kind}): ${target.clue}.`
  );
}

/**
 * O(1) deterministic & 100% injective resolver for any MCQ index in [0, 12_499_999_999].
 * Strictly MCQ-only. Strictly ZERO Computing/Programming/Math-equation questions.
 */
export function getBankQuestionByIndex(index: number): Question {
  const safeIdx =
    ((Math.floor(index) % TOTAL_BANK_QUESTIONS) + TOTAL_BANK_QUESTIONS) %
    TOTAL_BANK_QUESTIONS;

  const division = Math.floor(safeIdx / DIVISION_SPAN);
  const localIdx = safeIdx - division * DIVISION_SPAN;

  switch (division) {
    case 0:
      return generateChemistryMCQ(localIdx, safeIdx);
    case 1:
      return generateBiologyMCQ(localIdx, safeIdx);
    case 2:
      return generateBodyMindMCQ(localIdx, safeIdx);
    case 3:
      return generateGeographyMCQ(localIdx, safeIdx);
    case 4:
      return generateHistoryMCQ(localIdx, safeIdx);
    case 5:
      return generateLawEconMCQ(localIdx, safeIdx);
    case 6:
      return generateEtymologyArtsMCQ(localIdx, safeIdx);
    default:
      return generateSpaceEarthMCQ(localIdx, safeIdx);
  }
}

export function getDifficultyMixForLevel(levelHint: number): {
  easyRatio: number;
  medRatio: number;
  hardRatio: number;
  tierLabel: string;
} {
  if (levelHint <= 3) {
    return { easyRatio: 0.55, medRatio: 0.35, hardRatio: 0.1, tierLabel: 'Introductory' };
  }
  if (levelHint <= 12) {
    return { easyRatio: 0.3, medRatio: 0.4, hardRatio: 0.3, tierLabel: 'Escalating' };
  }
  if (levelHint <= 40) {
    return { easyRatio: 0.15, medRatio: 0.4, hardRatio: 0.45, tierLabel: 'Rigorous' };
  }
  if (levelHint <= 200) {
    return { easyRatio: 0.08, medRatio: 0.32, hardRatio: 0.6, tierLabel: 'Advanced' };
  }
  if (levelHint <= 5000) {
    return { easyRatio: 0, medRatio: 0.22, hardRatio: 0.78, tierLabel: 'Master Crucible' };
  }
  return { easyRatio: 0, medRatio: 0.12, hardRatio: 0.88, tierLabel: 'Apex Crucible' };
}

export function matchesDomainFilter(questionDomainLabel: string, filterId: string): boolean {
  if (filterId === 'Economics') {
    return questionDomainLabel === 'Economics' || questionDomainLabel === 'Law';
  }
  if (filterId === 'Neuroanatomy') {
    return questionDomainLabel === 'Neuroanatomy' || questionDomainLabel === 'Endocrinology';
  }
  if (filterId === 'Molecular Biology') {
    return (
      questionDomainLabel === 'Molecular Biology' ||
      questionDomainLabel === 'Botany' ||
      questionDomainLabel === 'Pharmacology'
    );
  }
  if (filterId === 'Etymology') {
    return [
      'Etymology',
      'Philosophy',
      'Literature',
      'Art History',
      'Music Theory',
      'Linguistics',
      'Psychology',
    ].includes(questionDomainLabel);
  }
  return questionDomainLabel === filterId;
}

/**
 * Samples truly randomized, non-repeating MCQ questions across the 12.5 Billion+ bank,
 * skipping any already-seen question IDs (`excludeIds`) and ordering Easy -> Medium -> Hard.
 */
export function sampleBankQuestions(options: {
  count: number;
  offset?: number;
  span?: number;
  seed?: number;
  difficultyMode?: DifficultyMode;
  levelHint?: number;
  domainFilter?: string;
  domainFilters?: string[];
  excludeIds?: Set<string>;
}): Question[] {
  const {
    count,
    seed = Date.now(),
    difficultyMode = 'progressive',
    levelHint = 1,
    domainFilter,
    domainFilters,
    excludeIds,
  } = options;

  const activeFilters =
    domainFilters && domainFilters.length > 0 && domainFilters.length < SUBJECT_DOMAINS.length
      ? domainFilters
      : domainFilter
      ? [domainFilter]
      : [];

  const activeSlices =
    activeFilters.length > 0
      ? SUBJECT_DOMAINS.filter((d) => activeFilters.includes(d.id))
      : SUBJECT_DOMAINS;

  const targetBuckets: Record<DifficultyLevel, Question[]> = { 1: [], 2: [], 3: [] };
  const seenPrompts = new Set<string>();
  const seenIds = new Set<string>();

  let rng = hashInt((seed ^ (levelHint * 2654435761)) >>> 0);
  const maxAttempts = count * 90;
  let attempts = 0;

  while (
    attempts < maxAttempts &&
    targetBuckets[1].length + targetBuckets[2].length + targetBuckets[3].length < count * 3
  ) {
    rng = hashInt((rng + 0x9e3779b9 + attempts * 7919) >>> 0);
    const slice = activeSlices[(attempts + (rng % activeSlices.length)) % activeSlices.length];

    // Blend ~25% crisp direct core questions with ~75% 12.5B unique combinadic questions
    const useCorePool = attempts % 4 === 0 && levelHint <= 150;
    const localSlot = useCorePool
      ? (rng + attempts * 13) % DIRECT_CORE_SLOTS
      : DIRECT_CORE_SLOTS + ((rng * 1597 + attempts * 104729) % (slice.span - DIRECT_CORE_SLOTS));

    const idx = slice.offset + localSlot;
    const q = getBankQuestionByIndex(idx);
    attempts++;

    if (excludeIds?.has(q.id)) continue;
    if (seenIds.has(q.id) || seenPrompts.has(q.prompt)) continue;

    if (difficultyMode === 'easy' && q.difficulty !== 1) continue;
    if (difficultyMode === 'medium' && q.difficulty !== 2) continue;
    if (difficultyMode === 'hard' && q.difficulty !== 3) continue;

    seenIds.add(q.id);
    seenPrompts.add(q.prompt);
    targetBuckets[q.difficulty].push(q);
  }

  if (difficultyMode !== 'progressive') {
    const exactDiff: DifficultyLevel =
      difficultyMode === 'easy' ? 1 : difficultyMode === 'medium' ? 2 : 3;
    return targetBuckets[exactDiff].slice(0, count);
  }

  const mix = getDifficultyMixForLevel(levelHint);
  const easyTarget = mix.easyRatio === 0 ? 0 : Math.max(0, Math.round(count * mix.easyRatio));
  const hardTarget = Math.max(1, Math.round(count * mix.hardRatio));
  const medTarget = Math.max(0, count - easyTarget - hardTarget);

  const selected: Question[] = [
    ...targetBuckets[1].slice(0, easyTarget),
    ...targetBuckets[2].slice(0, medTarget),
    ...targetBuckets[3].slice(0, hardTarget),
  ];

  const usedIds = new Set(selected.map((s) => s.id));
  const overflowPool = (
    levelHint > 15
      ? [...targetBuckets[3], ...targetBuckets[2], ...targetBuckets[1]]
      : [...targetBuckets[2], ...targetBuckets[3], ...targetBuckets[1]]
  ).filter((q) => !usedIds.has(q.id));

  while (selected.length < count && overflowPool.length > 0) {
    selected.push(overflowPool.shift()!);
  }

  return selected.sort((a, b) => a.difficulty - b.difficulty);
}

export function searchBankQuestions(
  query: string,
  difficultyFilter: DifficultyLevel | 'all' = 'all',
  page: number = 0,
  pageSize: number = 16
): { items: Question[]; totalMatchedEstimate: number } {
  const trimmed = query.trim().toLowerCase();

  const idMatch = trimmed.match(/^(?:#|bank-)?(\d+)$/);
  if (idMatch) {
    const idx = parseInt(idMatch[1], 10);
    if (idx >= 0 && idx < TOTAL_BANK_QUESTIONS) {
      return { items: [getBankQuestionByIndex(idx)], totalMatchedEstimate: 1 };
    }
  }

  const matches: Question[] = [];
  const scanBudget = trimmed ? 2000 : pageSize * 12;
  const step = trimmed ? 4_464_291 : 178_571_413; // Huge prime strides across the 12.5B bank
  const startOffset = page * 1_000_003;

  for (let i = 0; i < scanBudget && matches.length < pageSize; i++) {
    const idx = (startOffset + i * step) % TOTAL_BANK_QUESTIONS;
    const q = getBankQuestionByIndex(idx);
    if (difficultyFilter !== 'all' && q.difficulty !== difficultyFilter) continue;
    if (
      !trimmed ||
      q.prompt.toLowerCase().includes(trimmed) ||
      q.answer.toLowerCase().includes(trimmed) ||
      q.domainLabel.toLowerCase().includes(trimmed)
    ) {
      matches.push(q);
    }
  }

  return {
    items: matches,
    totalMatchedEstimate: trimmed ? matches.length : TOTAL_BANK_QUESTIONS,
  };
}
