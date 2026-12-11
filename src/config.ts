// The catalogue and playback still use the sample tracks until they move to
// getSignedAudioUrl (Milestone 4, handoff section 04).
export const DATA_SOURCE: 'sample' | 'base44' = 'sample';

// Production Revive Soul Music (revivesoulmusic.com), per the Milestone 4
// handoff of 2026-12-11. The earlier prototype used the "Revive Soul Music
// (Copy)" app, 6ad7ea3dd5e95bc20349a440.
export const BASE44 = {
  appId: '692e5e60ebdafb5f0817773f',
  apiBase: 'https://base44.app/api/apps',
};
