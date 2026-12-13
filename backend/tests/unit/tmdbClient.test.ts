import { pickBestMatch } from '../../src/lib/tmdbClient';

function result(overrides: Partial<{ id: number; title: string; poster_path: string | null; overview: string; vote_average: number; video: boolean }>) {
  return {
    id: 1,
    title: 'Some Movie',
    poster_path: '/poster.jpg',
    overview: 'An overview.',
    vote_average: 7,
    video: false,
    ...overrides,
  };
}

describe('pickBestMatch', () => {
  it('prefers an exact, case-insensitive title match over the first result', () => {
    const results = [
      result({ title: 'Avengers: Doomsday World Premiere', vote_average: 9 }),
      result({ title: 'Avengers: Doomsday' }),
    ];
    const match = pickBestMatch('avengers: doomsday', results);
    expect(match?.title).toBe('Avengers: Doomsday');
  });

  it('excludes video/featurette entries from the exact-match search', () => {
    const results = [result({ title: 'Dune: Part Three', video: true }), result({ title: 'Dune: Part Three', video: false })];
    const match = pickBestMatch('Dune: Part Three', results);
    expect(match?.video).toBe(false);
  });

  it('falls back to the first non-video result when nothing matches exactly', () => {
    const results = [result({ title: 'Something Else', video: true }), result({ title: 'Something Else Entirely' })];
    const match = pickBestMatch('Totally Different Title', results);
    expect(match?.title).toBe('Something Else Entirely');
  });

  it('falls back to the first result at all when every result is a video', () => {
    const results = [result({ title: 'Only A Trailer', video: true })];
    const match = pickBestMatch('Totally Different Title', results);
    expect(match?.title).toBe('Only A Trailer');
  });

  it('returns undefined for an empty results list', () => {
    expect(pickBestMatch('Anything', [])).toBeUndefined();
  });
});
