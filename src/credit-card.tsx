import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BookOpen, LockKeyhole, RotateCw, ShieldCheck } from 'lucide-react-native';
import { ActionPressable, useReducedMotion } from './feedback';
import { money } from './domain';
import { c, styles as ui, Txt } from './ui';

export function CreditCard({ customer, balance, available }: { customer?: string; balance: number; available?: number }) {
  const [reversed, setReversed] = useState(false);
  const progress = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) {
      progress.setValue(reversed ? 1 : 0);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: reversed ? 1 : 0, duration: 440, easing: Easing.inOut(Easing.cubic), useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [progress, reversed, reduced]);

  const frontStyle = {
    opacity: progress.interpolate({ inputRange: [0, 0.495, 0.5, 1], outputRange: [1, 1, 0, 0] }),
    transform: [{ perspective: 760 }, { rotateY: progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-180deg'] }) }],
  };
  const backStyle = {
    opacity: progress.interpolate({ inputRange: [0, 0.5, 0.505, 1], outputRange: [0, 0, 1, 1] }),
    transform: [{ perspective: 760 }, { rotateY: progress.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '0deg'] }) }],
  };

  return <ActionPressable accessibilityRole="button"
    accessibilityLabel={reversed ? 'Lihat segel kasbon' : 'Balik kartu untuk melihat ringkasan kasbon'}
    onPress={() => setReversed(value => !value)} style={styles.body}>
    <Animated.View style={[styles.face, frontStyle]} importantForAccessibility={reversed ? 'no-hide-descendants' : 'auto'}>
      <LinearGradient colors={['#6B3D2B', '#9B5E41', '#BE845F']} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={[styles.paint, styles.front]}>
        <View style={styles.ring} />
        <View style={ui.between}>
          <View style={styles.medallion}><LockKeyhole size={17} color="#F8E8D8" strokeWidth={2} /></View>
          <RotateCw size={16} color="#F6DFCB" />
        </View>
        <Txt color="white" size={15} weight="heavy">Segel kasbon</Txt>
        <Txt size={12} color="#FFF0E5">Minta pelanggan memasukkan PIN mereka.</Txt>
      </LinearGradient>
    </Animated.View>
    <Animated.View style={[styles.face, backStyle]} importantForAccessibility={reversed ? 'auto' : 'no-hide-descendants'}>
      <LinearGradient colors={['#173E31', '#285641', '#498164']} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={[styles.paint, styles.back]}>
        <View style={ui.between}><BookOpen size={17} color="#DFEDDB" /><ShieldCheck size={17} color="#DFEDDB" /></View>
        <Txt color="#FFFFFF" size={14} weight="heavy" lines={1}>{customer || 'Pilih pelanggan kasbon'}</Txt>
        <View style={[ui.between, { flexWrap: 'wrap', gap: 3 }]}>
          <Txt color="#E9F4E6" size={11}>Piutang baru {money(balance)}</Txt>
          {available !== undefined && <Txt color="#E9F4E6" size={11}>Sisa limit {money(available)}</Txt>}
        </View>
      </LinearGradient>
    </Animated.View>
  </ActionPressable>;
}

const styles = StyleSheet.create({
  body: { height: 112, marginBottom: 2 },
  face: { ...StyleSheet.absoluteFill, backfaceVisibility: 'hidden' },
  paint: { flex: 1, padding: 11, gap: 4, borderRadius: 16, overflow: 'hidden', borderBottomWidth: 4 },
  front: { borderBottomColor: '#593521' },
  back: { borderBottomColor: c.greenDark, paddingTop: 14, gap: 6 },
  medallion: { borderRadius: 9, backgroundColor: '#FBEAD838', width: 29, height: 29, justifyContent: 'center', alignItems: 'center' },
  ring: { position: 'absolute', height: 150, width: 150, borderWidth: 1, borderColor: '#FBEAD835', right: -22, top: -52, borderRadius: 75 },
});
