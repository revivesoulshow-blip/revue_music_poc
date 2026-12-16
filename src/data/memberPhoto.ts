import { updateMe, uploadFile, type Base44User } from './base44Source';

export type PhotoFile = { uri: string; type: string };

// Uploads a new profile photo and puts its link on the member record, the same
// two steps as the website. The photo counts as saved only when the server's
// answer carries the new link (handoff 01, section 7).
export async function saveMemberPhoto(photo: PhotoFile): Promise<Base44User> {
  const url = await uploadFile({
    uri: photo.uri,
    type: photo.type,
    // The phone's own file name is not sent.
    name:
      photo.type === 'image/png' ? 'profile-photo.png' : 'profile-photo.jpg',
  });
  const user = await updateMe({ avatar_url: url });
  if (user.avatar_url !== url) throw new Error('The photo was not saved.');
  return user;
}
