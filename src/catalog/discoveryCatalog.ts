import { catalogArtwork as art } from './artwork/catalogArtwork';
import {
  featuredRelease,
  genres,
  playlists,
  popularTracks,
  releases,
  type Cover,
} from './previewCatalog';

type Genre = Pick<Cover, 'title' | 'artwork'>;

const [gospel, afrobeat, hipHop, soul] = genres;
const phillyArtwork = require('./artwork/discovery-give-us-yahshua.jpg');

export const discoveryGenres: Genre[] = [
  gospel,
  afrobeat,
  hipHop,
  { title: 'R&B', artwork: require('./artwork/discovery-rnb.jpg') },
  soul,
  { title: 'Jazz', artwork: require('./artwork/cover-04.jpg') },
  { title: 'House / EDM', artwork: art.kingdomAfterDark },
  { title: 'Holy Day Music', artwork: require('./artwork/genre-holy.jpg') },
  { title: 'Reggae', artwork: require('./artwork/discovery-reggae.jpg') },
  { title: 'Country', artwork: require('./artwork/discovery-country.jpg') },
  { title: 'Blues', artwork: require('./artwork/discovery-blues.jpg') },
  { title: 'Pop', artwork: require('./artwork/discovery-pop.jpg') },
  {
    title: 'Latin Music',
    artwork: require('./artwork/discovery-latin-music.jpg'),
  },
  { title: 'Philly Fiya', artwork: phillyArtwork },
  {
    title: 'Kids & Family',
    artwork: require('./artwork/discovery-kids-and-family.jpg'),
  },
  { title: 'Zydeco', artwork: require('./artwork/discovery-zydeco.jpg') },
];

const [chosen, blessings, love, standing, kingdom] = popularTracks;
const sevenTrumpets = releases[0];
const blessedFiReal = releases[2];

export const giveUsYahshua: Cover = {
  title: 'Give Us Yahshua',
  subtitle: 'J. Remi',
  artwork: phillyArtwork,
};

export const rankedTracks = [
  giveUsYahshua,
  chosen,
  blessings,
  standing,
  love,
  kingdom,
  blessedFiReal,
  sevenTrumpets,
];

export const newReleases = [...releases, featuredRelease, blessings, chosen];

const genreSections: Record<
  string,
  { new: string[]; popular: Cover[]; playlist?: Cover; counts?: string }
> = {
  [gospel.title]: {
    new: [sevenTrumpets.title, blessings.title],
    popular: [sevenTrumpets, standing, blessings],
    playlist: playlists[0],
    counts: '43 tracks · 12 artists',
  },
  [hipHop.title]: { new: [sevenTrumpets.title], popular: [sevenTrumpets] },
  [soul.title]: { new: [standing.title], popular: [standing] },
  'House / EDM': { new: [featuredRelease.title], popular: [kingdom] },
  'Philly Fiya': { new: [], popular: [giveUsYahshua] },
};

export const discoveryGenre = (title: string) =>
  discoveryGenres.find(genre => genre.title === title);

export const discoverySections = (genre: string) => genreSections[genre];

export const releaseFilters = [
  'All',
  'Albums',
  'Singles',
  'Gospel / Worship',
] as const;
export type ReleaseFilter = (typeof releaseFilters)[number];

const albums = new Set([standing.title, featuredRelease.title]);

export function filterReleases(filter: ReleaseFilter, genre?: string) {
  const titles = genre ? genreSections[genre]?.new : undefined;
  const list = genre
    ? newReleases.filter(release => titles?.includes(release.title))
    : newReleases;

  if (filter === 'All') return list;
  if (filter === 'Albums') return list.filter(item => albums.has(item.title));
  if (filter === 'Singles') return list.filter(item => !albums.has(item.title));
  return list.filter(item => genreSections[filter]?.new.includes(item.title));
}
