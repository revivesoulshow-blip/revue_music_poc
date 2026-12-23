import { Toast, ToastProvider } from '../src/components/Toast';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import type { AuthGateway } from '../src/features/auth/authGateway';
import { base44AuthGateway } from '../src/features/auth/base44AuthGateway';
import { AuthFlow } from '../src/features/auth/presentation/AuthFlow';
import {
  AuthButton,
  AuthField,
} from '../src/features/auth/presentation/AuthControls';
import {
  ResetSentScreen,
  VerifyEmailScreen,
} from '../src/features/auth/presentation/RecoveryScreens';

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
    verifyEmail: jest.fn().mockResolvedValue({ status: 'verified' }),
    resendCode: jest.fn().mockResolvedValue({ status: 'sent' }),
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

  function field(kind: 'email' | 'password' | 'code') {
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

  describe('an email that is not verified yet', () => {
    const unverified = { status: 'unverified-email' as const };
    const signedIn = { status: 'signed-in' as const, member: { id: 'm1' } };
    const text = () => JSON.stringify(app.toJSON());

    async function signIn() {
      act(() => {
        field('email').props.onChangeText(' listener@example.com ');
        field('password').props.onChangeText('test password');
      });
      await act(async () => button('Sign in').props.onPress());
    }
    async function enter(code: string) {
      act(() => field('code').props.onChangeText(code));
      await act(async () => button('Verify and sign in').props.onPress());
    }

    it('sends a code, verifies it, then signs in', async () => {
      const gateway = gatewayWith({
        signIn: jest
          .fn()
          .mockResolvedValueOnce(unverified)
          .mockResolvedValue(signedIn),
      });
      const onSignedIn = jest.fn();
      await render(gateway, onSignedIn);
      await signIn();
      expect(gateway.resendCode).toHaveBeenCalledWith('listener@example.com');
      expect(onSignedIn).not.toHaveBeenCalled();

      await enter('123 456');
      expect(gateway.verifyEmail).toHaveBeenCalledWith(
        'listener@example.com',
        '123456',
      );
      expect(gateway.signIn).toHaveBeenLastCalledWith(
        'listener@example.com',
        'test password',
      );
      expect(onSignedIn).toHaveBeenCalledWith({ id: 'm1' });
    });

    it('does not spend an attempt on an incomplete code', async () => {
      const gateway = gatewayWith({
        signIn: jest.fn().mockResolvedValue(unverified),
      });
      await render(gateway);
      await signIn();
      await enter('12345');
      expect(gateway.verifyEmail).not.toHaveBeenCalled();
      expect(field('code').props.error).toBe('Enter the six-digit code.');
    });

    it('stays put after a rejected code and can send another', async () => {
      const gateway = gatewayWith({
        signIn: jest.fn().mockResolvedValue(unverified),
        verifyEmail: jest.fn().mockResolvedValue({ status: 'invalid-code' }),
      });
      await render(gateway);
      await signIn();
      await enter('111111');
      expect(field('code').props.error).toBe(
        'This code is invalid or has expired.',
      );
      expect(field('code').props.value).toBe('');
      expect(text()).not.toContain('on its way');
      expect(gateway.signIn).toHaveBeenCalledTimes(1);

      await act(async () =>
        app.root.findByType(VerifyEmailScreen).props.onResend(),
      );
      expect(gateway.resendCode).toHaveBeenCalledTimes(2);
      expect(field('code').props.error).toBeUndefined();
      expect(text()).toContain('A new code is on its way.');
    });

    it('keeps the code when the check could not be made', async () => {
      await render(
        gatewayWith({
          signIn: jest.fn().mockResolvedValue(unverified),
          verifyEmail: jest
            .fn()
            .mockResolvedValue({
              status: 'request-error',
              message: 'Offline.',
            }),
        }),
      );
      await signIn();
      await enter('123456');
      expect(field('code').props.value).toBe('123456');
      expect(text()).toContain('Offline.');
    });

    it('says so when no code could be sent', async () => {
      await render(
        gatewayWith({
          signIn: jest.fn().mockResolvedValue(unverified),
          resendCode: jest
            .fn()
            .mockResolvedValue({
              status: 'request-error',
              message: 'Offline.',
            }),
        }),
      );
      await signIn();
      expect(text()).toContain('Offline.');
      expect(text()).not.toContain('on its way');
    });

    it('does not replace a code sent a moment ago', async () => {
      const gateway = gatewayWith({
        signIn: jest.fn().mockResolvedValue(unverified),
      });
      await render(gateway);
      await signIn();
      act(() => app.root.findByType(VerifyEmailScreen).props.onBack());
      await act(async () => button('Sign in').props.onPress());
      expect(app.root.findAllByType(VerifyEmailScreen)).toHaveLength(1);
      expect(gateway.resendCode).toHaveBeenCalledTimes(1);
    });

    it('returns to sign-in when only the sign-in fails', async () => {
      await render(
        gatewayWith({
          signIn: jest
            .fn()
            .mockResolvedValueOnce(unverified)
            .mockResolvedValue({ status: 'invalid-credentials' }),
        }),
      );
      await signIn();
      await enter('123456');
      expect(field('password').props.error).toContain('Incorrect email');
      expect(field('email').props.value).toBe(' listener@example.com ');
    });

    it('uses RSM’s endpoints and never keeps the token they return', async () => {
      const sent: [string, unknown][] = [];
      let verified = false;
      const fetch = jest
        .spyOn(globalThis, 'fetch')
        .mockImplementation(async (url, init) => {
          const path = String(url).split('773f')[1];
          sent.push([path, JSON.parse(String(init?.body ?? 'null'))]);
          if (path === '/auth/verify-otp') {
            const { otp_code: code } = JSON.parse(String(init?.body));
            verified = code === '123456';
            return new Response(
              JSON.stringify(
                verified
                  ? { access_token: 'from-verify' }
                  : { message: 'Invalid or expired verification code' },
              ),
              { status: verified ? 200 : 400 },
            );
          }
          if (path === '/auth/login' && !verified)
            return new Response(
              JSON.stringify({ message: 'Please verify your email' }),
              { status: 403 },
            );
          if (path === '/auth/login')
            return new Response(
              JSON.stringify({ access_token: 'login', user: { id: 'm1' } }),
            );
          expect(init?.headers).not.toMatchObject({
            Authorization: 'Bearer from-verify',
          });
          return new Response('{}');
        });
      const onSignedIn = jest.fn();
      try {
        await render(base44AuthGateway, onSignedIn);
        await signIn();
        await enter('999999');
        expect(field('code').props.error).toContain('invalid or has expired');
        await enter('123456');
        const email = 'listener@example.com';
        expect(sent.slice(1, 4)).toEqual([
          ['/auth/resend-otp', { email }],
          ['/auth/verify-otp', { email, otp_code: '999999' }],
          ['/auth/verify-otp', { email, otp_code: '123456' }],
        ]);
        expect(sent[4][0]).toBe('/auth/login');
        expect(onSignedIn).toHaveBeenCalledTimes(1);
      } finally {
        fetch.mockRestore();
      }
    });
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

    await act(async () =>
      app.root.findByType(ResetSentScreen).props.onResend(),
    );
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
