import {
  discoverySections,
  filterReleases,
  rankedTracks,
} from '../src/catalog/discoveryCatalog';
import { findAlbum } from '../src/features/catalogDetails/catalogDetails';
import {
  findLibrarySong,
  previewSongId,
} from '../src/features/library/libraryData';

describe('Discovery catalogue', () => {
  it('keeps release filters scoped to both the genre and the release type', () => {
    const gospel = 'Gospel / Worship';
    const gospelReleases = filterReleases('All', gospel);
    expect(gospelReleases.map(item => item.title)).toEqual([
      'Seven Trumpets',
      'BLESSINGS ON ME',
    ]);
    expect(filterReleases(gospel)).toEqual(gospelReleases);
    expect(filterReleases('Albums', gospel)).toEqual([]);
    expect(filterReleases('Singles', gospel)).toEqual(gospelReleases);
    expect(filterReleases('All', 'Zydeco')).toEqual([]);
    expect(discoverySections('Zydeco')).toBeUndefined();
  });

  it('resolves each release detail and each ranked track from the Library', () => {
    for (const release of filterReleases('All')) {
      expect(findAlbum(release.title)?.subtitle).toBe(release.subtitle);
    }
    expect(rankedTracks[0].title).toBe('Give Us Yahshua');
    for (const track of rankedTracks) {
      expect(findLibrarySong(previewSongId(track.title))?.artist).toBe(
        track.subtitle,
      );
    }
  });
});
