// Production Revive Soul Music (revivesoulmusic.com), per the Milestone 4
// handoff of 2026-12-11. The earlier prototype used the "Revive Soul Music
// (Copy)" app, 6ad7ea3dd5e95bc20349a440.
export const BASE44 = {
  appId: '692e5e60ebdafb5f0817773f',
  apiBase: 'https://base44.app/api/apps',
};

// Off until RSM has verified its backend for release and provides a place where
// deletion can be tested (R2); the wording is approved. While it is off, the app
// cannot send the request at all: it cancels billing and can't be undone.
//
// readOnly is on until RSM authorizes production testing in writing (their
// messages of 22-24 December 2026). While it is on, the app can sign in and
// look around, but it cannot play music or change anything: a single play can
// write real stream and payment records.
export const FEATURES = { accountDeletion: false, readOnly: true };
