import {
  albumSummary,
  findAlbum,
  findArtist,
  isActiveAlbumTrack,
} from '../src/features/catalogDetails/catalogDetails';

describe('preview catalogue details', () => {
  it('connects the featured album and discography through the artist', () => {
    const album = findAlbum(' kingdom after dark ')!;
    const artist = findArtist(album.subtitle)!;
    expect(artist.albums[0]).toBe(album);
    expect(artist.popular.map(track => track.title)).toEqual([
      'Kingdom After Dark',
      'Gather',
      'Praise',
      'Dance',
    ]);
  });

  it('identifies the light-cover album and its Premium tracks', () => {
    const album = findAlbum('Still Standing')!;
    expect(album.lightCover).toBe(true);
    expect(albumSummary(album)).toBe('Album · 6 songs · 22 min');
    expect(
      album.tracks?.filter(track => track.premium).map(track => track.title),
    ).toEqual(['Grace Found Me', 'Morning Light', 'Faithful']);
  });

  it('only marks a matching artist and album track as active', () => {
    const album = findAlbum('Still Standing')!;
    expect(
      isActiveAlbumTrack(
        {
          title: 'Still Standing',
          album: album.title,
          artist: 'Marcell Vaughn',
        },
        album,
        'Still Standing',
      ),
    ).toBe(true);
    expect(
      isActiveAlbumTrack(
        {
          title: 'Still Standing',
          album: 'Sample queue',
          artist: 'SoundHelix',
        },
        album,
        'Still Standing',
      ),
    ).toBe(false);
  });
});
