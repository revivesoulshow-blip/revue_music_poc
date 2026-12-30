import { redact } from '../src/data/testCapture';

it('removes links, tokens and email addresses but keeps the evidence', () => {
  expect(
    redact({
      success: true,
      earnings: 0,
      reason: 'developer_excluded',
      access_token: 'abc',
      url: 'https://files.example/song?sig=1',
      note: 'see https://files.example/song',
      member: { id: 'm1', contact: 'listener@example.com' },
      entitlement: { tier: 'crown', full_track_playback: true },
    }),
  ).toEqual({
    success: true,
    earnings: 0,
    reason: 'developer_excluded',
    access_token: '[removed]',
    url: '[removed]',
    note: '[removed]',
    member: { id: 'm1', contact: '[removed]' },
    entitlement: { tier: 'crown', full_track_playback: true },
  });
});
