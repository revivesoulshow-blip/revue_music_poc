import { useToast } from '../../../components/Toast';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Keyboard } from 'react-native';
import {
  isValidEmail,
  type AuthGateway,
  type AuthMember,
} from '../authGateway';
import { InboxPreview, ResetScreen } from './RecoveryScreens';
import { SignInScreen } from './SignInScreen';
import { WelcomeScreen } from './WelcomeScreen';

type Screen = 'welcome' | 'sign-in' | 'reset' | 'inbox';

type Props = {
  gateway: AuthGateway;
  onSignedIn: (member: AuthMember) => void;
  previewRecovery: boolean;
};

export function AuthFlow({ gateway, onSignedIn, previewRecovery }: Props) {
  const toast = useToast();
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

  const submitReset = () => {
    if (!isValidEmail(email)) {
      setEmailError('Enter a valid email address.');
      return;
    }
    navigate('inbox');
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
          onForgot={() => {
            if (previewRecovery) navigate('reset');
            else {
              Keyboard.dismiss();
              toast.defer('Password reset');
            }
          }}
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
        />
      );
    case 'inbox':
      return (
        <InboxPreview
          email={email.trim()}
          onBack={goBack}
          onSignIn={() => navigate('sign-in')}
        />
      );
  }
}
