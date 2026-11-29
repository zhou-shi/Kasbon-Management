import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { CameraView, type CameraType, useCameraPermissions } from 'expo-camera';
import { Camera, SwitchCamera, ScanLine } from 'lucide-react-native';
import type { Product } from './domain';
import { useReducedMotion, useSound } from './feedback';
import { Button, c, ErrorText, Field, Sheet, Txt, useScreenLayout } from './ui';

const formats = { barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'itf14', 'qr'] } as const;

function ScanGuide() {
  const beam = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) {
      beam.setValue(0);
      return;
    }
    const motion = Animated.loop(Animated.sequence([
      Animated.timing(beam, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(beam, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    motion.start();
    return () => motion.stop();
  }, [beam, reduced]);

  return <View pointerEvents="none" style={styles.overlay}>
    <View style={styles.target}>
      <View style={[styles.corner, styles.topLeft]} /><View style={[styles.corner, styles.topRight]} />
      <View style={[styles.corner, styles.bottomLeft]} /><View style={[styles.corner, styles.bottomRight]} />
      <Animated.View style={[styles.beam, { transform: [{ translateY: reduced ? 0 : beam.interpolate({ inputRange: [0, 1], outputRange: [-21, 21] }) }] }]} />
    </View>
  </View>;
}

export function ScannerSheet({ products, close, add, facing, changeFacing }: {
  products: Product[]; close: () => void; add: (product: Product) => boolean;
  facing: CameraType; changeFacing: (facing: CameraType) => void;
}) {
  const { compact } = useScreenLayout();
  const play = useSound();
  const [permission, requestPermission] = useCameraPermissions();
  const [active, setActive] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const blockScan = useRef(false);
  const lensName = facing === 'front' ? 'Kamera depan' : 'Kamera belakang';
  function fail(message: string) {
    setError(message);
    play('warning');
  }
  function lookup(value: string) {
    const search = value.trim();
    const product = search && products.find(item => item.barcode === search ||
      (/^0?\d{12}$/.test(search) && /^0?\d{12}$/.test(item.barcode) && search.padStart(13, '0') === item.barcode.padStart(13, '0')));
    if (!product) {
      fail(search ? 'Belum ada produk dengan barcode tersebut.' : 'Masukkan barcode barang.');
      return;
    }
    if (add(product)) {
      play('scan');
      close();
    } else fail('Stok yang tersedia sudah ada di keranjang atau habis.');
  }
  async function start() {
    setError('');
    try {
      const result = permission?.granted ? permission : await requestPermission();
      if (result.granted) {
        blockScan.current = false;
        setActive(true);
      } else fail('Izin kamera belum diberikan. Barcode dapat diketik di bawah.');
    } catch { fail('Kamera tidak dapat dibuka. Gunakan input barcode.'); }
  }
  function switchCamera() {
    setError('');
    changeFacing(facing === 'front' ? 'back' : 'front');
  }

  return <Sheet title="Pindai barcode" subtitle="Cari dan tambahkan barang ke keranjang." onClose={close}>
    <View style={[styles.layout, compact && styles.landscape]}>
      <View style={[styles.controls, compact && styles.column]}>
        <View collapsable={false} style={[styles.camera, compact && styles.cameraCompact]} accessibilityLabel={'Pratinjau ' + lensName.toLowerCase()}>
          {active ? <>
            <CameraView style={StyleSheet.absoluteFill} facing={facing} mirror={facing === 'front'}
              barcodeScannerSettings={{ barcodeTypes: [...formats.barcodeTypes] }}
              onMountError={() => { setActive(false); fail('Kamera tidak dapat dibuka. Coba ganti kamera atau ketik barcode.'); }}
              onBarcodeScanned={({ data }) => {
                if (blockScan.current) return;
                blockScan.current = true;
                setActive(false);
                setCode(data);
                lookup(data);
              }} />
            <ScanGuide />
          </> : <View style={styles.idle}>
            <Camera size={29} color="#C4DFCB" />
            <Txt size={12} weight="bold" color="#E6F3E8">{lensName}</Txt>
          </View>}
          {active && <View style={styles.lens} pointerEvents="none"><Txt size={10} color="#FFFFFF" weight="bold">{lensName}</Txt></View>}
        </View>
        <View style={styles.cameraButtons}>
          <Button label={active ? 'Matikan kamera' : 'Buka kamera'} icon={Camera} tone={active ? 'light' : 'green'}
            onPress={() => active ? setActive(false) : void start()} style={{ flex: 1 }} />
          <Button label="Ganti kamera" icon={SwitchCamera} tone="light" onPress={switchCamera} style={{ flex: 1 }} />
        </View>
      </View>
      <View style={[styles.controls, compact && styles.column]}>
        {active && <Txt size={12} color={c.muted}>Arahkan barcode ke bingkai. Pemindaian berhenti setelah kode terbaca.</Txt>}
        <Field label="Barcode barang" value={code} onChangeText={setCode} onSubmitEditing={() => lookup(code)} autoCapitalize="none"
          autoCorrect={false} maxLength={64} placeholder="Ketik barcode" />
        <ErrorText message={error} />
        <Button label="Tambah dari barcode" icon={ScanLine} onPress={() => lookup(code)} />
      </View>
    </View>
  </Sheet>;
}

const styles = StyleSheet.create({
  layout: { gap: 12 },
  landscape: { flexDirection: 'row', alignItems: 'flex-start' },
  column: { flex: 1, minWidth: 0 },
  controls: { gap: 9 },
  cameraButtons: { flexDirection: 'row', gap: 6 },
  camera: { overflow: 'hidden', height: 205, borderRadius: 15, backgroundColor: '#17372B' },
  cameraCompact: { height: 132 },
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  idle: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 8 },
  lens: { position: 'absolute', top: 7, left: 7, borderRadius: 7, backgroundColor: '#16231CCC', paddingHorizontal: 7, paddingVertical: 3 },
  target: { width: 142, height: 73, justifyContent: 'center' },
  corner: { position: 'absolute', width: 19, height: 19, borderColor: '#DDFFE3' },
  topLeft: { top: 0, left: 0, borderLeftWidth: 3, borderTopWidth: 3, borderTopLeftRadius: 8 },
  topRight: { top: 0, right: 0, borderRightWidth: 3, borderTopWidth: 3, borderTopRightRadius: 8 },
  bottomLeft: { bottom: 0, left: 0, borderLeftWidth: 3, borderBottomWidth: 3, borderBottomLeftRadius: 8 },
  bottomRight: { bottom: 0, right: 0, borderRightWidth: 3, borderBottomWidth: 3, borderBottomRightRadius: 8 },
  beam: { height: 2, marginHorizontal: 8, borderRadius: 1, backgroundColor: '#8AF3A0', opacity: .9 },
});
