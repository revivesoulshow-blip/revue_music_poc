import {
  findAlbum,
  findArtist,
} from '../features/catalogDetails/catalogDetails';
import { previewSearchIndex } from '../features/search/searchCatalog';
import type { CatalogSource, ReleaseCover } from './catalogTypes';
import {
  discoveryGenre,
  discoveryGenres,
  discoverySections,
  filterReleases,
  rankedTracks,
  releaseFilters,
} from './discoveryCatalog';
import {
  featuredRelease,
  genres,
  playlists,
  popularTracks,
  releases,
} from './previewCatalog';

// The approved design's sample catalogue, behind the same interface as the live
// one. Used by the dev-menu previews and by tests.

function previewReleases(genre?: string) {
  const filters = genre ? releaseFilters.slice(0, 3) : [...releaseFilters];
  const tagged = filters.slice(1).map(filter => ({
    filter,
    items: filterReleases(filter, genre),
  }));
  const items = filterReleases('All', genre).map(
    (item): ReleaseCover => ({
      ...item,
      tags: tagged
        .filter(group => group.items.includes(item))
        .map(group => group.filter),
    }),
  );
  return { filters, items };
}

export const previewCatalogSource: CatalogSource = {
  kind: 'preview',
  home: async () => ({
    featured: featuredRelease,
    releases,
    playlists,
    genres,
    popular: popularTracks,
  }),
  genres: async () => discoveryGenres,
  genre: async ({ title }) => {
    const genre = discoveryGenre(title);
    if (!genre) return undefined;
    const sections = discoverySections(title);
    return {
      genre,
      releases: sections ? previewReleases(title).items : [],
      popular: sections?.popular ?? [],
      playlist: sections?.playlist,
      counts: sections?.counts,
    };
  },
  releases: async genre => previewReleases(genre?.title),
  similar: async () => [],
  rankedTracks: async genre =>
    genre ? discoverySections(genre.title)?.popular ?? [] : rankedTracks,
  album: async ({ title }) => findAlbum(title),
  artist: async ({ title }) => findArtist(title),
  tracks: async () => [],
  playlist: async ({ title }) => playlists.find(item => item.title === title),
  playlists: async () => ({ filters: ['All'], items: playlists }),
  searchIndex: async () => previewSearchIndex,
};
