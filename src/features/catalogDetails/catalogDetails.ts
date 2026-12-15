import { featuredRelease, popularTracks } from '../../catalog/previewCatalog';
import { newReleases } from '../../catalog/discoveryCatalog';
import type { AlbumDetail, ArtistDetail } from '../../catalog/catalogTypes';

export type {
  AlbumDetail,
  ArtistDetail,
  CatalogRoute,
} from '../../catalog/catalogTypes';

const albums: AlbumDetail[] = newReleases.map(album => {
  if (album.title === featuredRelease.title) {
    return {
      ...album,
      minutes: 24,
      artistAvatar: require('./assets/avatar-yahra.png'),
      tracks: [
        { title: 'Kingdom After Dark', duration: '3:42' },
        { title: 'Gather', duration: '3:18' },
        { title: 'Praise', duration: '4:05' },
        { title: 'Dance', duration: '3:27' },
        { title: 'Remember', duration: '3:56' },
        { title: 'Live It', duration: '4:11' },
        { title: 'After Dark Interlude', duration: '1:34' },
      ],
    };
  }
  if (album.title === 'STILL STANDING') {
    return {
      ...album,
      minutes: 22,
      lightCover: true,
      artistAvatar: require('./assets/avatar-marcell.png'),
      tracks: [
        { title: 'Still Standing', duration: '3:59' },
        { title: 'Grace Found Me', duration: '4:12', premium: true },
        { title: 'Hold On', duration: '3:36' },
        { title: 'Morning Light', duration: '3:48', premium: true },
        { title: 'Faithful', duration: '4:20', premium: true },
        { title: 'Still Standing (Reprise)', duration: '2:05' },
      ],
    };
  }
  return album;
});

export const albumSongs = albums.flatMap(album =>
  (album.tracks ?? []).map(track => ({
    title: track.title,
    subtitle: album.subtitle,
    artwork: album.artwork,
  })),
);

const key = (text: string) => text.trim().toLowerCase();

export function findAlbum(title: string) {
  return albums.find(album => key(album.title) === key(title));
}

export function findArtist(name: string): ArtistDetail | undefined {
  const matches = albums.filter(album => key(album.subtitle) === key(name));
  const songs = popularTracks.filter(
    track => key(track.subtitle) === key(name),
  );
  const displayName = matches[0]?.subtitle ?? songs[0]?.subtitle;
  if (!displayName) return undefined;

  const album = matches[0];
  if (displayName === 'YAHRA' && album?.tracks) {
    return {
      name: displayName,
      albums: matches,
      portrait: album.artwork,
      genres: 'Gospel / Worship · Dance',
      about: '“A dance album for the scattered, a sound for the kingdom.”',
      popular: album.tracks.slice(0, 4).map(track => ({
        title: track.title,
        subtitle: displayName,
        artwork: album.artwork,
      })),
    };
  }
  return { name: displayName, albums: matches, popular: songs };
}

export function albumSummary(album: AlbumDetail) {
  if (!album.tracks?.length) return 'Album';
  const songs = `${album.tracks.length} ${
    album.tracks.length === 1 ? 'song' : 'songs'
  }`;
  if (album.minutes === undefined) return `Album · ${songs}`;
  return `Album · ${songs} · ${album.minutes} min`;
}

export function isActiveAlbumTrack(
  current: { title?: string; artist?: string; album?: string } | undefined,
  album: AlbumDetail,
  song: string,
) {
  return Boolean(
    current?.title &&
      current.artist &&
      current.album &&
      key(current.title) === key(song) &&
      key(current.artist) === key(album.subtitle) &&
      key(current.album) === key(album.title),
  );
}
