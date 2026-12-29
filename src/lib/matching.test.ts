import { describe, expect, it } from 'vitest';
import { aussiePhoneticKey, longWordAussieMatch } from './aussiePhonetics';
import { normalizeSpeech, speechMatches } from './matching';

describe('speech matching', () => {
  it('normalises case and punctuation', () => {
    expect(normalizeSpeech('  Hello, Mum! ')).toBe('hello mum');
    expect(speechMatches("don't", ["Don't."])).toBe(true);
    expect(speechMatches('I', ['i'])).toBe(true);
  });

  it('accepts any recognition alternative', () => {
    expect(speechMatches('said', ['sad', 'said', 'side'], 'strict')).toBe(true);
    expect(speechMatches('said', ['side', 'sigh'], 'strict')).toBe(false);
  });

  it('matches homophones and number words in strict mode', () => {
    expect(speechMatches('two', ['to'], 'strict')).toBe(true);
    expect(speechMatches('two', ['too'], 'strict')).toBe(true);
    expect(speechMatches('two', ['2'], 'strict')).toBe(true);
    expect(speechMatches('there', ['their'], 'strict')).toBe(true);
    expect(speechMatches('there', ["they're"], 'strict')).toBe(true);
    expect(speechMatches('for', ['four'], 'strict')).toBe(true);
    expect(speechMatches('for', ['4'], 'strict')).toBe(true);
    expect(speechMatches('one', ['won'], 'strict')).toBe(true);
    expect(speechMatches('one', ['1'], 'strict')).toBe(true);
    expect(speechMatches('see', ['sea'], 'strict')).toBe(true);
    expect(speechMatches('know', ['no'], 'strict')).toBe(true);
    expect(speechMatches('here', ['hear'], 'strict')).toBe(true);
    expect(speechMatches('by', ['buy'], 'strict')).toBe(true);
    expect(speechMatches('by', ['bye'], 'strict')).toBe(true);
    expect(speechMatches('be', ['bee'], 'strict')).toBe(true);
    expect(speechMatches('I', ['eye'], 'strict')).toBe(true);
    expect(speechMatches('read', ['red'], 'strict')).toBe(true);
    expect(speechMatches('right', ['write'], 'strict')).toBe(true);
    expect(speechMatches('where', ['wear'], 'strict')).toBe(true);
    expect(speechMatches('new', ['knew'], 'strict')).toBe(true);
    expect(speechMatches('our', ['hour'], 'strict')).toBe(true);
  });

  it('does not accept unrelated words', () => {
    expect(speechMatches('cat', ['dog'])).toBe(false);
    expect(speechMatches('mum', ['dad'])).toBe(false);
    expect(speechMatches('find', ['funny'])).toBe(false);
    expect(speechMatches('the', ['she'])).toBe(false);
  });
});

