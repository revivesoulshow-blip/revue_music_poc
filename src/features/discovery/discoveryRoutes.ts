import type { CatalogRoute } from '../catalogDetails/catalogDetails';

export type DiscoveryRoute =
  | { kind: 'genres' }
  | { kind: 'genre'; title: string }
  | { kind: 'newReleases' | 'popularTracks'; genre?: string };

export type BrowseRoute = CatalogRoute | DiscoveryRoute;

export function isDiscoveryRoute(route: BrowseRoute): route is DiscoveryRoute {
  return route.kind !== 'artist' && route.kind !== 'album';
}

export function browseRouteKey(route: BrowseRoute) {
  const title =
    'title' in route ? route.title : 'genre' in route ? route.genre : '';
  return [route.kind, title].join('/');
}
