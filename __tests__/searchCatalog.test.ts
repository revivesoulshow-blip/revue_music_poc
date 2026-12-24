import {
  describe as resultDescription,
  findMatch,
  findRecent,
  searchCatalog,
} from '../src/features/search/searchCatalog';

describe('preview catalogue search', () => {
  it('returns the Figma example across albums, songs and artists', () => {
    const matches = searchCatalog(' BlEsS ');

    expect(
      matches.filter(item => item.kind === 'Albums').map(item => item.title),
    ).toEqual(['BLESSED FI REAL']);
    expect(
      matches.filter(item => item.kind === 'Artists').map(item => item.title),
    ).toEqual(['JUDAH FYAH', 'Malachi Black']);
    expect(
      matches.find(item => item.title === 'BLESSINGS ON ME'),
    ).toMatchObject({ kind: 'Songs', premium: true });
  });

  it('filters by category and handles empty searches', () => {
    expect(searchCatalog('bless', 'Songs').map(item => item.title)).toEqual([
      'BLESSINGS ON ME',
      'BLESSED FI REAL',
    ]);
    expect(searchCatalog('bless', 'Playlists')).toEqual([]);
    expect(searchCatalog('sunday choir')).toEqual([]);
    expect(searchCatalog('   ')).toEqual([]);
  });

  it('matches any kind of apostrophe, and titles with accents', () => {
    const titles = (query: string) =>
      searchCatalog(query, 'Songs').map(item => item.title);
    expect(titles("don't run")).toEqual(titles('don’t run'));
    expect(titles("don't run")).toContain('LOVE DON’T RUN');
    expect(findMatch('LOVE DON’T RUN', "don't")).toEqual({ start: 5, end: 10 });
    expect(findMatch('Selah', 'x')).toBeUndefined();
  });

  it('resolves a genre suggestion and keeps recent album metadata', () => {
    expect(searchCatalog('Gospel / Worship').map(item => item.title)).toContain(
      'Gospel / Worship Mix',
    );
    expect(resultDescription(findRecent('Kingdom After Dark')!)).toBe(
      'Album · YAHRA',
    );
  });
});
