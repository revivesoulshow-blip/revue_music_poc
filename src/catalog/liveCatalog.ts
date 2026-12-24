import {
  countEntity,
  getEntity,
  queryEntity,
  type EntityQuery,
} from '../data/base44Source';
import {
  albumWithTracks,
  artistIdOf,
  genreName,
  mapAlbum,
  mapGenre,
  mapPlaylist,
  mapTrack,
  playlistTrackIds,
  type Record_,
} from './base44Mapping';
import type {
  AlbumDetail,
  CatalogRoute,
  CatalogSource,
  GenreRef,
  GenreTile,
  ReleaseCover,
  SearchItem,
} from './catalogTypes';

// The live Revive Soul Music catalogue, read through the Base44 entities
// (handoff 03). Lists are bounded. There is no server search, and the catalogue
// is small enough (716 tracks in December 2026) to search in memory.

const CACHE_MS = 5 * 60_000;
const TRACK_GROUP = 50;
const TRACK_PAGE = 200;
// A safety stop, far above the catalogue's size.
const MAX_TRACKS = 5000;
const HOME_GENRES = [
  'gospel / worship',
  'afrobeat',
  'hip hop / rap',
  'soul / funk',
];

const normalize = (value: string) => value.trim().toLowerCase();

export function createLiveCatalog(): CatalogSource {
  const cache = new Map<string, { at: number; value: Promise<unknown> }>();

  // Shares one request between screens and drops failures so a retry refetches.
  function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.value as Promise<T>;
    const value = load();
    cache.set(key, { at: Date.now(), value });
    value.catch(() => cache.delete(key));
    return value;
  }

  const list = (entity: string, query: EntityQuery) =>
    cached(`${entity}:${JSON.stringify(query)}`, () =>
      queryEntity<Record_>(entity, query),
    );

  const allGenres = () =>
    cached('genres', async () =>
      (
        await queryEntity<Record_>('Genre', { sort: 'name', limit: 100 })
      ).filter(record => genreName(record) !== 'Genre'),
    );

  async function findGenre(ref: GenreRef) {
    const genres = await allGenres();
    return (
      genres.find(record => ref.id && String(record.id) === ref.id) ??
      genres.find(
        record => normalize(genreName(record)) === normalize(ref.title),
      )
    );
  }

  async function genreNames() {
    const genres = await allGenres();
    return new Map(
      genres.map(record => [String(record.id), genreName(record)]),
    );
  }

  const releaseTags = (album: Record_, names: Map<string, string>) => {
    const name = names.get(String(album.genre_id));
    return name ? [name] : [];
  };

  async function newReleases(genreId?: string) {
    const [albums, names] = await Promise.all([
      list('Album', {
        ...(genreId ? { q: { genre_id: genreId } } : {}),
        sort: '-release_date',
        limit: genreId ? 30 : 40,
      }),
      genreNames(),
    ]);
    return albums.map(
      (album): ReleaseCover => ({
        ...mapAlbum(album),
        tags: releaseTags(album, names),
      }),
    );
  }

  async function albumRecord(route: CatalogRoute) {
    if (route.id) {
      const record = await getEntity<Record_>('Album', route.id);
      if (record) return record;
    }
    const [match] = await queryEntity<Record_>('Album', {
      q: { title: route.title },
      limit: 1,
    });
    return match;
  }

  async function artistRecord(route: CatalogRoute) {
    if (route.id) {
      const record = await getEntity<Record_>('Artist', route.id);
      if (record) return record;
    }
    const [match] = await queryEntity<Record_>('Artist', {
      q: { name: route.title },
      limit: 1,
    });
    return match;
  }

  async function tracksByIds(ids: string[]) {
    // In groups, to keep each request address short.
    const groups = [];
    for (let from = 0; from < ids.length; from += TRACK_GROUP)
      groups.push(ids.slice(from, from + TRACK_GROUP));
    const records = (
      await Promise.all(
        groups.map(group =>
          queryEntity<Record_>('Track', {
            q: { id: { $in: group } },
            limit: TRACK_GROUP,
          }),
        ),
      )
    ).flat();
    const byId = new Map(records.map(item => [String(item.id), item]));
    return ids.flatMap(trackId => {
      const record = byId.get(trackId);
      return record ? [mapTrack(record)] : [];
    });
  }

  // Every track, most played first. The pages go by date, where tracks added
  // at the same moment can change places between two requests, so the most
  // played ones are also asked for by themselves.
  async function allTracks() {
    const tracks = new Map<string, Record_>();
    const add = (page: Record_[]) =>
      page.forEach(record => tracks.set(String(record.id), record));
    async function pages() {
      const seen = new Set<string>();
      let received = 0;
      while (received < MAX_TRACKS) {
        const page = await queryEntity<Record_>('Track', {
          sort: '-created_date',
          limit: TRACK_PAGE,
          skip: received || undefined,
        });
        // The server may send fewer than asked for, so the end is a page with
        // nothing new.
        const known = seen.size;
        page.forEach(record => seen.add(String(record.id)));
        if (seen.size === known) return;
        received += page.length;
        add(page);
      }
    }
    await Promise.all([
      queryEntity<Record_>('Track', {
        sort: '-play_count',
        limit: TRACK_PAGE,
      }).then(add),
      pages(),
    ]);
    const plays = (record: Record_) => Number(record.play_count) || 0;
    return [...tracks.values()].sort((a, b) => plays(b) - plays(a));
  }

  return {
    kind: 'live',

    home: () =>
      cached('home', async () => {
        const [featured, releases, playlists, genres, popular] =
          await Promise.all([
            list('Album', {
              q: { is_featured: true },
              sort: '-release_date',
              limit: 1,
            }),
            list('Album', { sort: '-release_date', limit: 12 }),
            list('Playlist', {
              q: { is_featured: true, is_public: true },
              sort: '-created_date',
              limit: 10,
            }),
            allGenres(),
            list('Track', { sort: '-play_count', limit: 5 }),
          ]);
        const latest = releases.map(mapAlbum);
        const hero = featured[0] ? mapAlbum(featured[0]) : latest[0];
        const tiles = genres.map(mapGenre);
        const preferred = HOME_GENRES.map(name =>
          tiles.find(tile => normalize(tile.title) === name),
        ).filter((tile): tile is GenreTile => !!tile);
        return {
          featured: hero,
          releases: latest.filter(album => album.id !== hero?.id).slice(0, 10),
          playlists: playlists.map(mapPlaylist),
          genres: [
            ...preferred,
            ...tiles.filter(tile => !preferred.includes(tile)),
          ].slice(0, 4),
          popular: popular.map(mapTrack),
        };
      }),

    genres: async () => (await allGenres()).map(mapGenre),

    async genre(ref) {
      const record = await findGenre(ref);
      if (!record) return undefined;
      const id = String(record.id);
      const [releases, popular, total] = await Promise.all([
        newReleases(id),
        list('Track', { q: { genre_id: id }, sort: '-play_count', limit: 10 }),
        cached(`count:${id}`, () =>
          countEntity('Track', { genre_id: id }),
        ).catch(() => undefined),
      ]);
      return {
        genre: mapGenre(record),
        releases,
        popular: popular.map(mapTrack),
        counts:
          typeof total === 'number' && total > 0
            ? `${total} ${total === 1 ? 'track' : 'tracks'}`
            : undefined,
      };
    },

    async releases(genre) {
      const record = genre ? await findGenre(genre) : undefined;
      if (genre && !record) return { filters: ['All'], items: [] };
      const items = await newReleases(record ? String(record.id) : undefined);
      // Offer the three genres with the most releases as filter chips.
      const counts = new Map<string, number>();
      for (const item of items)
        for (const tag of item.tags ?? [])
          counts.set(tag, (counts.get(tag) ?? 0) + 1);
      const top = genre
        ? []
        : [...counts.entries()]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)
            .map(([name]) => name);
      return { filters: ['All', ...top], items };
    },

    async rankedTracks(genre) {
      const record = genre ? await findGenre(genre) : undefined;
      if (genre && !record) return [];
      const tracks = await list('Track', {
        ...(record ? { q: { genre_id: String(record.id) } } : {}),
        sort: '-play_count',
        limit: 50,
      });
      return tracks.map(mapTrack);
    },

    album: route =>
      cached(`album:${route.id ?? route.title}`, async () => {
        const record = await albumRecord(route);
        if (!record) return undefined;
        const tracks = await queryEntity<Record_>('Track', {
          q: { album_id: String(record.id) },
          sort: 'track_number',
          limit: 100,
        });
        return albumWithTracks(mapAlbum(record), tracks);
      }),

    artist: route =>
      cached(`artist:${route.id ?? route.title}`, async () => {
        const record = await artistRecord(route);
        const name = record
          ? (typeof record.name === 'string' && record.name.trim()) ||
            route.title
          : route.title;
        const id = record ? String(record.id) : undefined;
        // Some albums keep the artist's name in artist_id (handoff B8), so match
        // on the id, the name in artist_id, and artist_name.
        const byArtist = id
          ? {
              $or: [
                { artist_id: id },
                { artist_id: name },
                { artist_name: name },
              ],
            }
          : { artist_name: name };
        const [albums, tracks] = await Promise.all([
          queryEntity<Record_>('Album', {
            q: byArtist,
            sort: '-release_date',
            limit: 30,
          }),
          queryEntity<Record_>('Track', {
            q: id
              ? { $or: [{ artist_id: id }, { artist_name: name }] }
              : { artist_name: name },
            sort: '-play_count',
            limit: 10,
          }),
        ]);
        if (!record && !albums.length && !tracks.length) return undefined;
        const portrait =
          record &&
          typeof record.image_url === 'string' &&
          /^https?:/i.test(record.image_url)
            ? { uri: record.image_url }
            : undefined;
        return {
          id,
          name,
          portrait,
          about:
            record && typeof record.bio === 'string' && record.bio.trim()
              ? record.bio.trim()
              : undefined,
          albums: albums.map(mapAlbum) as AlbumDetail[],
          popular: tracks.map(mapTrack),
        };
      }),

    similar: trackId =>
      cached(`similar:${trackId}`, async () => {
        const record = await getEntity<Record_>('Track', trackId);
        if (!record) return [];
        const artistId = artistIdOf(record);
        const byArtist = [
          ...(artistId ? [{ artist_id: artistId }] : []),
          ...(record.artist_name ? [{ artist_name: record.artist_name }] : []),
        ];
        const popular = (q: Record_) =>
          list('Track', { q, sort: '-play_count', limit: 50 });
        const [sameArtist, sameGenre] = await Promise.all([
          byArtist.length ? popular({ $or: byArtist }) : [],
          record.genre_id ? popular({ genre_id: String(record.genre_id) }) : [],
        ]);
        const tracks = new Map(
          [...sameArtist, ...sameGenre].map(item => [String(item.id), item]),
        );
        tracks.delete(trackId);
        return [...tracks.values()].map(mapTrack);
      }),

    tracks: tracksByIds,

    // Read fresh each time, so a playlist the member just edited, or one that
    // was made private, never shows an old copy.
    async playlist({ id, title }) {
      const record = id
        ? await getEntity<Record_>('Playlist', id)
        : (
            await queryEntity<Record_>('Playlist', {
              q: { name: title, is_public: true },
              limit: 1,
            })
          )[0];
      if (!record) return undefined;
      const ids = playlistTrackIds(record);
      const tracks = await cached(`tracks:${ids.join()}`, () =>
        tracksByIds(ids),
      );
      return {
        ...mapPlaylist(record),
        tracks,
        missing: ids.length - tracks.length,
        isPrivate: record.is_public !== true,
      };
    },

    async playlists() {
      const [featured, shared] = await Promise.all([
        list('Playlist', {
          q: { is_featured: true, is_public: true },
          sort: '-created_date',
          limit: 50,
        }),
        list('Playlist', {
          q: { is_public: true },
          sort: '-created_date',
          limit: 100,
        }),
      ]);
      const ids = new Set(featured.map(record => record.id));
      return {
        filters: featured.length ? ['Featured', 'All'] : ['All'],
        items: [
          ...featured.map(record => ({
            ...mapPlaylist(record),
            tags: ['Featured'],
          })),
          ...shared.filter(record => !ids.has(record.id)).map(mapPlaylist),
        ],
      };
    },

    searchIndex: () =>
      cached('search', async () => {
        // The website looks through the 200 most played tracks only (handoff
        // 03, section 4). Albums and artists fit in one request.
        const [tracks, albums, artists, playlists, genres] = await Promise.all([
          allTracks(),
          queryEntity<Record_>('Album', { sort: '-release_date', limit: 100 }),
          queryEntity<Record_>('Artist', { sort: 'name', limit: 100 }),
          queryEntity<Record_>('Playlist', {
            q: { is_public: true },
            sort: '-created_date',
            limit: 100,
          }),
          allGenres(),
        ]);
        const works = new Map<string, string[]>();
        const addWork = (artist: string, title: string) =>
          works.set(normalize(artist), [
            ...(works.get(normalize(artist)) ?? []),
            title,
          ]);

        const songs = tracks.map((record): SearchItem => {
          const track = mapTrack(record);
          addWork(track.subtitle, track.title);
          return {
            ...track,
            kind: 'Songs',
            terms: track.albumTitle ? [track.albumTitle] : undefined,
            genreIds: record.genre_id ? [String(record.genre_id)] : undefined,
          };
        });
        const albumItems = albums.map((record): SearchItem => {
          const album = mapAlbum(record);
          addWork(album.subtitle, album.title);
          return {
            ...album,
            kind: 'Albums',
            genreIds: record.genre_id ? [String(record.genre_id)] : undefined,
          };
        });
        const artistItems = artists.map((record): SearchItem => {
          const name =
            (typeof record.name === 'string' && record.name.trim()) || 'Artist';
          return {
            id: String(record.id),
            title: name,
            subtitle: 'Artist',
            artwork: mapAlbum({ id: '', cover_image_url: record.image_url })
              .artwork,
            kind: 'Artists',
            terms: works.get(normalize(name)),
          };
        });
        const tiles = genres.map(mapGenre);
        return {
          records: [
            ...albumItems,
            ...songs,
            ...artistItems,
            ...playlists.map(record => ({
              ...mapPlaylist(record),
              kind: 'Playlists' as const,
            })),
          ],
          genres: tiles,
          suggestedGenres: tiles.slice(0, 5).map(tile => tile.title),
          genreMatches: (genre, item) =>
            !!genre.id && !!item.genreIds?.includes(genre.id),
        };
      }),
  };
}
