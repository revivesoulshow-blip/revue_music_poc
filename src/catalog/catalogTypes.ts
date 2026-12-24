import type { ImageSourcePropType } from 'react-native';

// What the screens show. Preview data and the live Base44 catalogue both
// produce these shapes. `id` is the Base44 record id; preview items have none
// and are found by title.

export type Cover = {
  id?: string;
  title: string;
  // The title as RSM stores it, when the app shows it differently.
  storedTitle?: string;
  subtitle: string;
  artwork: ImageSourcePropType;
};

export type TrackCover = Cover & {
  premium?: boolean;
  albumId?: string;
  albumTitle?: string;
  artistId?: string;
};

export type GenreTile = {
  id?: string;
  title: string;
  artwork: ImageSourcePropType;
  // Shown when the genre's own image fails to load.
  fallback?: ImageSourcePropType;
};

// Release tiles carry the filter chips they belong to, such as an album/single
// type or a genre name.
export type ReleaseCover = Cover & { tags?: string[] };

export type CatalogRoute = {
  kind: 'album' | 'artist' | 'playlist';
  title: string;
  id?: string;
};
export type GenreRef = { title: string; id?: string };

type DurationTrack = {
  id?: string;
  title: string;
  storedTitle?: string;
  duration: string;
  premium?: boolean;
};

export type AlbumDetail = Cover & {
  artistId?: string;
  tracks?: DurationTrack[];
  minutes?: number;
  lightCover?: boolean;
  artistAvatar?: ImageSourcePropType;
};

export type ArtistDetail = {
  id?: string;
  name: string;
  albums: AlbumDetail[];
  popular: TrackCover[];
  portrait?: ImageSourcePropType;
  genres?: string;
  about?: string;
};

export type PlaylistDetail = Cover & {
  description?: string;
  // Left out where only the cover is known, as in the preview.
  tracks?: TrackCover[];
  // Tracks on the list that are no longer in the catalogue.
  missing?: number;
  // Only its owner and collaborators can open it, in the app or on the site.
  isPrivate?: boolean;
};

export type HomeCatalog = {
  featured?: Cover;
  releases: Cover[];
  playlists: Cover[];
  genres: GenreTile[];
  popular: TrackCover[];
};

export type GenrePage = {
  genre: GenreTile;
  releases: ReleaseCover[];
  popular: TrackCover[];
  playlist?: Cover;
  counts?: string;
};

export type ReleaseList = { filters: string[]; items: ReleaseCover[] };

export type SearchKind = 'Songs' | 'Artists' | 'Albums' | 'Playlists';

export type SearchItem = Cover & {
  kind: SearchKind;
  premium?: boolean;
  terms?: string[];
  genreIds?: string[];
};

export type SearchIndex = {
  records: SearchItem[];
  genres: GenreTile[];
  suggestedGenres: string[];
  // Results for a genre name typed into Search.
  genreMatches: (genre: GenreTile, item: SearchItem) => boolean;
};

export interface CatalogSource {
  kind: 'preview' | 'live';
  home(): Promise<HomeCatalog>;
  genres(): Promise<GenreTile[]>;
  genre(ref: GenreRef): Promise<GenrePage | undefined>;
  releases(genre?: GenreRef): Promise<ReleaseList>;
  rankedTracks(genre?: GenreRef): Promise<TrackCover[]>;
  album(route: CatalogRoute): Promise<AlbumDetail | undefined>;
  artist(route: CatalogRoute): Promise<ArtistDetail | undefined>;
  // For Autoplay: the artist's other tracks, then others in the same genre.
  similar(trackId: string): Promise<TrackCover[]>;
  // The tracks that still exist, in the order asked for.
  tracks(ids: string[]): Promise<TrackCover[]>;
  // Any playlist the member may see: a public one or their own.
  playlist(
    route: Omit<CatalogRoute, 'kind'>,
  ): Promise<PlaylistDetail | undefined>;
  // Featured playlists first, then the other public ones.
  playlists(): Promise<ReleaseList>;
  searchIndex(): Promise<SearchIndex>;
}

export function filterReleaseList(list: ReleaseList, filter: string) {
  if (filter === 'All') return list.items;
  return list.items.filter(item => item.tags?.includes(filter));
}
