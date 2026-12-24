import type { ImageSourcePropType } from 'react-native';
import { discoveryGenres } from './discoveryCatalog';
import type { AlbumDetail, GenreTile, TrackCover } from './catalogTypes';

// Pure mapping from Base44 records (handoff 03) to what the screens show.
// Kept free of network code so it can be tested on its own.

export type Record_ = Record<string, unknown>;

export const placeholderArtwork: ImageSourcePropType = require('./artwork/placeholder.jpg');

const text = (value: unknown) =>
  typeof value === 'string' && value.trim() ? value.trim() : undefined;

// Some titles carry a track-number prefix such as "03 - Praise" or "3. Praise"
// (handoff B12). Strip it for display only, and only where it is clearly a track
// number: "7 Days", "24-7 Praise" and "1.5 Degrees" are real titles.
const NUMBER_PREFIX =
  /^(?:(\d{1,3})(?:[.)]\s*(?=[^\d\s])|\s*[-–—]\s+(?=\S))|(0\d)\s+(?=\S))/;

export function displayTitle(value: unknown, fallback = 'Untitled') {
  const title = text(value);
  if (!title) return fallback;
  const stripped = title.replace(NUMBER_PREFIX, '').trim();
  return stripped || title;
}

// The title to show, with the stored one when they differ. What the app writes
// to RSM's records keeps the stored title.
export function titlesOf(value: unknown) {
  const title = displayTitle(value);
  const stored = text(value);
  return stored && stored !== title
    ? { title, storedTitle: stored }
    : { title };
}

// Public CDN URLs, no signing needed. Missing artwork gets a neutral cover.
export function artworkFrom(...values: unknown[]): ImageSourcePropType {
  for (const value of values) {
    const uri = text(value);
    if (uri && /^https?:\/\//i.test(uri)) return { uri };
  }
  return placeholderArtwork;
}

export function mapTrack(record: Record_): TrackCover {
  return {
    id: String(record.id),
    ...titlesOf(record.title),
    subtitle: text(record.artist_name) ?? 'Revive Soul Music',
    artwork: artworkFrom(record.cover_image_url),
    premium: record.is_premium_only === true,
    albumId: text(record.album_id),
    albumTitle: text(record.album_title),
    artistId: artistIdOf(record),
  };
}

// Some albums keep the artist's name in artist_id (handoff B8). Only pass on
// values that look like record ids.
export function artistIdOf(record: Record_) {
  const id = text(record.artist_id);
  if (!id || /\s/.test(id) || id === text(record.artist_name)) return undefined;
  return id;
}

export function mapAlbum(record: Record_): AlbumDetail {
  return {
    id: String(record.id),
    title: displayTitle(record.title),
    subtitle: text(record.artist_name) ?? 'Revive Soul Music',
    artwork: artworkFrom(record.cover_image_url),
    artistId: artistIdOf(record),
  };
}

export const playlistTrackIds = (record: Record_) =>
  (Array.isArray(record.track_ids) ? record.track_ids : []).map(String);

// The owner's email stays out: it must never appear on a public page.
export function mapPlaylist(record: Record_) {
  const count =
    typeof record.track_count === 'number'
      ? record.track_count
      : playlistTrackIds(record).length;
  return {
    id: String(record.id),
    title: text(record.name) ?? 'Playlist',
    subtitle: `Playlist · ${count} ${count === 1 ? 'track' : 'tracks'}`,
    artwork: artworkFrom(record.cover_image_url),
    description: text(record.description),
  };
}

// RSM writes some names differently from the design, such as "HOUSE/EDM" and
// "House / EDM", so compare letters and digits only.
const key = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');

// Use the genre's own image_url when it has one, otherwise the approved
// design's artwork for that name, otherwise the placeholder (decision R5).
const designArtwork = new Map(
  discoveryGenres.map(genre => [key(genre.title), genre.artwork]),
);

export function genreName(record: Record_) {
  return text(record.name) ?? text(record.title) ?? 'Genre';
}

export function mapGenre(record: Record_): GenreTile {
  const title = genreName(record);
  const own = artworkFrom(record.image_url);
  const fallback = designArtwork.get(key(title)) ?? placeholderArtwork;
  return {
    id: String(record.id),
    title,
    artwork: own !== placeholderArtwork ? own : fallback,
    fallback,
  };
}

const prefixNumber = (title: unknown) => {
  const match = text(title)?.match(NUMBER_PREFIX);
  return match ? Number(match[1] ?? match[2]) : undefined;
};
const leadingNumber = (title: unknown) => {
  const match = text(title)?.match(/^\d{1,3}(?=\s)/);
  return match ? Number(match[0]) : undefined;
};

// Album order: track_number, else the title's numeric prefix, else the order
// the server returned (handoff 03, section 3).
export function orderAlbumTracks<T extends Record_>(records: T[]): T[] {
  const numbered = (record: T) =>
    typeof record.track_number === 'number'
      ? record.track_number
      : prefixNumber(record.title);
  // "10 Praise" is a track number only when the whole album is numbered.
  const allNumbered = records.every(
    record => (numbered(record) ?? leadingNumber(record.title)) !== undefined,
  );
  const position = (record: T) =>
    numbered(record) ??
    (allNumbered ? leadingNumber(record.title) : undefined) ??
    Number.MAX_SAFE_INTEGER;
  return records
    .map((record, index) => ({ record, index }))
    .sort(
      (a, b) => position(a.record) - position(b.record) || a.index - b.index,
    )
    .map(({ record }) => record);
}

export function formatDuration(seconds: unknown) {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0)
    return '';
  const total = Math.round(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export function albumWithTracks(
  album: AlbumDetail,
  tracks: Record_[],
): AlbumDetail {
  const ordered = orderAlbumTracks(tracks);
  // Stored durations are display only and a few are wrong (handoff B12): leave
  // out the album length when any track has none.
  const seconds = ordered.map(track => track.duration_seconds);
  const known = seconds.every(value => typeof value === 'number' && value > 0);
  return {
    ...album,
    tracks: ordered.map(track => ({
      id: String(track.id),
      ...titlesOf(track.title),
      duration: formatDuration(track.duration_seconds),
      premium: track.is_premium_only === true,
    })),
    minutes:
      known && ordered.length
        ? Math.round(
            (seconds as number[]).reduce((sum, value) => sum + value, 0) / 60,
          )
        : undefined,
  };
}
