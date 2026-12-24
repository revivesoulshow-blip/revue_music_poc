import {
  featuredRelease,
  genres,
  playlists,
  popularTracks,
  releases,
  type Cover,
} from '../../catalog/previewCatalog';
import { foldText } from '../../catalog/searchText';
import type {
  GenreTile,
  SearchIndex,
  SearchItem,
} from '../../catalog/catalogTypes';

export const filters = [
  'All',
  'Songs',
  'Artists',
  'Albums',
  'Playlists',
] as const;
export type SearchFilter = (typeof filters)[number];
export type { SearchItem } from '../../catalog/catalogTypes';

const albums: SearchItem[] = [featuredRelease, ...releases].map(item => ({
  ...item,
  kind: 'Albums',
}));
const songs: SearchItem[] = [...popularTracks, releases[2]].map(item => ({
  ...item,
  kind: 'Songs',
}));
const artistThumbs = {
  'JUDAH FYAH': require('./assets/artist-judah.png'),
  'Malachi Black': require('./assets/artist-malachi.png'),
};
const artistTracks = new Map<string, Cover[]>();
for (const item of [...albums, ...songs]) {
  const works = artistTracks.get(item.subtitle) ?? [];
  artistTracks.set(item.subtitle, [...works, item]);
}
const artists: SearchItem[] = Array.from(artistTracks, ([title, works]) => ({
  title,
  kind: 'Artists',
  subtitle: 'Artist',
  artwork: artistThumbs[title as keyof typeof artistThumbs] ?? works[0].artwork,
  terms: works.map(work => work.title),
}));
const mixes: SearchItem[] = playlists.map(item => ({
  ...item,
  kind: 'Playlists',
}));

export const browseGenres: GenreTile[] = [
  ...genres,
  {
    title: 'Holy Day Music',
    artwork: require('../../catalog/artwork/genre-holy.jpg'),
  },
  { title: 'Jazz', artwork: require('../../catalog/artwork/cover-04.jpg') },
];
export const suggestedGenres = [
  'Gospel / Worship',
  'Holy Day Music',
  'Soul / Funk',
  'Jazz',
  'Afrobeat',
];
const genreFixture: Record<string, string[]> = {
  'Gospel / Worship': ['Gospel / Worship Mix'],
  'Hip Hop / Rap': ['Hip Hop / Rap Mix', 'Seven Trumpets'],
  'Soul / Funk': ['STILL STANDING', 'Marcell Vaughn', 'R&B Mix'],
};

// The preview catalogue as a search index. The live catalogue builds the same
// shape from Base44 (liveCatalog.ts).
export const previewSearchIndex: SearchIndex = {
  records: [...albums, ...songs, ...artists, ...mixes],
  genres: browseGenres,
  suggestedGenres,
  genreMatches: (genre, item) =>
    genreFixture[genre.title]?.includes(item.title) ?? false,
};

export const sampleRecents = [
  featuredRelease.title,
  'AHAVA',
  playlists[0].title,
];
const normalize = (text: string) => foldText(text).trim();

export function findRecent(
  title: string,
  index: SearchIndex = previewSearchIndex,
): SearchItem | undefined {
  return index.records.find(item => normalize(item.title) === normalize(title));
}

export function searchCatalog(
  query: string,
  filter: SearchFilter = 'All',
  index: SearchIndex = previewSearchIndex,
): SearchItem[] {
  const term = normalize(query);
  if (!term) return [];
  const genre = index.genres.find(item => normalize(item.title) === term);
  return index.records.filter(item => {
    if (filter !== 'All' && item.kind !== filter) return false;
    // A genre name also finds what has the word in its own name.
    if (genre && index.genreMatches(genre, item)) return true;
    return [item.title, item.subtitle, ...(item.terms ?? [])].some(value =>
      normalize(value).includes(term),
    );
  });
}

// Where the search text is in a title, for highlighting it.
export function findMatch(title: string, query: string) {
  const folded = foldText(title);
  const term = normalize(query);
  // Folding can shorten a title, and then the position would be off.
  const start =
    term && folded.length === title.length ? folded.indexOf(term) : -1;
  return start < 0 ? undefined : { start, end: start + term.length };
}

export function describe(item: SearchItem) {
  return item.kind === 'Albums' ? `Album · ${item.subtitle}` : item.subtitle;
}

export function resultKey(item: SearchItem) {
  return `${item.kind}/${item.id ?? item.title}`;
}
