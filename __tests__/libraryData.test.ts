import {
  addPlaylistSongs,
  findCatalogueSong,
  findLibrarySongs,
  initialLibrary,
  recentGroup,
  sampleForUrl,
} from '../src/features/library/libraryData';
import { sampleTracks } from '../src/data/sampleSource';

describe('local preview library', () => {
  it('adds valid songs once and preserves playlist order', () => {
    const playlist = initialLibrary.playlists[0];
    const original = [...playlist.songs];
    const updated = addPlaylistSongs(playlist, [
      original[0],
      'sample-1',
      'unknown',
      'sample-1',
    ]);
    expect(updated.songs).toEqual([...original, 'sample-1']);
    expect(playlist.songs).toEqual(original);
  });

  it('keeps catalogue entries distinct from playable samples', () => {
    const [catalogue, sample] = findLibrarySongs([
      initialLibrary.songs[0],
      'sample-1',
    ]);
    expect(catalogue.sample).toBeUndefined();
    expect(sample.sample).toBe(sampleTracks[0]);
    expect(sampleForUrl(sample.sample?.audioUrl)?.id).toBe('sample-1');
  });

  it('resolves album tracks and preserves existing Favorites across case differences', () => {
    const track = findCatalogueSong('Grace Found Me', 'Marcell Vaughn');
    expect(track).toMatchObject({
      title: 'Grace Found Me',
      artist: 'Marcell Vaughn',
    });
    expect(findLibrarySongs([track!.id])).toEqual([track]);
    expect(findCatalogueSong('Still Standing', 'Marcell Vaughn')?.id).toBe(
      'preview/STILL STANDING',
    );
    expect(findCatalogueSong('Kingdom After Dark', 'YAHRA')?.id).toBe(
      'preview/KINGDOM AFTER DARK',
    );
  });

  it('groups actual playback dates within the last 30 calendar days', () => {
    const now = new Date(2026, 11, 2, 14);
    expect(recentGroup(new Date(2026, 11, 2, 10).getTime(), now)).toBe('Today');
    expect(recentGroup(new Date(2026, 11, 1, 23).getTime(), now)).toBe(
      'Yesterday',
    );
    expect(recentGroup(new Date(2026, 10, 27, 9).getTime(), now)).toBe(
      'Earlier this week',
    );
    expect(recentGroup(new Date(2026, 10, 12, 9).getTime(), now)).toBe(
      'Earlier this month',
    );
    expect(
      recentGroup(new Date(2026, 10, 1, 9).getTime(), now),
    ).toBeUndefined();
  });
});
