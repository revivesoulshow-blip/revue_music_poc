import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert, Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { FEATURES } from '../src/config';
import { deleteAccount } from '../src/data/accountDeletion';
import { signInBase44, signOutBase44 } from '../src/data/base44Source';
import { DeleteAccountSheet } from '../src/features/profile/presentation/DeleteAccountSheet';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest'),
);

const released = { ...FEATURES };
const sent: { url: string; body: unknown }[] = [];
let answer: () => Response;
const fetchMock = jest.spyOn(globalThis, 'fetch');

beforeEach(async () => {
  FEATURES.accountDeletion = true;
  sent.length = 0;
  answer = () => new Response(JSON.stringify({ deleted: true }));
  fetchMock.mockImplementation(async (input, init) => {
    const url = String(input);
    if (url.endsWith('/auth/login'))
      return new Response(
        JSON.stringify({ access_token: 't', user: { id: 'm1' } }),
      );
    sent.push({ url, body: JSON.parse(String(init?.body)) });
    return answer();
  });
  await signInBase44('listener@example.com', 'test password');
});
afterEach(async () => {
  Object.assign(FEATURES, released);
  await signOutBase44();
});
afterAll(() => fetchMock.mockRestore());

describe('the request', () => {
  it('is switched off in the app, and then nothing is sent', async () => {
    expect(released.accountDeletion).toBe(false);
    Object.assign(FEATURES, released);
    await expect(deleteAccount()).rejects.toThrow('isn’t available');
    expect(sent).toEqual([]);
  });

  it('is sent once, explicitly confirmed', async () => {
    await deleteAccount();
    expect(sent).toHaveLength(1);
    expect(sent[0].url).toMatch(/\/functions\/deleteMyAccount$/);
    expect(sent[0].body).toEqual({ confirm: true });
  });

  it.each([
    [
      'billing not cancelled',
      502,
      { deleted: false, billing_canceled: false },
      'nothing was deleted',
    ],
    ['a gateway error', 502, undefined, 'couldn’t finish'],
    [
      'billing mismatch',
      403,
      { deleted: false, billing_canceled: false },
      'nothing was deleted',
    ],
    [
      'account removal failing after billing stopped',
      500,
      { deleted: false, billing_canceled: true, cleanup: { failed: [] } },
      'Your billing has stopped',
    ],
    ['another server error', 500, { deleted: false }, 'couldn’t finish'],
    ['no clear yes', 200, { success: true }, 'couldn’t finish'],
  ])('never claims success after %s', async (_, code, body, words) => {
    answer = () =>
      new Response(body ? JSON.stringify(body) : '<html>', { status: code });
    await expect(deleteAccount()).rejects.toThrow(words);
    expect(sent).toHaveLength(1);
  });

  it('says the result is unknown when the connection drops', async () => {
    answer = () => {
      throw new TypeError('Network request failed');
    };
    await expect(deleteAccount()).rejects.toThrow('can’t tell');
    expect(sent).toHaveLength(1);
  });
});

it('forgets recent searches when the member signs out', async () => {
  await AsyncStorage.setItem('rsm.search.recents.v1', '["ahava"]');
  await signOutBase44();
  expect(await AsyncStorage.getItem('rsm.search.recents.v1')).toBeNull();
});

describe('the sheet', () => {
  let view: ReactTestRenderer;
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const onClose = jest.fn();
  beforeEach(() => {
    alert.mockClear();
    onClose.mockClear();
  });
  afterEach(() => act(() => view.unmount()));

  const open = (onDelete: () => Promise<void>) =>
    act(async () => {
      view = create(
        <DeleteAccountSheet bottom={0} onDelete={onDelete} onClose={onClose} />,
      );
    });
  const words = () =>
    view.root
      .findAllByType(Text)
      .map(node => [node.props.children].flat().join(''))
      .join('\n');
  const press = (label: string) =>
    act(async () =>
      view.root
        .findAll(
          node =>
            node.props.onPress &&
            (node.props.label === label ||
              node.props.accessibilityLabel === label),
        )[0]
        .props.onPress(),
    );
  const answerAlert = (text: string) =>
    act(async () => {
      alert.mock.calls[0][2]!.find(button => button.text === text)?.onPress?.();
    });

  it('deletes only after the second confirmation', async () => {
    const onDelete = jest.fn().mockResolvedValue(undefined);
    await open(onDelete);
    await press('Delete account');
    expect(onDelete).not.toHaveBeenCalled();
    await answerAlert('Keep my account');
    expect(onDelete).not.toHaveBeenCalled();
    await answerAlert('Delete');
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('can’t be closed or repeated while deleting, and explains a failure', async () => {
    let fail!: (error: Error) => void;
    const onDelete = jest.fn(
      () => new Promise<void>((_, reject) => (fail = reject)),
    );
    await open(onDelete);
    await press('Delete account');
    await answerAlert('Delete');
    await answerAlert('Delete');
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(words()).toContain('Deleting account…');
    await press('Close account deletion');
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => fail(new Error('Nothing has changed.')));
    expect(words()).toContain('Nothing has changed.');
    await press('Keep my account');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows the wording RSM approved, word for word', async () => {
    await open(async () => {});
    expect(words()).toContain(
      'Deleting your account ends your access immediately and removes your playlists, favorites and listening history. If you have an active subscription, it will be cancelled first. Deleting your account does not automatically issue a refund. Certain records may be retained as required by law. This action cannot be undone.',
    );
  });
});
