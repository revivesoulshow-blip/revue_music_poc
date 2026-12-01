import { StyleSheet } from 'react-native';
import { colors } from '../../../theme';

export const authColors = {
  border: '#63636b',
  footer: '#909099',
  glowBorder: 'rgba(245, 158, 11, 0.35)',
};

export const type = StyleSheet.create({
  title: {
    color: colors.text,
    fontFamily: 'Inter-Bold',
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.42,
  },
  body: {
    color: colors.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 15,
    lineHeight: 22,
  },
  callout: {
    color: colors.textMuted,
    fontFamily: 'Inter-Medium',
    fontSize: 14,
    lineHeight: 20,
  },
  strong: {
    color: colors.text,
    fontFamily: 'Inter-SemiBold',
    fontSize: 15,
    lineHeight: 20,
  },
  caption: {
    color: authColors.footer,
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    lineHeight: 18,
  },
});
