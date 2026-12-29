import { HOMOPHONE_GROUPS, NUMBER_WORDS } from './homophones';

const GROUP_LOOKUP = buildLookup();

function buildLookup(): Map<string, Set<string>> {
  const lookup = new Map<string, Set<string>>();
  for (const group of HOMOPHONE_GROUPS) {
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
  for (const [digit, word] of Object.entries(NUMBER_WORDS)) {
    const key = normalizeSpeech(word);
    const set = lookup.get(key) ?? new Set([key]);
    set.add(digit);
    set.add(key);
    lookup.set(key, set);
    lookup.set(digit, set);
  }
  return lookup;
}

export function normalizeSpeech(input: string): string {
  return input
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function expandVariants(word: string): Set<string> {
  const key = normalizeSpeech(word);
  const variants = new Set<string>([key]);
  const group = GROUP_LOOKUP.get(key);
  if (group) {
    for (const item of group) variants.add(item);
  }
  if (NUMBER_WORDS[key]) {
    variants.add(normalizeSpeech(NUMBER_WORDS[key]));
  }
  const asDigit = Object.entries(NUMBER_WORDS).find(([, wordValue]) => normalizeSpeech(wordValue) === key);
  if (asDigit) variants.add(asDigit[0]);
  return variants;
}

function tokensOf(transcript: string): string[] {
  const normalised = normalizeSpeech(transcript);
  if (!normalised) return [];
  const parts = normalised.split(' ');
  const tokens = new Set<string>([normalised, ...parts]);
  if (parts.length > 1) {
    tokens.add(parts.join(''));
  }
  return [...tokens];
}

export function speechMatches(target: string, transcripts: readonly string[]): boolean {
  const accepted = expandVariants(target);
  if (accepted.size === 0) return false;

  for (const transcript of transcripts) {
    for (const token of tokensOf(transcript)) {
      if (accepted.has(token)) return true;
      const tokenGroup = GROUP_LOOKUP.get(token);
      if (tokenGroup) {
        for (const variant of tokenGroup) {
          if (accepted.has(variant)) return true;
        }
      }
    }
  }
  return false;
}

export function collectTranscripts(
  results: ArrayLike<{ length: number; [index: number]: { transcript: string } }>,
): string[] {
  const transcripts: string[] = [];
  for (let i = 0; i < results.length; i += 1) {
    const result = results[i];
    for (let j = 0; j < result.length; j += 1) {
      const text = result[j]?.transcript?.trim();
      if (text) transcripts.push(text);
    }
  }
  return transcripts;
}
