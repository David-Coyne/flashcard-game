/**
 * Australian English and early-reader speech-to-text variants.
 * These sit on top of exact and standard homophone matching.
 */

function normalizeSpeech(input: string): string {
  return input
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const AUSSIE_VARIANT_GROUPS: readonly (readonly string[])[] = [
  // Non-rhotic Australian English
  ['for', 'four', 'fore', 'faw', 'fo', '4'],
  ['car', 'cah', 'kaa', 'ca'],
  ['far', 'fah', 'fa'],
  ['more', 'maw', 'moor', 'mo'],
  ['or', 'oar', 'ore', 'awe', 'aw'],
  ['our', 'are', 'hour', 'aah', 'ah'],
  ['here', 'hear', 'hia', 'hea'],
  ['there', 'their', "they're", 'theyre', 'theh'],
  ['where', 'wear', 'ware', 'weh'],
  ['door', 'daw', 'doa', 'dor'],
  ['floor', 'flaw', 'floa', 'flor'],
  ['saw', 'sore', 'soar', 'sawr'],
  ['caught', 'court', 'cought'],
  ['poor', 'pour', 'paw', 'pore', 'poa'],
  ['her', 'huh', 'hur', 'ha'],
  ['father', 'farther', 'fatha', 'fahtha'],
  ['water', 'wata', 'watah', 'worter'],
  ['better', 'betta', 'bettah'],
  ['mother', 'motha', 'mutha', 'mothah'],
  ['brother', 'brotha', 'bruvva', 'brothah'],
  ['over', 'ova', 'ovah'],
  ['under', 'unda', 'undah'],
  ['after', 'afta', 'aftah'],
  ['never', 'neva', 'nevah'],

  // Common Aussie vowel / diphthong and short-word ASR confusions
  ['day', 'die'],
  ['may', 'my'],
  ['way', 'why', 'weigh'],
  ['say', 'sigh'],
  ['play', 'ply'],
  ['mate', 'might'],
  ['late', 'light'],
  ['no', 'know', 'now'],
  ['eight', 'ate', '8'],
  ['said', 'sad'],
  ['then', 'than'],
  ['bed', 'bad'],
  ['red', 'rad', 'read'],
  ['pen', 'pan'],
  ['get', 'git'],
  ['sit', 'set'],
  ['big', 'beg'],
  ['will', 'well'],
  ['live', 'leave'],
  ['fill', 'feel'],

  // Early-reader child speech, including th-fronting
  ['three', 'free', 'tree', '3'],
  ['think', 'fink', 'tink'],
  ['thing', 'fing', 'ting'],
  ['thank', 'fank', 'tank'],
  ['with', 'wif', 'wid', 'wit'],
  ['the', 'da', 'de', 'duh', 'thuh'],
  ['this', 'dis', 'diz'],
  ['that', 'dat', 'dit'],
  ['they', 'day', 'dey'],
  ['them', 'dem', 'vem'],
  ['both', 'boaf', 'bof', 'boat'],
  ['mouth', 'mouf', 'mout'],
  ['thin', 'fin', 'tin'],
  ['thick', 'fick', 'tick'],

  // Tiny high-frequency function words ASR often mangles
  ['a', 'ay', 'uh', 'eh', 'hey', 'er'],
  ['i', 'eye', 'aye'],
  ['am', 'um', 'em', 'im'],
  ['an', 'and', 'in', 'un'],
  ['as', 'has', 'is', 'az'],
  ['be', 'bee', 'b'],
  ['by', 'buy', 'bye'],
  ['of', 'off', 'uv', 'have', 'ov'],
  ['to', 'too', 'two', '2', 'ta'],
  ['we', 'wee', 'wi'],
  ['you', 'ewe', 'u', 'ya', 'ye'],
  ['in', 'inn', 'n'],
];

const AUSSIE_LOOKUP = buildLookup(AUSSIE_VARIANT_GROUPS);

function buildLookup(groups: readonly (readonly string[])[]): Map<string, Set<string>> {
  const lookup = new Map<string, Set<string>>();
  for (const group of groups) {
    const normalised = group.map((item) => normalizeSpeech(item)).filter(Boolean);
    const set = new Set(normalised);
    for (const item of normalised) {
      const existing = lookup.get(item);
      if (existing) {
        for (const value of set) existing.add(value);
      } else {
        lookup.set(item, new Set(set));
      }
    }
  }
  return lookup;
}

export function expandAussieVariants(word: string): Set<string> {
  const key = normalizeSpeech(word);
  const variants = new Set<string>([key]);
  const group = AUSSIE_LOOKUP.get(key);
  if (group) {
    for (const item of group) variants.add(item);
  }
  for (const form of erShiftForms(key)) variants.add(form);
  return variants;
}

export function aussieGroupFor(word: string): Set<string> | undefined {
  return AUSSIE_LOOKUP.get(normalizeSpeech(word));
}

/** water -> wata / wate, for common Australian -er reductions. */
export function erShiftForms(word: string): string[] {
  const key = normalizeSpeech(word);
  if (key.length < 4 || !key.endsWith('er')) return [];
  const stem = key.slice(0, -2);
  return [`${stem}a`, `${stem}ah`, `${stem}e`, key.slice(0, -1)];
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = new Array<number>(b.length + 1);

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j += 1) prev[j] = curr[j];
  }
  return prev[b.length];
}

/**
 * Australian-normalised phonetic key for longer words.
 * Drops non-rhotic r, common silent letters, and treats -ing/-in as the same.
 */
export function aussiePhoneticKey(input: string): string {
  let value = normalizeSpeech(input).replace(/\s+/g, '');
  if (!value) return '';

  value = value
    .replace(/^kn/, 'n')
    .replace(/^wr/, 'r')
    .replace(/^gn/, 'n')
    .replace(/^ps/, 's')
    .replace(/gh/g, '')
    .replace(/ck/g, 'k')
    .replace(/ph/g, 'f')
    .replace(/qu/g, 'kw')
    .replace(/tch/g, 'ch')
    .replace(/dge/g, 'j')
    .replace(/ing$/, 'in')
    .replace(/er$/, 'a')
    .replace(/([aeiouy])r(?![aeiouy])/g, '$1')
    .replace(/(?:re|ar|or)$/, 'a')
    .replace(/(.)\1+/g, '$1');

  return value;
}

export function longWordAussieMatch(target: string, spoken: string): boolean {
  const left = normalizeSpeech(target);
  const right = normalizeSpeech(spoken);
  if (left.length < 5 || right.length < 4) return false;
  if (left[0] !== right[0]) return false;

  const leftKey = aussiePhoneticKey(left);
  const rightKey = aussiePhoneticKey(right);
  if (leftKey && leftKey === rightKey) return true;

  const distance = levenshtein(left, right);
  if (distance <= 1 && Math.abs(left.length - right.length) <= 1) return true;

  const keyDistance = levenshtein(leftKey, rightKey);
  return keyDistance <= 1 && Math.abs(leftKey.length - rightKey.length) <= 1;
}
