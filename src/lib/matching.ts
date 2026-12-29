import {
  aussieGroupFor,
  expandAussieVariants,
  longWordAussieMatch,
} from './aussiePhonetics';
import { HOMOPHONE_GROUPS, NUMBER_WORDS } from './homophones';
import type { ListeningSensitivity } from './types';

const GROUP_LOOKUP = buildLookup();
const VARIANT_CACHE = new Map<string, Set<string>>();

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

export function expandVariants(word: string, sensitivity: ListeningSensitivity = 'aussie'): Set<string> {
  const key = normalizeSpeech(word);
  const cacheKey = `${sensitivity}:${key}`;
  const cached = VARIANT_CACHE.get(cacheKey);
  if (cached) return cached;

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
  if (sensitivity === 'aussie') {
    for (const item of expandAussieVariants(key)) variants.add(item);
  }
  VARIANT_CACHE.set(cacheKey, variants);
  return variants;
}

export function isSoundingOutTarget(
  target: string,
  transcripts: readonly string[],
  sensitivity: ListeningSensitivity = 'aussie',
): boolean {
  const accepted = expandVariants(target, sensitivity);
  if (accepted.size === 0) return false;

  for (const transcript of transcripts) {
    const normalised = normalizeSpeech(transcript);
    if (!normalised) continue;
    const last = normalised.split(' ').pop() ?? '';
    if (!last) continue;
    for (const form of accepted) {
      if (last.length < form.length && form.startsWith(last)) return true;
    }
  }
  return false;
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

function tokenMatchesTarget(
  target: string,
  token: string,
  accepted: Set<string>,
  sensitivity: ListeningSensitivity,
): boolean {
  if (accepted.has(token)) return true;

  const tokenGroup = GROUP_LOOKUP.get(token);
  if (tokenGroup) {
    for (const variant of tokenGroup) {
      if (accepted.has(variant)) return true;
    }
  }

  if (sensitivity !== 'aussie') return false;

  const aussieGroup = aussieGroupFor(token);
  if (aussieGroup) {
    for (const variant of aussieGroup) {
      if (accepted.has(variant)) return true;
    }
  }

  if (longWordAussieMatch(target, token)) return true;
  for (const form of accepted) {
    if (form.length >= 5 && longWordAussieMatch(form, token)) return true;
  }
  return false;
}

export function speechMatches(
  target: string,
  transcripts: readonly string[],
  sensitivity: ListeningSensitivity = 'aussie',
): boolean {
  const accepted = expandVariants(target, sensitivity);
  if (accepted.size === 0) return false;
  const normalisedTarget = normalizeSpeech(target);

  for (const transcript of transcripts) {
    for (const token of tokensOf(transcript)) {
      if (tokenMatchesTarget(normalisedTarget, token, accepted, sensitivity)) return true;
    }
  }
  return false;
}

export function collectTranscripts(
  results: ArrayLike<{ length: number; [index: number]: { transcript: string } }>,
  fromIndex = 0,
): string[] {
  const transcripts: string[] = [];
  for (let i = fromIndex; i < results.length; i += 1) {
    const result = results[i];
    for (let j = 0; j < result.length; j += 1) {
      const text = result[j]?.transcript?.trim();
      if (text) transcripts.push(text);
    }
  }
  return transcripts;
}
