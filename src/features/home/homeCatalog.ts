import type { ImageSourcePropType } from 'react-native';
import { catalogArtwork as art } from '../../catalog/artwork/catalogArtwork';

export type Cover = {
  title: string;
  subtitle: string;
  artwork: ImageSourcePropType;
};

export const featuredRelease: Cover = {
  title: 'Kingdom After Dark',
  subtitle: 'YAHRA',
  artwork: art.kingdomAfterDark,
};

export const releases: Cover[] = [
  { title: 'Seven Trumpets', subtitle: '1KPHEW', artwork: art.sevenTrumpets },
  {
    title: 'STILL STANDING',
    subtitle: 'Marcell Vaughn',
    artwork: art.stillStanding,
  },
  {
    title: 'BLESSED FI REAL',
    subtitle: 'JUDAH FYAH',
    artwork: art.blessedFiReal,
  },
  { title: 'SET APART & OUTSIDE', subtitle: 'ZARI', artwork: art.zari },
  { title: 'LOVE DON’T RUN', subtitle: 'AHAVA', artwork: art.loveDontRun },
];

export const playlists: Cover[] = [
  {
    title: 'Gospel / Worship Mix',
    subtitle: 'Playlist · 43 tracks',
    artwork: require('./assets/playlist-gospel.jpg'),
  },
  {
    title: 'R&B Mix',
    subtitle: 'Playlist · 93 tracks',
    artwork: require('./assets/playlist-rnb.jpg'),
  },
  {
    title: 'Hip Hop / Rap Mix',
    subtitle: 'Playlist · 241 tracks',
    artwork: require('./assets/playlist-hip-hop.jpg'),
  },
];

export const genres: Pick<Cover, 'title' | 'artwork'>[] = [
  { title: 'Gospel / Worship', artwork: art.gospelWorship },
  { title: 'Afrobeat', artwork: require('./assets/genre-afrobeat.jpg') },
  { title: 'Hip Hop / Rap', artwork: require('./assets/genre-hip-hop.jpg') },
  { title: 'Soul / Funk', artwork: art.stillStanding },
];

export const popularTracks: (Cover & { premium?: boolean })[] = [
  {
    title: 'CHOSEN & ROYAL',
    subtitle: 'ASA',
    artwork: art.chosenAndRoyal,
    premium: true,
  },
  {
    title: 'BLESSINGS ON ME',
    subtitle: 'Malachi Black',
    artwork: art.blessingsOnMe,
    premium: true,
  },
  {
    title: 'LOVE DON’T RUN',
    subtitle: 'AHAVA',
    artwork: art.loveDontRun,
    premium: true,
  },
  releases[1],
  { ...featuredRelease, title: featuredRelease.title.toUpperCase() },
];
