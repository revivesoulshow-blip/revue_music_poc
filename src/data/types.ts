// A track with a fixed audio URL. Only the sample tracks use this; catalogue
// tracks get a signed link when they start (player/cataloguePlayback.ts).
export type RsmTrack = {
  id: string;
  title: string;
  artist: string;
  album?: string;
  audioUrl: string;
  artworkUrl?: string;
  durationSec?: number;
  isPremium?: boolean;
};

export interface TrackSource {
  name: string;
  getQueue(): Promise<RsmTrack[]>;
}
