import { describe, expect, it } from 'vitest';
import { normalizeSpeech, speechMatches } from './matching';

describe('speech matching', () => {
  it('normalises case and punctuation', () => {
    expect(normalizeSpeech('  Hello, Mum! ')).toBe('hello mum');
    expect(speechMatches("don't", ["Don't."])).toBe(true);
    expect(speechMatches('I', ['i'])).toBe(true);
  });

  it('accepts any recognition alternative', () => {
    expect(speechMatches('said', ['sad', 'said', 'side'])).toBe(true);
    expect(speechMatches('said', ['sad', 'side'])).toBe(false);
  });

  it('matches homophones and number words', () => {
    expect(speechMatches('two', ['to'])).toBe(true);
    expect(speechMatches('two', ['too'])).toBe(true);
    expect(speechMatches('two', ['2'])).toBe(true);
    expect(speechMatches('there', ['their'])).toBe(true);
    expect(speechMatches('there', ["they're"])).toBe(true);
    expect(speechMatches('for', ['four'])).toBe(true);
    expect(speechMatches('for', ['4'])).toBe(true);
    expect(speechMatches('one', ['won'])).toBe(true);
    expect(speechMatches('one', ['1'])).toBe(true);
    expect(speechMatches('see', ['sea'])).toBe(true);
    expect(speechMatches('know', ['no'])).toBe(true);
    expect(speechMatches('here', ['hear'])).toBe(true);
    expect(speechMatches('by', ['buy'])).toBe(true);
    expect(speechMatches('by', ['bye'])).toBe(true);
    expect(speechMatches('be', ['bee'])).toBe(true);
    expect(speechMatches('I', ['eye'])).toBe(true);
    expect(speechMatches('read', ['red'])).toBe(true);
    expect(speechMatches('right', ['write'])).toBe(true);
    expect(speechMatches('where', ['wear'])).toBe(true);
    expect(speechMatches('new', ['knew'])).toBe(true);
    expect(speechMatches('our', ['hour'])).toBe(true);
  });

  it('does not accept unrelated words', () => {
    expect(speechMatches('cat', ['dog'])).toBe(false);
    expect(speechMatches('mum', ['dad'])).toBe(false);
  });
});
