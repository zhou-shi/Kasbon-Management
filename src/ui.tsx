import { ActionPressable as Pressable } from './feedback';
import type { ComponentProps, ReactNode } from 'react';
import {
  Dimensions, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet,
  Text, TextInput, View, useWindowDimensions, type StyleProp, type TextStyle, type ViewStyle,
} from 'react-native';
import { X, type LucideIcon } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const c = {
  bg: '#F8F7F2', paper: '#FFFFFF', ink: '#202B24', green: '#194A3A',
  greenDark: '#103B2F', mint: '#E5EEE4', muted: '#626E64', line: '#E8E7DF',
  edge: '#E1DFD6', orange: '#975439', peach: '#F9E9DD', ochre: '#77551F', butter: '#FAEFD7',
};
export const fonts = {
  regular: 'PlusJakartaSans_400Regular', medium: 'PlusJakartaSans_500Medium',
  semi: 'PlusJakartaSans_600SemiBold', bold: 'PlusJakartaSans_700Bold',
  heavy: 'PlusJakartaSans_800ExtraBold',
};

export function useScreenLayout() {
  const { width, height } = useWindowDimensions();
  const screen = Platform.OS === 'web' ? { width, height } : Dimensions.get('screen');
  const landscape = screen.width > screen.height && width > height;
  return { width, landscape, compact: landscape && height < 550 };
}

export function Txt({ children, size = 14, weight = 'medium', color = c.ink, style, lines, selectable }: {
  children: ReactNode; size?: number; weight?: keyof typeof fonts; color?: string; style?: StyleProp<TextStyle>; lines?: number; selectable?: boolean;
}) {
  return <Text selectable={selectable} numberOfLines={lines} style={[{ color, fontFamily: fonts[weight], fontSize: size, lineHeight: Math.round(size * 1.37) }, style]}>{children}</Text>;
}

export function Button({ label, onPress, icon: Icon, tone = 'green', disabled, style }: {
  label: string; onPress: () => void; icon?: LucideIcon; tone?: 'green' | 'light' | 'clay'; disabled?: boolean; style?: ViewStyle;
}) {
  const bg = { green: c.green, light: c.mint, clay: c.peach }[tone];
  const edge = { green: '#0E3528', light: '#D0DED0', clay: '#EAD1C4' }[tone];
  const ink = { green: 'white', light: c.greenDark, clay: c.orange }[tone];
  return <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled }} onPress={onPress} style={({ pressed }) => [
    styles.button, { backgroundColor: bg, borderBottomColor: edge }, style,
    disabled && { opacity: 0.48 }, pressed && styles.pressed,
  ]}>
    {Icon && <Icon size={17} color={ink} strokeWidth={2.3} />}
    <Txt weight="bold" color={ink} size={13} style={{ textAlign: 'center' }}>{label}</Txt>
  </Pressable>;
}

export function IconButton({ icon: Icon, label, onPress, size = 43, tone = 'paper', disabled, cue }: {
  icon: LucideIcon; label: string; onPress: () => void; size?: number; tone?: 'paper' | 'green' | 'mint'; disabled?: boolean; cue?: ComponentProps<typeof Pressable>['cue'];
}) {
  const bg = { paper: c.paper, green: c.green, mint: c.mint }[tone];
  return <Pressable cue={cue} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [
    styles.iconButton, { height: size, width: size, backgroundColor: bg, borderColor: tone === 'paper' ? c.line : bg },
    disabled && { opacity: 0.4 }, pressed && styles.pressed,
  ]}><Icon size={size >= 41 ? 20 : 16} color={tone === 'green' ? 'white' : c.green} strokeWidth={2.15} /></Pressable>;
}

export function Field({ label, ...props }: Omit<ComponentProps<typeof TextInput>, 'style'> & { label: string }) {
  return <View style={{ gap: 6 }}>
    <Txt weight="bold" size={13}>{label}</Txt>
    <TextInput {...props} accessibilityLabel={props.accessibilityLabel ?? label}
      placeholderTextColor={c.muted} style={[styles.input, props.multiline && { minHeight: 80, textAlignVertical: 'top', paddingTop: 12 }]} />
  </View>;
}

export function Search({ value, onChange, placeholder, icon: Icon }: {
  value: string; onChange: (text: string) => void; placeholder: string; icon: LucideIcon;
}) {
  return <View style={styles.search}>
    <Icon size={19} color={c.muted} strokeWidth={2} />
    <TextInput accessibilityLabel={placeholder} placeholder={placeholder} placeholderTextColor={c.muted}
      value={value} onChangeText={onChange} autoCorrect={false} style={styles.searchInput} />
    {!!value && <Pressable onPress={() => onChange('')} accessibilityRole="button" accessibilityLabel="Hapus pencarian" hitSlop={8}><X size={17} color={c.muted} /></Pressable>}
  </View>;
}

export function Chip({ label, active, onPress, icon: Icon }: { label: string; active?: boolean; onPress: () => void; icon?: LucideIcon }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress}
    style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && { opacity: 0.75 }]}>
    {Icon && <Icon size={14} strokeWidth={2} color={active ? 'white' : c.muted} />}
    <Txt size={12} weight="bold" color={active ? 'white' : c.muted}>{label}</Txt>
  </Pressable>;
}

