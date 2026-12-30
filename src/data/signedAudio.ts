import { Base44HttpError, invokeBase44Function } from './base44Source';
import { crownRefused, currentAccess, refreshMembership } from './membership';
import { captureResponse } from './testCapture';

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
        ? 'This content requires Crown membership.'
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
  premium_required?: unknown;
};

export async function getSignedAudio(
  trackId: string,
  premiumOnly: boolean,
): Promise<SignedAudio> {
  // A Free member never asks for the full version of a Premium track (handoff
  // 04, section 6). While the membership is unknown the server chooses.
  const wantPreview = premiumOnly && currentAccess() === 'free';
  // An earlier check failed; the member is online again, so try once more.
  if (currentAccess() === 'unknown') refreshMembership().catch(() => {});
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
      (error.status === 403 &&
        (error.body?.premium_required === true ||
          error.body?.code === 'premium_required')) ||
      (error.status === 404 && error.body?.code === 'preview_unavailable')
    ) {
      crownRefused();
      throw new AudioRefused('premium');
    }
    if (error.status === 404) throw new AudioRefused('unavailable');
    throw error;
  }
  captureResponse('getSignedAudioUrl', body, trackId);
  if (typeof body?.url !== 'string' || !body.url)
    throw new AudioRefused('unavailable');
  const isPreview = body.is_preview === true;
  if (body.premium_required === true) crownRefused();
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
  invokeBase44Function('recordArtistStream', { track_id: trackId })
    .then(body => captureResponse('recordArtistStream', body, trackId))
    .catch(error =>
      captureResponse(
        'recordArtistStream',
        error instanceof Base44HttpError
          ? { status: error.status, body: error.body }
          : { error: 'No answer from the server' },
        trackId,
      ),
    );
}
