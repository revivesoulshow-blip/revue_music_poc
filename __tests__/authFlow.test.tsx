import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import type { AuthGateway } from '../src/features/auth/authGateway';
import { AuthFlow } from '../src/features/auth/presentation/AuthFlow';
import {
  AuthButton,
  AuthField,
} from '../src/features/auth/presentation/AuthControls';
import { InboxPreview } from '../src/features/auth/presentation/RecoveryScreens';

import { SignInScreen } from '../src/features/auth/presentation/SignInScreen';
import { WelcomeScreen } from '../src/features/auth/presentation/WelcomeScreen';

jest.mock('../src/features/auth/presentation/WelcomeScreen', () => ({
  WelcomeScreen: () => null,
}));

describe('AuthFlow', () => {
  let app: ReactTestRenderer;

  async function render(gateway: AuthGateway, onSignedIn = jest.fn()) {
    await act(async () => {
      app = create(
        <SafeAreaInsetsContext.Provider
          value={{ top: 54, bottom: 34, left: 0, right: 0 }}
        >
          <AuthFlow gateway={gateway} onSignedIn={onSignedIn} previewRecovery />
        </SafeAreaInsetsContext.Provider>,
      );
    });
    act(() => app.root.findByType(WelcomeScreen).props.onSignIn());
  }

  function field(kind: 'email' | 'password') {
    return app.root
      .findAllByType(AuthField)
      .find(input => input.props.kind === kind)!;
  }

  function button(label: string) {
    return app.root
      .findAllByType(AuthButton)
      .find(candidate => candidate.props.label === label)!;
  }

  afterEach(() => {
    act(() => app?.unmount());
  });

  it('keeps the email and clears the password after rejected credentials', async () => {
    const signIn = jest
      .fn()
      .mockResolvedValue({ status: 'invalid-credentials' });
    const onSignedIn = jest.fn();
    await render({ signIn, restoreSession: jest.fn() }, onSignedIn);
    act(() => {
      field('email').props.onChangeText(' listener@example.com ');
      field('password').props.onChangeText('test password');
    });
    await act(async () => button('Sign in').props.onPress());

    expect(signIn).toHaveBeenCalledWith(
      'listener@example.com',
      'test password',
    );
    expect(field('email').props.value).toBe(' listener@example.com ');
    expect(field('password').props.value).toBe('');
    expect(field('password').props.error).toBe(
      'Incorrect email or password. Please try again.',
    );
    expect(onSignedIn).not.toHaveBeenCalled();
  });

  it('passes the member to the app on successful sign-in', async () => {
    const onSignedIn = jest.fn();
    await render(
      {
        signIn: jest
          .fn()
          .mockResolvedValue({
            status: 'signed-in',
            member: { firstName: 'Grace' },
          }),
        restoreSession: jest.fn(),
      },
      onSignedIn,
    );
    act(() => {
      field('email').props.onChangeText('listener@example.com');
      field('password').props.onChangeText('test password');
    });
    await act(async () => button('Sign in').props.onPress());

    expect(onSignedIn).toHaveBeenCalledTimes(1);
    expect(onSignedIn).toHaveBeenCalledWith({ firstName: 'Grace' });
  });

  it('carries the email into the reset and inbox previews', async () => {
    const signIn = jest.fn();
    await render({ signIn, restoreSession: jest.fn() });
    act(() => field('email').props.onChangeText('listener@example.com'));
    act(() => app.root.findByType(SignInScreen).props.onForgot());

    expect(field('email').props.value).toBe('listener@example.com');
    act(() => button('Send reset link').props.onPress());

    expect(app.root.findByType(InboxPreview).props.email).toBe(
      'listener@example.com',
    );
    expect(signIn).not.toHaveBeenCalled();
  });
});