export function Sheet({ title, subtitle, onClose, children, busy, footer, scroll = true }: {
  title: string; subtitle?: string; onClose: () => void; children: ReactNode; busy?: boolean; footer?: ReactNode; scroll?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const { compact } = useScreenLayout();
  const dismiss = () => { if (!busy) onClose(); };
  return <Modal transparent animationType="fade" onRequestClose={dismiss} statusBarTranslucent navigationBarTranslucent
    supportedOrientations={['portrait', 'landscape-left', 'landscape-right']}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.overlay, compact && { justifyContent: 'center', paddingHorizontal: Math.max(insets.left, insets.right, 10), paddingVertical: Math.max(insets.top, insets.bottom, 8) }]}>
      <Pressable onPress={dismiss} style={StyleSheet.absoluteFill} accessibilityLabel="Tutup dialog" />
      <View accessibilityViewIsModal style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }, compact && styles.sheetCompact]}>
        {!compact && <View style={styles.handle} />}
        <View style={[styles.sheetHeader, compact && { paddingHorizontal: 14, paddingVertical: 8 }]}>
          <View style={{ flex: 1 }}>
            <Txt size={compact ? 19 : 23} weight="heavy">{title}</Txt>
            {!!subtitle && <Txt size={13} color={c.muted} style={{ marginTop: 3 }}>{subtitle}</Txt>}
          </View>
          <IconButton icon={X} label="Tutup" size={compact ? 38 : 43} onPress={dismiss} disabled={busy} />
        </View>
        {scroll
          ? <ScrollView keyboardShouldPersistTaps="handled" style={{ flexShrink: 1, minHeight: 0 }}
            contentContainerStyle={[styles.sheetBody, compact && { paddingHorizontal: 14, gap: 8 }]} showsVerticalScrollIndicator={compact}>{children}</ScrollView>
          : <View style={styles.sheetBody}>{children}</View>}
        {footer}
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}

export function Empty({ icon: Icon, title, description }: { icon: LucideIcon; title: string; description: string }) {
  return <View style={styles.empty}>
    <View style={styles.emptyIcon}><Icon color={c.green} size={23} /></View>
    <Txt size={15} weight="heavy" style={{ textAlign: 'center' }}>{title}</Txt>
    <Txt size={13} color={c.muted} style={{ textAlign: 'center' }}>{description}</Txt>
  </View>;
}

export function ErrorText({ message }: { message: string }) {
  return message ? <View accessibilityRole="alert" style={styles.error}><Txt color="#872F25" weight="semi" size={13}>{message}</Txt></View> : null;
}

export const styles = StyleSheet.create({
  button: { minHeight: 47, borderBottomWidth: 3, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 13, paddingVertical: 8 },
  pressed: { transform: [{ translateY: 2 }], opacity: 0.87 },
  iconButton: { alignItems: 'center', justifyContent: 'center', borderRadius: 13, borderWidth: 1 },
  input: { backgroundColor: c.bg, color: c.ink, borderWidth: 1, borderColor: c.line, borderRadius: 12, minHeight: 47, paddingHorizontal: 13, fontSize: 14, fontFamily: fonts.semi },
  search: { flex: 1, minHeight: 49, backgroundColor: c.paper, borderWidth: 1, borderColor: c.line, borderRadius: 14, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', gap: 9 },
  searchInput: { color: c.ink, fontFamily: fonts.semi, flex: 1, minWidth: 0, fontSize: 13, minHeight: 45 },
  chip: { minHeight: 37, borderRadius: 11, backgroundColor: c.paper, borderWidth: 1, borderColor: c.line, alignItems: 'center', flexDirection: 'row', paddingHorizontal: 12, gap: 6 },
  chipActive: { backgroundColor: c.green, borderColor: c.green },
  overlay: { flex: 1, backgroundColor: '#14261FC0', justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { backgroundColor: c.paper, width: '100%', maxWidth: 560, maxHeight: '92%', borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  sheetCompact: { maxHeight: '100%', borderRadius: 19, paddingBottom: 8 },
  handle: { width: 34, height: 4, borderRadius: 2, backgroundColor: c.edge, alignSelf: 'center', marginTop: 9 },
  sheetHeader: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingHorizontal: 21, paddingTop: 13, paddingBottom: 16 },
  sheetBody: { paddingHorizontal: 21, paddingBottom: 8, gap: 14 },
  empty: { minHeight: 145, backgroundColor: c.paper, borderWidth: 1, borderColor: c.line, borderRadius: 19, alignItems: 'center', justifyContent: 'center', gap: 6, padding: 20 },
  emptyIcon: { width: 43, height: 43, borderRadius: 14, backgroundColor: c.mint, alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
  error: { borderRadius: 11, backgroundColor: '#FAE9E5', padding: 11 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 9 },
  card: { backgroundColor: c.paper, borderWidth: 1, borderColor: c.line, borderBottomColor: c.edge, borderBottomWidth: 3, borderRadius: 17 },
});
