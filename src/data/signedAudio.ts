import {
  Base44HttpError,
  currentMemberIsPremium,
  invokeBase44Function,
} from './base44Source';

// The only way the app gets audio (handoff 04). The server decides whether a
// member receives the full track or a preview. The links are secrets that last
// ten minutes: never log, save or share them.

export type SignedAudio = {
  url: string;
  isPreview: boolean;
  previewSeconds?: number;
  // When the link was issued. Older public files have links that do not expire.
  signedAt?: number;
};

// The server answered, and this member cannot play this track.
export class AudioRefused extends Error {
  constructor(readonly reason: 'premium' | 'unavailable') {
    super(
      reason === 'premium'
        ? 'This track is available to Premium members.'
        : 'This track has no audio available.',
    );
    this.name = 'AudioRefused';
  }
}

type SignedAudioResponse = {
  url?: unknown;
  is_signed?: unknown;
  is_preview?: unknown;
  preview_seconds?: unknown;
};

export async function getSignedAudio(
  trackId: string,
  premiumOnly: boolean,
): Promise<SignedAudio> {
  // A Standard member never asks for the full version of a Premium track
  // (handoff 04, section 6).
  const wantPreview = premiumOnly && !currentMemberIsPremium();
  const requestedAt = Date.now();
  let body: SignedAudioResponse;
  try {
    body = await invokeBase44Function<SignedAudioResponse>(
      'getSignedAudioUrl',
      wantPreview
        ? { track_id: trackId, want_preview: true }
        : { track_id: trackId },
    );
  } catch (error) {
    if (!(error instanceof Base44HttpError)) throw error;
    if (
      (error.status === 403 && error.body?.premium_required === true) ||
      (error.status === 404 && error.body?.code === 'preview_unavailable')
    )
      throw new AudioRefused('premium');
    if (error.status === 404) throw new AudioRefused('unavailable');
    throw error;
  }
  if (typeof body?.url !== 'string' || !body.url)
    throw new AudioRefused('unavailable');
  const isPreview = body.is_preview === true;
  return {
    url: body.url,
    isPreview,
    previewSeconds: !isPreview
      ? undefined
      : typeof body.preview_seconds === 'number' && body.preview_seconds > 0
      ? body.preview_seconds
      : 30,
    signedAt: body.is_signed === false ? undefined : requestedAt,
  };
}

// Credits one full-length play start. Each call writes a real ledger row, so
// it is sent once, never retried, and never affects playback (handoff 06).
export function recordStream(trackId: string) {
  invokeBase44Function('recordArtistStream', { track_id: trackId }).catch(
    () => {},
  );
}
