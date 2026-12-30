import { describe, expect, it } from 'vitest';
import { nativeEventToRecognitionEvent } from './nativeSpeech';
import { readRecognitionEvent } from './listening';

describe('native speech event mapping', () => {
  it('maps Android matches into the web recognition result shape', () => {
    const event = nativeEventToRecognitionEvent({
      resultIndex: 0,
      isFinal: true,
      matches: ['find', 'fined'],
      results: [
        {
          isFinal: true,
          length: 2,
          transcripts: ['find', 'fined'],
          0: { transcript: 'find' },
          1: { transcript: 'fined' },
        },
      ],
    });

    expect(event.resultIndex).toBe(0);
    expect(event.results[0]?.isFinal).toBe(true);
    expect(event.results[0]?.[0]?.transcript).toBe('find');
    expect(event.results[0]?.[1]?.transcript).toBe('fined');

    const snapshot = readRecognitionEvent(event);
    expect(snapshot.heard).toBe('find');
    expect(snapshot.transcripts).toEqual(['find', 'fined']);
    expect(snapshot.isFinal).toBe(true);
  });

  it('keeps earlier native utterances so leftover previous words can be ignored', () => {
    const event = nativeEventToRecognitionEvent({
      resultIndex: 1,
      isFinal: false,
      results: [
        {
          isFinal: true,
          length: 1,
          transcripts: ['find'],
        },
        {
          isFinal: false,
          length: 1,
          transcripts: ['make'],
        },
      ],
    });

    const snapshot = readRecognitionEvent(event, { minResultIndex: 1 });
    expect(snapshot.heard).toBe('make');
    expect(snapshot.transcripts).toEqual(['make']);
  });
});
