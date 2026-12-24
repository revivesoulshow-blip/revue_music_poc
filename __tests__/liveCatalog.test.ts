import {
  albumWithTracks,
  artistIdOf,
  artworkFrom,
  displayTitle,
  mapAlbum,
  mapGenre,
  mapTrack,
  orderAlbumTracks,
  placeholderArtwork,
} from '../src/catalog/base44Mapping';
import { createLiveCatalog } from '../src/catalog/liveCatalog';
import { previewCatalogSource } from '../src/catalog/previewSource';
import { filterReleaseList } from '../src/catalog/catalogTypes';
import { filterReleases } from '../src/catalog/discoveryCatalog';
import { searchCatalog } from '../src/features/search/searchCatalog';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest'),
);

describe('Base44 catalogue mapping', () => {
  it('cleans titles and keeps the artwork on the CDN', () => {
    expect(displayTitle('  Praise  ')).toBe('Praise');
    expect(displayTitle('03 - Praise')).toBe('Praise');
    expect(displayTitle('7. Gather')).toBe('Gather');
    expect(displayTitle('1999')).toBe('1999');
    expect(displayTitle('   ')).toBe('Untitled');
    expect(artworkFrom('https://cdn.example.com/a.jpg')).toEqual({
      uri: 'https://cdn.example.com/a.jpg',
    });
    expect(artworkFrom(undefined, '')).toBe(placeholderArtwork);
  });

  it('marks Premium tracks only when is_premium_only is true', () => {
    const track = mapTrack({
      id: 't1',
      title: 'Grace ',
      artist_name: 'ASA',
      is_premium_only: 'true',
      album_id: 'a1',
    });
    expect(track).toMatchObject({
      id: 't1',
      title: 'Grace',
      subtitle: 'ASA',
      premium: false,
      albumId: 'a1',
      artwork: placeholderArtwork,
    });
    expect(mapTrack({ id: 't2', is_premium_only: true }).premium).toBe(true);
  });

  it.each([
    ['03 - Praise', 'Praise'],
    ['3. Praise', 'Praise'],
    ['01 Grace', 'Grace'],
    ['7 Days', '7 Days'],
    ['24-7 Praise', '24-7 Praise'],
    ['40 Days and 40 Nights', '40 Days and 40 Nights'],
    ['1.5 Degrees', '1.5 Degrees'],
    ['1999', '1999'],
  ])('shows “%s” as “%s”', (stored, shown) => {
    expect(displayTitle(stored)).toBe(shown);
  });

  it('reads bare numbers as track numbers only in a numbered album', () => {
    const order = (titles: string[]) =>
      orderAlbumTracks(titles.map(title => ({ title }))).map(
        track => track.title,
      );
    expect(order(['10 Rise', '02 Gather', '01 Grace'])).toEqual([
      '01 Grace',
      '02 Gather',
      '10 Rise',
    ]);
    expect(order(['40 Days', 'Opening'])).toEqual(['40 Days', 'Opening']);
  });

  it('ignores artist names stored in artist_id', () => {
    expect(artistIdOf({ artist_id: 'YAHRA', artist_name: 'YAHRA' })).toBe(
      undefined,
    );
    expect(artistIdOf({ artist_id: 'Malachi Black' })).toBe(undefined);
    expect(mapAlbum({ id: 'a', artist_id: '65f0c1' }).artistId).toBe('65f0c1');
  });

  it('orders album tracks by number, then title prefix, then server order', () => {
    const ordered = orderAlbumTracks([
      { id: 'c', title: 'Closing' },
      { id: 'b', title: '02 Gather' },
      { id: 'a', title: 'Opening', track_number: 1 },
      { id: 'd', title: 'Encore' },
    ]);
    expect(ordered.map(track => track.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('leaves out the album length when a duration is missing', () => {
    const album = mapAlbum({ id: 'a', title: 'Album', artist_name: 'ASA' });
    const full = albumWithTracks(album, [
      { id: '1', title: 'One', duration_seconds: 125, track_number: 1 },
      { id: '2', title: 'Two', duration_seconds: 175, track_number: 2 },
    ]);
    expect(full.minutes).toBe(5);
    expect(full.tracks?.map(track => track.duration)).toEqual(['2:05', '2:55']);

    const partial = albumWithTracks(album, [
      { id: '1', title: 'One', duration_seconds: 125 },
      { id: '2', title: 'Two' },
    ]);
    expect(partial.minutes).toBeUndefined();
    expect(partial.tracks?.[1].duration).toBe('');
  });

  // The five genres RSM has no image for (decision R5), spelled as they are.
  it.each([
    'Holy Day Music',
    'Pop',
    'Philly Fiya',
    'HOUSE/EDM',
    'Kids & Family',
  ])('has artwork for %s', name => {
    expect(mapGenre({ id: 'g', name }).artwork).not.toBe(placeholderArtwork);
    const image_url = 'https://cdn.test/own.jpg';
    expect(mapGenre({ id: 'g', name, image_url }).artwork).toEqual({
      uri: image_url,
    });
  });

  it('uses the design artwork for a genre without its own image', () => {
    const genre = mapGenre({ id: 'g1', name: 'Gospel / Worship' });
    expect(genre.title).toBe('Gospel / Worship');
    expect(genre.artwork).not.toBe(placeholderArtwork);
    expect(mapGenre({ id: 'g2', name: 'Polka' }).artwork).toBe(
      placeholderArtwork,
    );
  });
});

describe('live catalogue', () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch');
  afterEach(() => fetchMock.mockReset());
  afterAll(() => fetchMock.mockRestore());

  const tables: Record<string, Record<string, unknown>[]> = {
    Genre: [
      { id: 'g-gospel', name: 'Gospel / Worship' },
      { id: 'g-jazz', name: 'Jazz' },
    ],
    Album: [
      {
        id: 'al-1',
        title: 'Kingdom After Dark ',
        artist_id: 'ar-1',
        artist_name: 'YAHRA',
        genre_id: 'g-gospel',
        is_featured: true,
      },
      {
        id: 'al-2',
        title: 'Blue Notes',
        artist_id: 'Jay Blue',
        artist_name: 'Jay Blue',
        genre_id: 'g-jazz',
      },
    ],
    Track: [
      {
        id: 'tr-1',
        title: '01 - Gather',
        artist_name: 'YAHRA',
        album_id: 'al-1',
        genre_id: 'g-gospel',
        is_premium_only: true,
      },
      {
        id: 'tr-2',
        title: 'Swing',
        artist_name: 'Jay Blue',
        album_id: 'al-2',
        genre_id: 'g-jazz',
      },
    ],
    Artist: [{ id: 'ar-1', name: 'YAHRA', bio: 'Kingdom dance.' }],
    Playlist: [
      {
        id: 'pl-1',
        name: 'Community Mix',
        owner_email: 'member@example.com',
        is_public: true,
        track_ids: ['tr-2', 'gone', 'tr-1'],
        track_count: 9,
      },
      {
        id: 'pl-2',
        name: 'Sunday Gospel',
        description: 'For the morning.',
        is_public: true,
        is_featured: true,
        track_ids: [],
      },
      { id: 'pl-3', name: 'Secret', is_public: false, track_ids: [] },
    ],
  };

  // Answers like Base44: q is a JSON filter on plain field equality, $or and $in.
  const matches = (
    record: Record<string, unknown>,
    q: Record<string, unknown>,
  ): boolean =>
    Object.entries(q).every(([field, value]) =>
      field === '$or'
        ? (value as Record<string, unknown>[]).some(part =>
            matches(record, part),
          )
        : value && typeof value === 'object' && '$in' in value
        ? (value.$in as unknown[]).includes(record[field])
        : record[field] === value,
    );

  function serve() {
    const requests: URL[] = [];
    fetchMock.mockImplementation(async input => {
      const url = new URL(String(input));
      requests.push(url);
      const [, entity, id] =
        url.pathname.match(/\/entities\/(\w+)(?:\/([^/]+))?$/) ?? [];
      const q = JSON.parse(url.searchParams.get('q') ?? '{}');
      const rows = (tables[entity] ?? []).filter(row => matches(row, q));
      if (id === 'count') return new Response(JSON.stringify(rows.length));
      if (id) {
        const row = tables[entity]?.find(item => item.id === id);
        return row
          ? new Response(JSON.stringify(row))
          : new Response('{}', { status: 404 });
      }
      const limit = Number(url.searchParams.get('limit') ?? rows.length);
      const skip = Number(url.searchParams.get('skip') ?? 0);
      return new Response(JSON.stringify(rows.slice(skip, skip + limit)));
    });
    return requests;
  }

  it('reads the catalogue entities with the documented sort orders', async () => {
    const requests = serve();
    const home = await createLiveCatalog().home();

    expect(home.featured).toMatchObject({
      id: 'al-1',
      title: 'Kingdom After Dark',
    });
    expect(home.releases.map(item => item.id)).toEqual(['al-2']);
    expect(home.genres[0].title).toBe('Gospel / Worship');
    expect(home.popular[0]).toMatchObject({ title: 'Gather', premium: true });

    const sorts = requests.map(url => [
      url.pathname.split('/').pop(),
      url.searchParams.get('sort'),
    ]);
    expect(sorts).toEqual(
      expect.arrayContaining([
        ['Album', '-release_date'],
        ['Track', '-play_count'],
        ['Genre', 'name'],
      ]),
    );
    expect(requests[0].href).toContain(
      '/api/apps/692e5e60ebdafb5f0817773f/entities/',
    );
  });

  it('shares one request between screens until the cache expires', async () => {
    const requests = serve();
    const catalog = createLiveCatalog();
    await Promise.all([catalog.home(), catalog.home()]);
    const first = requests.length;
    await catalog.home();
    expect(requests.length).toBe(first);
  });

  it('loads again after a failure', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    const catalog = createLiveCatalog();
    await expect(catalog.genres()).rejects.toThrow();
    serve();
    expect((await catalog.genres()).map(genre => genre.title)).toEqual([
      'Gospel / Worship',
      'Jazz',
    ]);
  });

  it('finds an artist by id and by a name kept in artist_id', async () => {
    serve();
    const catalog = createLiveCatalog();
    const yahra = await catalog.artist({
      kind: 'artist',
      title: 'YAHRA',
      id: 'ar-1',
    });
    expect(yahra).toMatchObject({ name: 'YAHRA', about: 'Kingdom dance.' });
    expect(yahra?.albums.map(album => album.id)).toEqual(['al-1']);

    const jay = await catalog.artist({ kind: 'artist', title: 'Jay Blue' });
    expect(jay?.albums.map(album => album.id)).toEqual(['al-2']);
    expect(jay?.popular.map(track => track.id)).toEqual(['tr-2']);

    expect(
      await catalog.artist({ kind: 'artist', title: 'Nobody' }),
    ).toBeUndefined();
  });

  it('opens an album with its ordered track list', async () => {
    serve();
    const album = await createLiveCatalog().album({
      kind: 'album',
      title: 'Kingdom After Dark',
      id: 'al-1',
    });
    expect(album?.tracks).toEqual([
      {
        id: 'tr-1',
        title: 'Gather',
        storedTitle: '01 - Gather',
        duration: '',
        premium: true,
      },
    ]);
  });

  it('opens a playlist in its own order without the missing tracks', async () => {
    serve();
    const playlist = await createLiveCatalog().playlist({
      title: 'Community Mix',
      id: 'pl-1',
    });
    expect(playlist?.tracks?.map(track => track.id)).toEqual(['tr-2', 'tr-1']);
    expect(playlist?.missing).toBe(1);
    expect(JSON.stringify(playlist)).not.toContain('member@example.com');
  });

  it('reads a playlist again each time it is opened', async () => {
    const requests = serve();
    const catalog = createLiveCatalog();
    const reads = () =>
      requests.filter(url => url.pathname.endsWith('/Playlist/pl-1')).length;
    await catalog.playlist({ title: 'Community Mix', id: 'pl-1' });
    await catalog.playlist({ title: 'Community Mix', id: 'pl-1' });
    expect(reads()).toBe(2);
    expect(
      await catalog.playlist({ title: 'Deleted', id: 'pl-9' }),
    ).toBeUndefined();
  });

  it('lists featured playlists first and never private ones', async () => {
    serve();
    const list = await createLiveCatalog().playlists();
    expect(list.filters).toEqual(['Featured', 'All']);
    expect(list.items.map(item => item.id)).toEqual(['pl-2', 'pl-1']);
    expect(filterReleaseList(list, 'Featured').map(item => item.title)).toEqual(
      ['Sunday Gospel'],
    );
  });

  it('finds songs by the same artist, then in the same genre', async () => {
    serve();
    const extra = [
      { id: 'tr-3', title: 'Rise', artist_name: 'ASA', genre_id: 'g-gospel' },
      { id: 'tr-4', title: 'Dance', artist_name: 'YAHRA', genre_id: 'g-jazz' },
    ];
    tables.Track.push(...extra);
    try {
      const songs = await createLiveCatalog().similar('tr-1');
      expect(songs.map(song => song.id)).toEqual(['tr-4', 'tr-3']);
      expect(await createLiveCatalog().similar('gone')).toEqual([]);
    } finally {
      tables.Track.splice(-extra.length);
    }
  });

  it('scopes a genre page and its counts to the genre id', async () => {
    serve();
    const page = await createLiveCatalog().genre({ title: 'Jazz' });
    expect(page?.releases.map(item => item.id)).toEqual(['al-2']);
    expect(page?.popular.map(item => item.id)).toEqual(['tr-2']);
    expect(page?.counts).toBe('1 track');
    expect(
      await createLiveCatalog().genre({ title: 'Zydeco' }),
    ).toBeUndefined();
  });

  it('searches the fetched catalogue on the device', async () => {
    serve();
    const index = await createLiveCatalog().searchIndex();
    expect(
      searchCatalog('yah', 'All', index).map(item => `${item.kind}:${item.id}`),
    ).toEqual(['Albums:al-1', 'Songs:tr-1', 'Artists:ar-1']);
    expect(searchCatalog('jazz', 'All', index).map(item => item.id)).toEqual([
      'al-2',
      'tr-2',
    ]);
  });

  it('finds every track, not only the most played', async () => {
    serve();
    const extra = Array.from({ length: 450 }, (_, index) => ({
      id: `more-${index}`,
      title: `Song number ${index}`,
      play_count: index,
    }));
    tables.Track.push(...extra);
    try {
      const index = await createLiveCatalog().searchIndex();
      const songs = index.records.filter(item => item.kind === 'Songs');
      expect(songs).toHaveLength(452);
      expect(songs[0].id).toBe('more-449');
      expect(searchCatalog('number 317', 'All', index)).toHaveLength(1);
    } finally {
      tables.Track.splice(-extra.length);
    }
  });

  it('also finds names that contain a genre name', async () => {
    serve();
    tables.Artist.push({ id: 'ar-9', name: 'Jazz Prophets' });
    try {
      const index = await createLiveCatalog().searchIndex();
      expect(searchCatalog('jazz', 'All', index).map(item => item.id)).toEqual([
        'al-2',
        'tr-2',
        'ar-9',
      ]);
    } finally {
      tables.Artist.pop();
    }
  });
});

describe('preview catalogue source', () => {
  it('tags releases so each filter chip matches the design', async () => {
    for (const genre of [undefined, 'Gospel / Worship']) {
      const list = await previewCatalogSource.releases(
        genre ? { title: genre } : undefined,
      );
      for (const filter of list.filters) {
        expect(filterReleaseList(list, filter)).toEqual(
          filterReleases(filter as never, genre).map(item =>
            expect.objectContaining({ title: item.title }),
          ),
        );
      }
    }
  });
});
