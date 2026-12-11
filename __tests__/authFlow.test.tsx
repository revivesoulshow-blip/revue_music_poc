import { Toast, ToastProvider } from '../src/components/Toast';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import type { AuthGateway } from '../src/features/auth/authGateway';
import { base44AuthGateway } from '../src/features/auth/base44AuthGateway';
import {
  AuthFlow,
  UNVERIFIED_EMAIL_MESSAGE,
} from '../src/features/auth/presentation/AuthFlow';
import {
  AuthButton,
  AuthField,
} from '../src/features/auth/presentation/AuthControls';
import { ResetSentScreen } from '../src/features/auth/presentation/RecoveryScreens';

import { SignInScreen } from '../src/features/auth/presentation/SignInScreen';
import { WelcomeScreen } from '../src/features/auth/presentation/WelcomeScreen';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest'),
);

jest.mock('../src/features/auth/presentation/WelcomeScreen', () => ({
  WelcomeScreen: () => null,
}));

describe('AuthFlow', () => {
  let app: ReactTestRenderer;

  const gatewayWith = (overrides: Partial<AuthGateway>): AuthGateway => ({
    signIn: jest.fn(),
    restoreSession: jest.fn(),
    requestPasswordReset: jest.fn().mockResolvedValue({ status: 'sent' }),
    ...overrides,
  });

  async function render(
    gateway: AuthGateway,
    onSignedIn = jest.fn(),
    notice?: string,
  ) {
    await act(async () => {
      app = create(
        <SafeAreaInsetsContext.Provider
          value={{ top: 54, bottom: 34, left: 0, right: 0 }}
        >
          <ToastProvider>
            <AuthFlow
              gateway={gateway}
              onSignedIn={onSignedIn}
              notice={notice}
            />
            <Toast bottom={48} />
          </ToastProvider>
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
    await render(gatewayWith({ signIn }), onSignedIn);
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

  it('shows the credential error when Base44 rejects sign-in with HTTP 400', async () => {
    const fetch = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ message: 'Invalid email or password' }), {
        status: 400,
      }),
    );
    try {
      await render(base44AuthGateway);
      act(() => {
        field('email').props.onChangeText('listener@example.com');
        field('password').props.onChangeText('test password');
      });
      await act(async () => button('Sign in').props.onPress());

      expect(field('password').props.error).toBe(
        'Incorrect email or password. Please try again.',
      );
      expect(field('password').props.value).toBe('');
      expect(
        app.root.findByType(SignInScreen).props.requestError,
      ).toBeUndefined();
    } finally {
      fetch.mockRestore();
    }
  });

  it.each([
    [
      400,
      'Captcha required',
      'This sign-in requires a security check. Sign in on the website or contact support.',
    ],
    [
      429,
      'Too many requests',
      'Too many sign-in attempts. Wait a moment and try again.',
    ],
    [
      400,
      'Unexpected response',
      'Unable to sign in right now. Try again in a moment.',
    ],
  ])(
    'shows the appropriate sign-in error for HTTP %s and %s',
    async (status, message, expected) => {
      const fetch = jest
        .spyOn(globalThis, 'fetch')
        .mockResolvedValue(
          new Response(JSON.stringify({ message }), { status }),
        );
      try {
        await render(base44AuthGateway);
        act(() => {
          field('email').props.onChangeText('listener@example.com');
          field('password').props.onChangeText('test password');
        });
        await act(async () => button('Sign in').props.onPress());

        expect(app.root.findByType(SignInScreen).props.requestError).toBe(
          expected,
        );
        expect(field('password').props.error).toBeUndefined();
      } finally {
        fetch.mockRestore();
      }
    },
  );

  it('passes the member to the app on successful sign-in', async () => {
    const onSignedIn = jest.fn();
    await render(
      gatewayWith({
        signIn: jest.fn().mockResolvedValue({
          status: 'signed-in',
          member: { firstName: 'Grace' },
        }),
      }),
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

  it('routes an unverified email to the website instead of a password error', async () => {
    const fetch = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({ message: 'Please verify your email before logging in.' }),
        { status: 400 },
      ),
    );
    try {
      await render(base44AuthGateway);
      act(() => {
        field('email').props.onChangeText('listener@example.com');
        field('password').props.onChangeText('test password');
      });
      await act(async () => button('Sign in').props.onPress());

      expect(app.root.findByType(SignInScreen).props.requestError).toBe(
        UNVERIFIED_EMAIL_MESSAGE,
      );
      expect(field('password').props.error).toBeUndefined();
    } finally {
      fetch.mockRestore();
    }
  });

  it('sends a real reset request and carries the email to the sent screen', async () => {
    const signIn = jest.fn();
    const requestPasswordReset = jest
      .fn()
      .mockResolvedValue({ status: 'sent' });
    await render(gatewayWith({ signIn, requestPasswordReset }));
    act(() => field('email').props.onChangeText(' listener@example.com '));
    act(() => app.root.findByType(SignInScreen).props.onForgot());

    expect(field('email').props.value).toBe(' listener@example.com ');
    await act(async () => button('Send reset link').props.onPress());

    expect(requestPasswordReset).toHaveBeenCalledWith('listener@example.com');
    expect(app.root.findByType(ResetSentScreen).props.email).toBe(
      'listener@example.com',
    );
    expect(signIn).not.toHaveBeenCalled();

    await act(async () => app.root.findByType(ResetSentScreen).props.onResend());
    expect(requestPasswordReset).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(app.toJSON())).toContain('Reset link sent again.');
  });

  it('stays on the reset form and explains a failed reset request', async () => {
    await render(
      gatewayWith({
        requestPasswordReset: jest.fn().mockResolvedValue({
          status: 'request-error',
          message: 'Too many requests. Wait a moment and try again.',
        }),
      }),
    );
    act(() => field('email').props.onChangeText('listener@example.com'));
    act(() => app.root.findByType(SignInScreen).props.onForgot());
    await act(async () => button('Send reset link').props.onPress());

    expect(app.root.findAllByType(ResetSentScreen)).toHaveLength(0);
    expect(JSON.stringify(app.toJSON())).toContain(
      'Too many requests. Wait a moment and try again.',
    );
  });

  it('shows the notice it opens with, such as an ended session', async () => {
    await render(
      gatewayWith({}),
      jest.fn(),
      'Your session has ended. Sign in again to continue.',
    );
    expect(JSON.stringify(app.toJSON())).toContain(
      'Your session has ended. Sign in again to continue.',
    );
  });
});
