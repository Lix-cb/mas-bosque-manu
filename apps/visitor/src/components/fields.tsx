import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

import { Icon, svgA11y } from '@/components/icon';
import { Txt } from '@/components/typography';
import { color, minTouchTarget, resolveFont, space, typography } from '@/constants/theme';

/**
 * Text input with an always-visible label. Optional fields never block an SOS
 * request.
 */
export function FormField({
  label,
  value,
  onChangeText,
  placeholder,
  multiline = false,
  style,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={style}>
      <Txt variant="label" style={styles.label}>
        {label}
      </Txt>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={color.textMuted}
        selectionColor={color.thermal}
        cursorColor={color.slab}
        multiline={multiline}
        accessibilityLabel={label}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.input, multiline && styles.inputMultiline, focused && styles.inputFocused]}
      />
    </View>
  );
}

/** Select-like field that opens the local reference picker (V06). It behaves as a button. */
export function SelectField({
  label,
  valueLabel,
  placeholder,
  onPress,
  style,
}: {
  label: string;
  valueLabel?: string | null;
  placeholder: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={style}>
      <Txt variant="label" style={styles.label}>
        {label}
      </Txt>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${label}. ${valueLabel ?? placeholder}`}
        accessibilityHint="Abre las referencias locales"
        style={({ pressed }) => [styles.input, styles.select, pressed && styles.pressed]}
      >
        <Txt variant="body" style={valueLabel ? styles.selectValue : styles.selectPlaceholder} numberOfLines={1}>
          {valueLabel ?? placeholder}
        </Txt>
        <Icon name="chevronDown" size={20} tint={color.textSecondary} />
      </Pressable>
    </View>
  );
}

/** Search box for local data (V11). */
export function SearchInput({
  value,
  onChangeText,
  placeholder,
  label,
  style,
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  label?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={style}>
      {label ? (
        <Txt variant="label" style={styles.label}>
          {label}
        </Txt>
      ) : null}
      <View style={[styles.searchWrapper, focused && styles.inputFocused]}>
        <Icon name="search" size={20} tint={color.textSecondary} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={color.textMuted}
          selectionColor={color.thermal}
          cursorColor={color.slab}
          accessibilityLabel={label ?? placeholder}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={styles.searchInput}
        />
        {value.length > 0 ? (
          <Pressable
            onPress={() => onChangeText('')}
            accessibilityRole="button"
            accessibilityLabel="Limpiar búsqueda"
            hitSlop={12}
            style={styles.clear}
          >
            <Icon name="close" size={18} tint={color.textSecondary} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/**
 * Radio list option, used in V07 to pick a reference. The mark is a diamond, the
 * system's shape for a choice; the selected row also changes its ground and weight.
 */
export function RadioRow({
  label,
  detail,
  selected,
  onPress,
}: {
  label: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.radioRow,
        selected ? styles.radioRowSelected : styles.radioRowIdle,
        pressed && styles.pressed,
      ]}
    >
      <Svg width={20} height={20} viewBox="0 0 20 20" style={styles.radioMark} {...svgA11y()}>
        <Polygon points="10,1.5 18.5,10 10,18.5 1.5,10" fill="none" stroke={selected ? color.slab : color.textSecondary} strokeWidth={1.75} />
        {selected ? <Polygon points="10,5.5 14.5,10 10,14.5 5.5,10" fill={color.slab} /> : null}
      </Svg>
      <View style={styles.radioText}>
        <Txt variant="bodyStrong" style={selected ? styles.radioLabelSelected : styles.radioLabelIdle}>
          {label}
        </Txt>
        {detail ? <Txt variant="support">{detail}</Txt> : null}
      </View>
    </Pressable>
  );
}

const inputText = resolveFont(typography.body);

const styles = StyleSheet.create({
  label: { marginBottom: space.sm },
  input: {
    minHeight: minTouchTarget,
    borderWidth: 1.5,
    borderColor: color.border,
    backgroundColor: color.surface,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: color.textPrimary,
    ...inputText,
  },
  inputMultiline: { minHeight: 96, textAlignVertical: 'top' },
  inputFocused: { borderColor: color.slab },
  select: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  selectValue: { color: color.textPrimary, flex: 1 },
  selectPlaceholder: { color: color.textMuted, flex: 1 },
  searchWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: minTouchTarget,
    borderWidth: 1.5,
    borderColor: color.border,
    backgroundColor: color.surface,
    paddingLeft: 14,
    paddingRight: 4,
  },
  searchInput: { flex: 1, color: color.textPrimary, paddingVertical: 12, ...inputText },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderWidth: 1,
    padding: 14,
    minHeight: minTouchTarget,
  },
  radioRowIdle: { backgroundColor: color.surface, borderColor: color.divider },
  radioRowSelected: { backgroundColor: color.surfaceSoft, borderColor: color.slab },
  radioMark: { marginTop: 2 },
  radioText: { flex: 1, gap: 2 },
  radioLabelIdle: { color: color.textPrimary },
  radioLabelSelected: { color: color.textPrimary, fontWeight: '700' },
  pressed: { opacity: 0.85 },
});
