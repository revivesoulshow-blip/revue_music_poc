import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { AccessibilityInfo, Platform, StyleSheet, Text } from 'react-native';
import { colors, radius } from '../theme';

type ToastState = {
  message?: { text: string; deferred: boolean };
  show: (text: string) => void;
  defer: (feature: string) => void;
};

const ToastContext = createContext<ToastState | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<ToastState['message']>();

  useEffect(() => {
    if (!message) return;
    if (Platform.OS === 'ios')
      AccessibilityInfo.announceForAccessibility(message.text);
    const timer = setTimeout(() => setMessage(undefined), 3500);
    return () => clearTimeout(timer);
  }, [message]);

  return (
    <ToastContext.Provider
      value={{
        message,
        show: text => setMessage({ text, deferred: false }),
        defer: feature =>
          setMessage({
            text: `${feature} will be available in Milestone 4.`,
            deferred: true,
          }),
      }}
    >
      {children}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const toast = useContext(ToastContext);
  if (!toast) throw new Error('ToastProvider is required.');
  return toast;
}

export function Toast({ bottom }: { bottom: number }) {
  const { message } = useToast();
  return message ? (
    <Text
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[styles.toast, message.deferred && styles.deferred, { bottom }]}
    >
      {message.text}
    </Text>
  ) : null;
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 30,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.textFaint,
    backgroundColor: colors.elevated,
    color: colors.text,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontFamily: 'Inter-SemiBold',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  deferred: { borderColor: colors.primary },
});
