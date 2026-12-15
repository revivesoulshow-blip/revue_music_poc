import type { CatalogRoute, GenreRef } from '../../catalog/catalogTypes';

export type DiscoveryRoute =
  | { kind: 'genres' }
  | ({ kind: 'genre' } & GenreRef)
  | { kind: 'newReleases' | 'popularTracks'; genre?: GenreRef };

export type BrowseRoute = CatalogRoute | DiscoveryRoute;

export function isDiscoveryRoute(route: BrowseRoute): route is DiscoveryRoute {
  return route.kind !== 'artist' && route.kind !== 'album';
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
