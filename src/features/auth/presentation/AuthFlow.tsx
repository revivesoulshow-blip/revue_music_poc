import { useToast } from '../../../components/Toast';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  BackHandler,
  Keyboard,
  Platform,
} from 'react-native';
import {
  isValidEmail,
  type AuthGateway,
  type AuthMember,
  type SignInResult,
} from '../authGateway';
import {
  ResetSentScreen,
  ResetScreen,
  VerifyEmailScreen,
} from './RecoveryScreens';
import { SignInScreen } from './SignInScreen';
import { WelcomeScreen } from './WelcomeScreen';

type Screen = 'welcome' | 'sign-in' | 'reset' | 'inbox' | 'verify';

type Props = {
  gateway: AuthGateway;
  onSignedIn: (member: AuthMember) => void;
  // Shown once when the flow opens, for example after a session expires.
  notice?: string;
};

// Signing in again shortly after a code was sent does not send another one,
// which would cancel the code the member may be reading.
const CODE_SENT_RECENTLY_MS = 60_000;

export function AuthFlow({ gateway, onSignedIn, notice }: Props) {
  const toast = useToast();
  const { show } = toast;
  useEffect(() => {
    if (notice) show(notice);
    // Only when the flow opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [screen, setScreen] = useState<Screen>('welcome');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string>();
  const [passwordError, setPasswordError] = useState<string>();
  const [requestError, setRequestError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string>();
  const [sendingCode, setSendingCode] = useState(false);
  const [codeNotice, setCodeNotice] = useState(false);
  const codeSent = useRef<{ email: string; at: number }>(undefined);
  const signingIn = useRef(false);

  const navigate = useCallback((destination: Screen) => {
    Keyboard.dismiss();
    setEmailError(undefined);
    setPasswordError(undefined);
    setRequestError(undefined);
    setCode('');
    setCodeError(undefined);
    setCodeNotice(false);
    // Verifying ends with a sign-in, so the password is still needed.
    if (destination !== 'sign-in' && destination !== 'verify') setPassword('');
    setScreen(destination);
  }, []);

  const goBack = useCallback(() => {
    if (screen === 'welcome') return false;
    if (signingIn.current) return true;
    const backTo: Record<Exclude<Screen, 'welcome'>, Screen> = {
      'sign-in': 'welcome',
      reset: 'sign-in',
      inbox: 'reset',
      verify: 'sign-in',
    };
    navigate(backTo[screen]);
    return true;
  }, [navigate, screen]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      goBack,
    );
    return () => subscription.remove();
  }, [goBack]);

  const updateEmail = (value: string) => {
    setEmail(value);
    setEmailError(undefined);
    setPasswordError(undefined);
    setRequestError(undefined);
  };

  const updatePassword = (value: string) => {
    setPassword(value);
    setPasswordError(undefined);
    setRequestError(undefined);
  };

  const showSignInResult = (
    result: Exclude<SignInResult, { status: 'unverified-email' }>,
  ) => {
    if (result.status === 'invalid-credentials') {
      setPassword('');
      setPasswordError('Incorrect email or password. Please try again.');
    } else if (result.status === 'request-error') {
      setRequestError(result.message);
    } else {
      onSignedIn(result.member);
    }
  };

  const updateCode = (value: string) => {
    // Codes are often pasted with spaces.
    setCode(value.replace(/\D/g, '').slice(0, 6));
    setCodeError(undefined);
    setRequestError(undefined);
  };

  const sendCode = async () => {
    const address = email.trim();
    setSendingCode(true);
    setCodeNotice(false);
    setRequestError(undefined);
    const result = await gateway.resendCode(address).catch(() => ({
      status: 'request-error' as const,
      message: 'Could not send the code. Try again in a moment.',
    }));
    setSendingCode(false);
    if (result.status === 'sent') {
      codeSent.current = { email: address, at: Date.now() };
      // The new code replaces the one the member may have typed.
      updateCode('');
      setCodeNotice(true);
      if (Platform.OS === 'ios')
        AccessibilityInfo.announceForAccessibility('A new code is on its way.');
    } else setRequestError(result.message);
  };

  const submitCode = async () => {
    if (signingIn.current || sendingCode) return;
    if (code.length !== 6) {
      setCodeError('Enter the six-digit code.');
      return;
    }
    Keyboard.dismiss();
    signingIn.current = true;
    setBusy(true);
    setRequestError(undefined);
    setCodeNotice(false);
    let verified = false;
    try {
      const answer = await gateway.verifyEmail(email.trim(), code);
      if (answer.status === 'invalid-code') {
        setCode('');
        setCodeError('This code is invalid or has expired.');
        return;
      }
      if (answer.status === 'request-error') {
        setRequestError(answer.message);
        return;
      }
      verified = true;
      const result = await gateway.signIn(email.trim(), password);
      if (result.status === 'unverified-email') {
        setCode('');
        setRequestError('Your email isn’t verified yet. Send a new code.');
        return;
      }
      if (result.status !== 'signed-in') navigate('sign-in');
      showSignInResult(result);
    } catch {
      if (verified) navigate('sign-in');
      setRequestError(
        verified
          ? 'Your email is verified. Sign in to continue.'
          : 'Could not check the code. Try again in a moment.',
      );
    } finally {
      signingIn.current = false;
      setBusy(false);
    }
  };

  const submitSignIn = async () => {
    if (signingIn.current) return;
    if (!isValidEmail(email)) {
      setEmailError('Enter a valid email address.');
      return;
    }
    if (!password) {
      setPasswordError('Enter your password.');
      return;
    }

    Keyboard.dismiss();
    signingIn.current = true;
    setBusy(true);
    setRequestError(undefined);
    try {
      const result = await gateway.signIn(email.trim(), password);
      if (result.status === 'unverified-email') {
        navigate('verify');
        const sent = codeSent.current;
        if (
          sent?.email !== email.trim() ||
          Date.now() - sent.at > CODE_SENT_RECENTLY_MS
        )
          sendCode();
      } else showSignInResult(result);
    } catch {
      setRequestError('Unable to sign in right now. Try again in a moment.');
    } finally {
      signingIn.current = false;
      setBusy(false);
    }
  };

  const sendReset = async () => {
    if (signingIn.current) return false;
    signingIn.current = true;
    setBusy(true);
    setRequestError(undefined);
    try {
      const result = await gateway.requestPasswordReset(email.trim());
      if (result.status === 'sent') return true;
      setRequestError(result.message);
      return false;
    } catch {
      setRequestError('Could not send the reset email. Try again in a moment.');
      return false;
    } finally {
      signingIn.current = false;
      setBusy(false);
    }
  };

  const submitReset = async () => {
    if (!isValidEmail(email)) {
      setEmailError('Enter a valid email address.');
      return;
    }
    Keyboard.dismiss();
    if (await sendReset()) navigate('inbox');
  };

  const resendReset = async () => {
    if (await sendReset()) toast.show('Reset link sent again.');
    else toast.show('Could not resend the link. Try again in a moment.');
  };

  switch (screen) {
    case 'welcome':
      return <WelcomeScreen onSignIn={() => navigate('sign-in')} />;
    case 'sign-in':
      return (
        <SignInScreen
          email={email}
          password={password}
          setEmail={updateEmail}
          setPassword={updatePassword}
          onSubmit={submitSignIn}
          onForgot={() => navigate('reset')}
          onBack={goBack}
          emailError={emailError}
          passwordError={passwordError}
          requestError={requestError}
          busy={busy}
        />
      );
    case 'reset':
      return (
        <ResetScreen
          email={email}
          setEmail={updateEmail}
          onSubmit={submitReset}
          onBack={goBack}
          emailError={emailError}
          requestError={requestError}
          busy={busy}
        />
      );
    case 'verify':
      return (
        <VerifyEmailScreen
          email={email.trim()}
          code={code}
          setCode={updateCode}
          onSubmit={submitCode}
          onResend={sendCode}
          onBack={goBack}
          codeError={codeError}
          codeSent={codeNotice}
          requestError={requestError}
          busy={busy}
          resending={sendingCode}
        />
      );
    case 'inbox':
      return (
        <ResetSentScreen
          email={email.trim()}
          onBack={goBack}
          onResend={resendReset}
          resending={busy}
          onSignIn={() => navigate('sign-in')}
        />
      );
  }
}
