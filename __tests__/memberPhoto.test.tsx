import { ActivityIndicator, Image, Text } from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { Toast, ToastProvider } from '../src/components/Toast';
import { signInBase44, signOutBase44 } from '../src/data/base44Source';
import { saveMemberPhoto } from '../src/data/memberPhoto';
import { toMember } from '../src/features/auth/base44AuthGateway';
import { pickPhoto } from '../src/features/profile/pickPhoto';
import { PersonalDetails } from '../src/features/profile/presentation/AccountPages';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest'),
);
jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(),
}));

const picker = launchImageLibrary as jest.Mock;
const user = { id: 'm1', email: 'listener@example.com', full_name: 'Test One' };
const photo = { uri: 'file:///tmp/IMG_0042.jpg', type: 'image/jpeg' };
const link = 'https://files.example.com/new.jpg';

describe('saving a photo', () => {
  let calls: { method?: string; path: string; init?: RequestInit }[];
  let uploadStatus: number;
  let savedLink: string | undefined;
  const fetchMock = jest.spyOn(globalThis, 'fetch');
  const append = jest.spyOn(FormData.prototype, 'append');

  beforeEach(async () => {
    calls = [];
    uploadStatus = 200;
    savedLink = link;
    append.mockClear();
    fetchMock.mockImplementation(async (input, init) => {
      const path = String(input).split('/').slice(6).join('/');
      if (path === 'auth/login')
        return new Response(JSON.stringify({ access_token: 't', user }));
      calls.push({ method: init?.method, path, init });
      return path.endsWith('UploadFile')
        ? new Response(JSON.stringify({ file_url: link }), {
            status: uploadStatus,
          })
        : new Response(JSON.stringify({ ...user, avatar_url: savedLink }));
    });
    await signInBase44(user.email, 'test password');
  });
  afterEach(signOutBase44);
  afterAll(() => {
    fetchMock.mockRestore();
    append.mockRestore();
  });

  it('uploads the file, then saves only its link on the member', async () => {
    expect(toMember(await saveMemberPhoto(photo)).photoUrl).toBe(link);
    expect(calls.map(call => [call.method, call.path])).toEqual([
      ['POST', 'integration-endpoints/Core/UploadFile'],
      ['PUT', 'entities/User/me'],
    ]);
    // The boundary is added by fetch, so no Content-Type may be set here.
    expect(calls[0].init?.headers).not.toHaveProperty('Content-Type');
    expect(calls[1].init?.body).toBe(JSON.stringify({ avatar_url: link }));
    expect(append).toHaveBeenCalledWith('file', {
      ...photo,
      name: 'profile-photo.jpg',
    });
  });

  it('changes nothing on the member when the upload fails', async () => {
    uploadStatus = 500;
    await expect(saveMemberPhoto(photo)).rejects.toThrow();
    expect(calls).toHaveLength(1);
  });

  it('is not saved when the server ignores the new link', async () => {
    savedLink = undefined;
    await expect(saveMemberPhoto(photo)).rejects.toThrow('not saved');
  });
});

it('loads a member photo only from a secure link', () => {
  expect(
    toMember({ ...user, avatar_url: 'http://example.com/a.jpg' }).photoUrl,
  ).toBeUndefined();
});

it('always has the photo encoded again, and treats a cancel as no photo', async () => {
  picker.mockResolvedValueOnce({ didCancel: true });
  expect(await pickPhoto()).toBeUndefined();
  expect(picker.mock.calls[0][0].quality).toBeLessThan(1);
  picker.mockResolvedValueOnce({ errorCode: 'others' });
  await expect(pickPhoto()).rejects.toThrow();
});

describe('Personal details', () => {
  let app: ReactTestRenderer;
  afterEach(() => act(() => app.unmount()));

  const render = (onChangePhoto?: () => Promise<void>) =>
    act(async () => {
      app = create(
        <ToastProvider>
          <PersonalDetails
            member={toMember(user)}
            premium={false}
            onChangePhoto={onChangePhoto}
            onBack={jest.fn()}
          />
          <Toast bottom={0} />
        </ToastProvider>,
      );
    });
  const press = () =>
    act(async () => {
      // Not awaited: the save may still be running when the checks start.
      app.root
        .findAll(
          node =>
            node.props.accessibilityLabel === 'Change profile photo' &&
            !!node.props.onPress,
        )[0]
        .props.onPress();
    });
  const words = () =>
    app.root
      .findAllByType(Text)
      .map(node => [node.props.children].flat().join(''))
      .join('\n');
  const shows = (uri: string) =>
    app.root.findAllByType(Image).some(node => node.props.source?.uri === uri);

  it('shows the chosen photo while it saves', async () => {
    let finish = () => {};
    let choose = (_: object) => {};
    const save = jest.fn(() => new Promise<void>(done => (finish = done)));
    picker.mockReturnValueOnce(new Promise(done => (choose = done)));
    await render(save);
    await press();
    // The phone is still preparing the photo.
    expect(app.root.findAllByType(ActivityIndicator)).toHaveLength(1);
    await act(async () => choose({ assets: [photo] }));
    expect(save).toHaveBeenCalledWith(photo);
    expect(shows(photo.uri)).toBe(true);
    expect(app.root.findAllByType(ActivityIndicator)).toHaveLength(1);
    await act(async () => finish());
    expect(app.root.findAllByType(ActivityIndicator)).toHaveLength(0);
    expect(words()).toContain('Photo updated.');
  });

  it('puts the old picture back when saving fails', async () => {
    picker.mockResolvedValueOnce({ assets: [photo] });
    await render(() => Promise.reject(new Error('down')));
    await press();
    expect(shows(photo.uri)).toBe(false);
    expect(words()).toContain('Could not update your photo');
  });

  it('does nothing when the member cancels', async () => {
    const save = jest.fn();
    picker.mockResolvedValueOnce({ didCancel: true });
    await render(save);
    await press();
    expect(save).not.toHaveBeenCalled();
    expect(app.root.findAllByType(ActivityIndicator)).toHaveLength(0);
    expect(words()).not.toContain('photo. Try again');
  });
});