describe('Australian accent and child-speech matching', () => {
  it('accepts non-rhotic Australian pronunciations', () => {
    expect(speechMatches('for', ['faw'])).toBe(true);
    expect(speechMatches('four', ['faw'])).toBe(true);
    expect(speechMatches('car', ['cah'])).toBe(true);
    expect(speechMatches('far', ['fah'])).toBe(true);
    expect(speechMatches('more', ['maw'])).toBe(true);
    expect(speechMatches('or', ['awe'])).toBe(true);
    expect(speechMatches('or', ['ore'])).toBe(true);
    expect(speechMatches('our', ['are'])).toBe(true);
    expect(speechMatches('our', ['hour'])).toBe(true);
    expect(speechMatches('here', ['hear'])).toBe(true);
    expect(speechMatches('there', ['their'])).toBe(true);
    expect(speechMatches('where', ['wear'])).toBe(true);
    expect(speechMatches('door', ['daw'])).toBe(true);
    expect(speechMatches('floor', ['flaw'])).toBe(true);
    expect(speechMatches('saw', ['sore'])).toBe(true);
    expect(speechMatches('saw', ['soar'])).toBe(true);
    expect(speechMatches('caught', ['court'])).toBe(true);
    expect(speechMatches('poor', ['pour'])).toBe(true);
    expect(speechMatches('poor', ['paw'])).toBe(true);
    expect(speechMatches('her', ['huh'])).toBe(true);
    expect(speechMatches('father', ['farther'])).toBe(true);
    expect(speechMatches('water', ['wata'])).toBe(true);
    expect(speechMatches('better', ['betta'])).toBe(true);
    expect(speechMatches('mother', ['motha'])).toBe(true);
    expect(speechMatches('brother', ['brotha'])).toBe(true);
    expect(speechMatches('over', ['ova'])).toBe(true);
    expect(speechMatches('under', ['unda'])).toBe(true);
    expect(speechMatches('after', ['afta'])).toBe(true);
    expect(speechMatches('never', ['neva'])).toBe(true);
  });

  it('accepts common Aussie vowel and short-word ASR confusions', () => {
    expect(speechMatches('day', ['die'])).toBe(true);
    expect(speechMatches('may', ['my'])).toBe(true);
    expect(speechMatches('way', ['why'])).toBe(true);
    expect(speechMatches('say', ['sigh'])).toBe(true);
    expect(speechMatches('play', ['ply'])).toBe(true);
    expect(speechMatches('mate', ['might'])).toBe(true);
    expect(speechMatches('late', ['light'])).toBe(true);
    expect(speechMatches('no', ['now'])).toBe(true);
    expect(speechMatches('know', ['now'])).toBe(true);
    expect(speechMatches('eight', ['ate'])).toBe(true);
    expect(speechMatches('eight', ['8'])).toBe(true);
    expect(speechMatches('said', ['sad'])).toBe(true);
    expect(speechMatches('then', ['than'])).toBe(true);
    expect(speechMatches('bed', ['bad'])).toBe(true);
    expect(speechMatches('red', ['rad'])).toBe(true);
    expect(speechMatches('pen', ['pan'])).toBe(true);
    expect(speechMatches('get', ['git'])).toBe(true);
    expect(speechMatches('sit', ['set'])).toBe(true);
    expect(speechMatches('big', ['beg'])).toBe(true);
    expect(speechMatches('will', ['well'])).toBe(true);
    expect(speechMatches('live', ['leave'])).toBe(true);
    expect(speechMatches('fill', ['feel'])).toBe(true);
  });

  it('accepts early-reader th-fronting and child speech', () => {
    expect(speechMatches('three', ['free'])).toBe(true);
    expect(speechMatches('three', ['tree'])).toBe(true);
    expect(speechMatches('three', ['3'])).toBe(true);
    expect(speechMatches('think', ['fink'])).toBe(true);
    expect(speechMatches('thing', ['fing'])).toBe(true);
    expect(speechMatches('thank', ['fank'])).toBe(true);
    expect(speechMatches('with', ['wif'])).toBe(true);
    expect(speechMatches('with', ['wid'])).toBe(true);
    expect(speechMatches('the', ['da'])).toBe(true);
    expect(speechMatches('the', ['de'])).toBe(true);
    expect(speechMatches('this', ['dis'])).toBe(true);
    expect(speechMatches('that', ['dat'])).toBe(true);
    expect(speechMatches('they', ['day'])).toBe(true);
    expect(speechMatches('them', ['dem'])).toBe(true);
    expect(speechMatches('both', ['boaf'])).toBe(true);
    expect(speechMatches('mouth', ['mouf'])).toBe(true);
  });

  it('accepts tiny function-word ASR variants', () => {
    expect(speechMatches('a', ['ay'])).toBe(true);
    expect(speechMatches('a', ['uh'])).toBe(true);
    expect(speechMatches('a', ['eh'])).toBe(true);
    expect(speechMatches('a', ['hey'])).toBe(true);
    expect(speechMatches('I', ['eye'])).toBe(true);
    expect(speechMatches('I', ['aye'])).toBe(true);
    expect(speechMatches('am', ['um'])).toBe(true);
    expect(speechMatches('am', ['em'])).toBe(true);
    expect(speechMatches('an', ['and'])).toBe(true);
    expect(speechMatches('an', ['in'])).toBe(true);
    expect(speechMatches('as', ['has'])).toBe(true);
    expect(speechMatches('as', ['is'])).toBe(true);
    expect(speechMatches('be', ['b'])).toBe(true);
    expect(speechMatches('of', ['off'])).toBe(true);
    expect(speechMatches('of', ['uv'])).toBe(true);
    expect(speechMatches('of', ['have'])).toBe(true);
    expect(speechMatches('to', ['too'])).toBe(true);
    expect(speechMatches('we', ['wee'])).toBe(true);
    expect(speechMatches('you', ['ewe'])).toBe(true);
    expect(speechMatches('you', ['u'])).toBe(true);
    expect(speechMatches('in', ['inn'])).toBe(true);
  });

  it('finds the target word inside a phrase or repeated attempt', () => {
    expect(speechMatches('find', ['um find'])).toBe(true);
    expect(speechMatches('find', ["that's find"])).toBe(true);
    expect(speechMatches('find', ['find find'])).toBe(true);
    expect(speechMatches('please', ['um please'])).toBe(true);
    expect(speechMatches('the', ['um da'])).toBe(true);
  });

  it('uses phonetic keys and gentle fuzzy matching for longer words', () => {
    expect(aussiePhoneticKey('playing')).toBe(aussiePhoneticKey('playin'));
    expect(aussiePhoneticKey('farmer')).toBe(aussiePhoneticKey('farma'));
    expect(longWordAussieMatch('because', 'becaus')).toBe(true);
    expect(speechMatches('because', ['becaus'])).toBe(true);
    expect(speechMatches('favourite', ['favorite'])).toBe(true);
    expect(speechMatches('farmer', ['farma'])).toBe(true);
    expect(speechMatches('going', ['goin'])).toBe(true);
  });

  it('keeps strict mode limited to exact words and standard homophones', () => {
    expect(speechMatches('said', ['sad'], 'strict')).toBe(false);
    expect(speechMatches('three', ['free'], 'strict')).toBe(false);
    expect(speechMatches('three', ['tree'], 'strict')).toBe(false);
    expect(speechMatches('car', ['cah'], 'strict')).toBe(false);
    expect(speechMatches('the', ['da'], 'strict')).toBe(false);
    expect(speechMatches('water', ['wata'], 'strict')).toBe(false);
    expect(speechMatches('for', ['four'], 'strict')).toBe(true);
  });

  it('still rejects clearly wrong words, including short-word near misses', () => {
    expect(speechMatches('cat', ['dog'])).toBe(false);
    expect(speechMatches('cat', ['cap'])).toBe(false);
    expect(speechMatches('mum', ['dad'])).toBe(false);
    expect(speechMatches('find', ['found'])).toBe(false);
    expect(speechMatches('water', ['later'])).toBe(false);
    expect(speechMatches('jump', ['help'])).toBe(false);
    expect(speechMatches('yellow', ['little'])).toBe(false);
    expect(speechMatches('please', ['play'])).toBe(false);
    expect(speechMatches('said', ['side'], 'aussie')).toBe(false);
  });
});
