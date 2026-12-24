import type { ImageSourcePropType } from 'react-native';
import { catalogArtwork } from '../../catalog/artwork/catalogArtwork';
import {
  featuredRelease,
  playlists,
  popularTracks,
  releases,
} from '../../catalog/previewCatalog';
import { giveUsYahshua } from '../../catalog/discoveryCatalog';
import { albumSongs } from '../catalogDetails/catalogDetails';
import { sampleTracks } from '../../data/sampleSource';
import type { RsmTrack } from '../../data/types';

export type LibrarySong = {
  id: string;
  title: string;
  // The title as RSM stores it, when the app shows it differently.
  storedTitle?: string;
  artist: string;
  artwork: ImageSourcePropType;
  sample?: RsmTrack;
};
export type LibraryPlaylist = {
  id: string;
  title: string;
  songs: string[];
  // Someone else's playlist that this member helps edit.
  shared?: boolean;
  // Nobody else can open it, so it can't be shared.
  isPrivate?: boolean;
};
export type LocalLibrary = {
  songs: string[];
  artists: string[];
  albums: string[];
  saved: string[];
  playlists: LibraryPlaylist[];
  played: { id: string; at: number }[];
};

export const previewSongId = (title: string) => `preview/${title}`;

const songKey = (title: string, artist: string) =>
  JSON.stringify([title.trim().toLowerCase(), artist.trim().toLowerCase()]);

const catalogueSongs = new Map<string, LibrarySong>();
for (const track of [
  ...popularTracks,
  releases[0],
  releases[2],
  releases[3],
  giveUsYahshua,
]) {
  catalogueSongs.set(songKey(track.title, track.subtitle), {
    id: previewSongId(track.title),
    title:
      track.title === featuredRelease.title.toUpperCase()
        ? featuredRelease.title
        : track.title,
    artist: track.subtitle,
    artwork: track.artwork,
  });
}
for (const track of albumSongs) {
  const key = songKey(track.title, track.subtitle);
  if (!catalogueSongs.has(key)) {
    catalogueSongs.set(key, {
      id: `album-track/${key}`,
      title: track.title,
      artist: track.subtitle,
      artwork: track.artwork,
    });
  }
}

export const findCatalogueSong = (title: string, artist: string) =>
  catalogueSongs.get(songKey(title, artist));

export const librarySongs: LibrarySong[] = [
  ...catalogueSongs.values(),
  ...sampleTracks.map(sample => ({
    id: sample.id,
    title: sample.title,
    artist: sample.artist,
    artwork: sample.artworkUrl
      ? { uri: sample.artworkUrl }
      : catalogArtwork.kingdomAfterDark,
    sample,
  })),
];

export const findLibrarySong = (id: string) =>
  librarySongs.find(song => song.id === id);
export const findLibrarySongs = (ids: string[]) =>
  ids.flatMap(id => {
    const song = findLibrarySong(id);
    return song ? [song] : [];
  });
export const sampleForUrl = (url: unknown) =>
  sampleTracks.find(track => track.audioUrl === url);

export const initialLibrary: LocalLibrary = {
  songs: [
    featuredRelease.title.toUpperCase(),
    'LOVE DON’T RUN',
    'STILL STANDING',
    'BLESSINGS ON ME',
    'CHOSEN & ROYAL',
  ].map(previewSongId),
  artists: [],
  albums: [],
  saved: [featuredRelease.title, 'STILL STANDING'],
  playlists: [
    {
      id: 'sunday',
      title: 'Sunday Morning',
      songs: [
        'LOVE DON’T RUN',
        'Seven Trumpets',
        'STILL STANDING',
        featuredRelease.title.toUpperCase(),
      ].map(previewSongId),
    },
    {
      id: 'late-night',
      title: 'Late Night Worship',
      songs: [
        featuredRelease.title.toUpperCase(),
        'LOVE DON’T RUN',
        'BLESSINGS ON ME',
        'Seven Trumpets',
      ].map(previewSongId),
    },
    {
      id: 'workout',
      title: 'Workout Praise',
      songs: [
        'BLESSED FI REAL',
        'CHOSEN & ROYAL',
        'SET APART & OUTSIDE',
        'BLESSINGS ON ME',
      ].map(previewSongId),
    },
  ],
  played: [],
};

export const historyGroups = [
  'Today',
  'Yesterday',
  'Earlier this week',
  'Earlier this month',
] as const;
export type RecentGroup = (typeof historyGroups)[number];
export type RecentPreview = {
  title: string;
  subtitle: string;
  artwork?: ImageSourcePropType;
  time: string;
  group: RecentGroup;
  album?: string;
  artist?: string;
  playlist?: string;
};

export const previewHistory: RecentPreview[] = [
  {
    title: featuredRelease.title,
    subtitle: 'Song · YAHRA',
    artwork: catalogArtwork.kingdomAfterDark,
    time: '9:32 pm',
    group: 'Today',
  },
  {
    title: 'Late Night Worship',
    subtitle: 'Playlist',
    time: '8:10 pm',
    group: 'Today',
    playlist: 'late-night',
  },
  {
    title: 'LOVE DON’T RUN',
    subtitle: 'Song · AHAVA',
    artwork: catalogArtwork.loveDontRun,
    time: '7:45 pm',
    group: 'Today',
  },
  {
    title: 'AHAVA',
    subtitle: 'Artist',
    artwork: catalogArtwork.loveDontRun,
    time: '10:02 pm',
    group: 'Yesterday',
    artist: 'AHAVA',
  },
  {
    title: 'STILL STANDING',
    subtitle: 'Album · Marcell Vaughn',
    artwork: catalogArtwork.stillStanding,
    time: '6:18 pm',
    group: 'Yesterday',
    album: 'STILL STANDING',
  },
  {
    title: playlists[0].title,
    subtitle: playlists[0].subtitle,
    artwork: playlists[0].artwork,
    time: '7:30 am',
    group: 'Yesterday',
  },
  {
    title: 'BLESSED FI REAL',
    subtitle: 'Album · JUDAH FYAH',
    artwork: catalogArtwork.blessedFiReal,
    time: 'Mon',
    group: 'Earlier this week',
    album: 'BLESSED FI REAL',
  },
];

export function addPlaylistSongs(
  playlist: LibraryPlaylist,
  songIds: string[],
): LibraryPlaylist {
  return {
    ...playlist,
    songs: [...new Set([...playlist.songs, ...songIds])].filter(
      id => !!findLibrarySong(id),
    ),
  };
}

export function recentGroup(
  at: number,
  current = new Date(),
): RecentGroup | undefined {
  const midnight = new Date(
    current.getFullYear(),
    current.getMonth(),
    current.getDate(),
  );
  const threshold = (days: number) =>
    new Date(
      midnight.getFullYear(),
      midnight.getMonth(),
      midnight.getDate() - days,
    ).getTime();
  if (at >= threshold(0)) return 'Today';
  if (at >= threshold(1)) return 'Yesterday';
  if (at >= threshold(6)) return 'Earlier this week';
  if (at >= threshold(29)) return 'Earlier this month';
  return undefined;
}
