import type { CatalogRoute, GenreRef } from '../../catalog/catalogTypes';

export type DiscoveryRoute =
  | { kind: 'genres' | 'playlists' }
  | ({ kind: 'genre' } & GenreRef)
  | { kind: 'newReleases' | 'popularTracks'; genre?: GenreRef };

export type BrowseRoute = CatalogRoute | DiscoveryRoute;

export function isDiscoveryRoute(route: BrowseRoute): route is DiscoveryRoute {
  return !['artist', 'album', 'playlist'].includes(route.kind);
}

export function browseRouteKey(route: BrowseRoute) {
  const target =
    'title' in route
      ? route.id ?? route.title
      : 'genre' in route
      ? route.genre?.id ?? route.genre?.title
      : '';
  return [route.kind, target ?? ''].join('/');
}
