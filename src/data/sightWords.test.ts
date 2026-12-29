import { describe, expect, it } from 'vitest';
import {
  LEVEL_COUNT,
  LEVEL_SIZE,
  SIGHT_WORD_LEVELS,
  SIGHT_WORDS,
  TOTAL_WORDS,
} from './sightWords';

const CLEAN_WORD = /^[A-Za-z]+(?:'[A-Za-z]+)?$/;

describe('sight word dataset', () => {
  it('contains exactly 1,000 unique, non-empty, clean words', () => {
    expect(SIGHT_WORDS).toHaveLength(TOTAL_WORDS);
    expect(TOTAL_WORDS).toBe(1000);
    expect(SIGHT_WORD_LEVELS).toHaveLength(LEVEL_COUNT);
    expect(LEVEL_COUNT * LEVEL_SIZE).toBe(1000);

    const seen = new Set<string>();
    for (const word of SIGHT_WORDS) {
      expect(word.trim()).toBe(word);
      expect(word.length).toBeGreaterThan(0);
      expect(CLEAN_WORD.test(word)).toBe(true);
      const key = word.toLowerCase();
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
    expect(seen.size).toBe(1000);
  });

  it('keeps 20 levels of 50 words and Australian spellings', () => {
    for (const level of SIGHT_WORD_LEVELS) {
      expect(level).toHaveLength(LEVEL_SIZE);
    }
    const keys = new Set(SIGHT_WORDS.map((word) => word.toLowerCase()));
    for (const word of ['mum', 'dad', 'colour', 'favourite', 'centre', 'neighbour', 'practise']) {
      expect(keys.has(word)).toBe(true);
    }
    for (const usSpelling of ['color', 'favorite', 'center', 'neighbor', 'mom']) {
      expect(keys.has(usSpelling)).toBe(false);
    }
  });
});
