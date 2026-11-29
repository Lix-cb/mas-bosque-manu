import { Text, type StyleProp, type TextProps, type TextStyle } from 'react-native';

import { color, resolveFont, typography, type ColorToken } from '@/constants/theme';

type Variant = keyof typeof typography;

type TxtProps = TextProps & {
  variant?: Variant;
  /** Color token. Defaults to `textPrimary`, or `textSecondary` for supporting text. */
  tone?: ColorToken;
  center?: boolean;
  style?: StyleProp<TextStyle>;
};

const secondaryByDefault: Variant[] = ['support', 'caption'];

/**
 * Text on the Geologica scale. A `fontWeight` in `style` picks the matching font file,
 * so weights stay real on Android instead of being faked.
 */
export function Txt({ variant = 'body', tone, center, style, ...rest }: TxtProps) {
  const fallback = secondaryByDefault.includes(variant) ? color.textSecondary : color.textPrimary;
  return (
    <Text
      {...rest}
      style={resolveFont([
        typography[variant],
        { color: tone ? color[tone] : fallback },
        center && { textAlign: 'center' },
        style,
      ])}
    />
  );
}
