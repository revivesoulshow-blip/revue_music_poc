import { useToast } from '../../../components/Toast';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Keyboard } from 'react-native';
import {
  isValidEmail,
  type AuthGateway,
  type AuthMember,
} from '../authGateway';
import { ResetSentScreen, ResetScreen } from './RecoveryScreens';
import { SignInScreen } from './SignInScreen';
import { WelcomeScreen } from './WelcomeScreen';

type Screen = 'welcome' | 'sign-in' | 'reset' | 'inbox';

type Props = {
  gateway: AuthGateway;
  onSignedIn: (member: AuthMember) => void;
  // Shown once when the flow opens, for example after a session expires.
  notice?: string;
};

// Until RSM decides on an in-app code screen (decision D2), members whose email
// is not verified finish on the website.
export const UNVERIFIED_EMAIL_MESSAGE =
  'Your email address isn’t verified yet. Sign in on revivesoulmusic.com to verify it, then sign in here.';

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
  const signingIn = useRef(false);

  const navigate = useCallback((destination: Screen) => {
    Keyboard.dismiss();
    setEmailError(undefined);
    setPasswordError(undefined);
    setRequestError(undefined);
    if (destination !== 'sign-in') setPassword('');
    setScreen(destination);
  }, []);

  const goBack = useCallback(() => {
    if (screen === 'welcome') return false;
    if (signingIn.current) return true;
    const backTo: Record<Exclude<Screen, 'welcome'>, Screen> = {
      'sign-in': 'welcome',
      reset: 'sign-in',
      inbox: 'reset',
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
      if (result.status === 'invalid-credentials') {
        setPassword('');
        setPasswordError('Incorrect email or password. Please try again.');
      } else if (result.status === 'unverified-email') {
        setRequestError(UNVERIFIED_EMAIL_MESSAGE);
      } else if (result.status === 'request-error') {
        setRequestError(result.message);
      } else {
        onSignedIn(result.member);
      }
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
