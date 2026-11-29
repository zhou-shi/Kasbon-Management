import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Share, StyleSheet, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Print from 'expo-print';
import { Check, Copy, MessageCircle, Printer, Share2 } from 'lucide-react-native';
import { receiptMoney, type PaperWidth, type Profile } from './domain';
import { ActionPressable, useReducedMotion } from './feedback';
import { describeReceipt, isSale, receiptHtml, receiptText, defaultReceiptFooter, type Receipt } from './receipt-format';
import { SignatureInk } from './checkout';
import { Button, c, ErrorText, IconButton, Sheet, styles as ui, Txt } from './ui';
import { openWhatsApp } from './whatsapp';

async function printReceipt(html: string, width: PaperWidth) {
  if (Platform.OS !== 'web') {
    await Print.printAsync({ html, width: Math.round(width * 72 / 25.4), height: 780 });
    return;
  }
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;border:0';
  frame.title = 'Struk cetak';
  frame.srcdoc = html;
  await new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => { frame.remove(); reject(new Error()); }, 5000);
    frame.onload = () => {
      window.clearTimeout(timeout);
      try {
        if (!frame.contentWindow) throw new Error();
        frame.contentWindow.addEventListener('afterprint', () => frame.remove(), { once: true });
        frame.contentWindow.print();
        resolve();
      } catch (error) {
        frame.remove();
        reject(error);
      }
    };
    document.body.append(frame);
  });
}

const mono = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

function TicketRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return <View style={styles.columnRow}>
    <Txt size={12} color={strong ? c.ink : c.muted} style={{ flex: 1, fontFamily: mono, fontWeight: strong ? '700' : '400' }}>{label}</Txt>
    <Txt size={12} style={{ maxWidth: '60%', textAlign: 'right', fontFamily: mono, fontWeight: strong ? '700' : '400' }}>{value}</Txt>
  </View>;
}

export function ReceiptSheet({ receipt, profile, phone, close }: {
  receipt: Receipt; profile: Profile; phone?: string; close: () => void;
}) {
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const reduced = useReducedMotion();
  const feed = useRef(new Animated.Value(0)).current;
  const paperWidth = profile.paperWidth ?? 58;
  const snapshot = receipt.profile ?? profile;
  const data = describeReceipt(receipt, snapshot);
  const sale = isSale(receipt) ? receipt : undefined;

  useEffect(() => {
    if (reduced) {
      feed.setValue(1);
      return;
    }
    const animation = Animated.timing(feed, { toValue: 1, duration: 470, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [feed, reduced]);

  async function copy() {
    setError('');
    try {
      if (!(await Clipboard.setStringAsync(receiptText(receipt, snapshot)))) throw new Error();
      setCopied(true);
    } catch { setError('Teks struk tidak dapat disalin.'); }
  }
  async function send() {
    setError('');
    try { await openWhatsApp(receiptText(receipt, snapshot), phone); }
    catch { setError('WhatsApp tidak dapat dibuka. Struk dapat disalin untuk dibagikan.'); }
  }
  async function share() {
    setError('');
    try { await Share.share({ title: receipt.number, message: receiptText(receipt, snapshot) }); }
    catch { setError('Struk tidak dapat dibagikan.'); }
  }
  async function print() {
    setError('');
    try { await printReceipt(receiptHtml(receipt, snapshot, paperWidth), paperWidth); }
    catch { setError('Pencetakan tidak dapat dibuka pada perangkat ini.'); }
  }
  const actions = <View style={styles.actions}>
    <ErrorText message={error} />
    <View style={ui.row}>
      <Button label="Cetak struk" icon={Printer} onPress={() => void print()} style={{ flex: 1 }} />
      <Button label="WhatsApp" icon={MessageCircle} tone="light" onPress={() => void send()} style={{ flex: 1 }} />
      <IconButton icon={copied ? Check : Copy} label={copied ? 'Teks struk disalin' : 'Salin teks struk'} onPress={() => void copy()} />
    </View>
    {Platform.OS !== 'web' && <ActionPressable accessibilityRole="button" style={styles.share} onPress={() => void share()}>
      <Share2 size={15} color={c.green} /><Txt size={12} color={c.green} weight="bold">Bagikan ke aplikasi lain</Txt>
    </ActionPressable>}
    {copied && <Txt size={11} color={c.green} style={{ textAlign: 'right' }}>Teks struk disalin.</Txt>}
  </View>;

  return <Sheet title={sale ? 'Struk transaksi' : 'Bukti pembayaran'} onClose={close} footer={actions}>
    <View style={[styles.terminal, { maxWidth: paperWidth === 58 ? 425 : 485 }]} accessibilityLabel="Pratinjau struk thermal">
      <View style={styles.printer}>
        <View style={styles.indicator} />
        <Txt size={11} weight="bold" color="#EAEEE9">STRUK THERMAL {paperWidth} MM</Txt>
      </View>
      <View style={styles.printerSlot} />
      <View style={styles.paperWell}>
        <Animated.View style={[styles.paper, {
          opacity: feed.interpolate({ inputRange: [0, 0.14, 1], outputRange: [0.2, 1, 1] }),
          transform: [
            { perspective: 680 },
            { translateY: feed.interpolate({ inputRange: [0, 1], outputRange: [-38, 0] }) },
            { rotateX: feed.interpolate({ inputRange: [0, 1], outputRange: ['-17deg', '0deg'] }) },
          ],
        }]}>
          <View style={styles.center}>
            <Txt size={17} style={[styles.monoCenter, { fontWeight: '700' }]}>{snapshot.name.toUpperCase()}</Txt>
            {!!snapshot.address && <Txt size={11} color={c.muted} style={styles.monoCenter}>{snapshot.address}</Txt>}
            {!!snapshot.phone && <Txt size={11} color={c.muted} style={styles.monoCenter}>Telp/WA {snapshot.phone}</Txt>}
          </View>
          <View style={styles.divider} />
          {data.meta.map(row => <TicketRow key={row.label} {...row} />)}
          {!!data.lines.length && <View style={styles.section}>
            {data.lines.map(line => <View key={line.productId} style={{ gap: 2 }}>
              <Txt size={12} style={{ fontFamily: mono, fontWeight: '700' }}>{line.name}</Txt>
              <TicketRow label={line.qty + ' × ' + receiptMoney(line.price)} value={receiptMoney(line.qty * line.price)} />
            </View>)}
          </View>}
          <View style={styles.section}>{data.totals.map(row => <TicketRow key={row.label} {...row} />)}</View>
          <View style={[styles.section, styles.center]}>
            <View style={styles.stamp}><Txt size={10} color={c.green} style={[styles.monoCenter, { fontWeight: '700' }]}>{data.status}</Txt></View>
            {!!sale?.note && <Txt size={11} style={styles.monoCenter} color={c.muted}>{sale.note}</Txt>}
            {!!sale?.signature?.length && <View style={{ height: 52, width: 170 }}><SignatureInk paths={sale.signature} /></View>}
            <Txt size={11} style={styles.monoCenter} color={c.muted}>{snapshot.receiptFooter ?? defaultReceiptFooter}</Txt>
          </View>
        </Animated.View>
      </View>
    </View>
  </Sheet>;
}

const styles = StyleSheet.create({
  terminal: { width: '100%', alignSelf: 'center' },
  printer: { borderTopLeftRadius: 13, borderTopRightRadius: 13, backgroundColor: '#25312C', borderBottomWidth: 5, borderBottomColor: '#121D17',
    flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 41, paddingHorizontal: 12 },
  indicator: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#76CF8B' },
  printerSlot: { position: 'absolute', top: 34, height: 6, left: 10, right: 10, zIndex: 1, borderRadius: 4, backgroundColor: '#0F1512' },
  paperWell: { overflow: 'hidden', marginHorizontal: 9, paddingHorizontal: 2 },
  paper: { backgroundColor: '#FFFEFA', borderWidth: 1, borderTopWidth: 0, borderColor: c.edge, borderBottomWidth: 3,
    borderBottomColor: '#CFCBC0', paddingHorizontal: 13, paddingVertical: 12, gap: 4 },
  center: { alignItems: 'center', gap: 3 },
  monoCenter: { fontFamily: mono, textAlign: 'center' },
  columnRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  divider: { borderTopWidth: 1, borderStyle: 'dashed', borderColor: '#B8BBB2', marginTop: 5, marginBottom: 3 },
  section: { borderTopWidth: 1, borderStyle: 'dashed', borderColor: '#B8BBB2', marginTop: 3, paddingTop: 7, gap: 5 },
  stamp: { borderWidth: 1, borderColor: '#CFDAD0', backgroundColor: c.mint, borderRadius: 5, paddingHorizontal: 7, paddingVertical: 2 },
  actions: { gap: 5, paddingHorizontal: 15, paddingTop: 7 },
  share: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: 9 },
});
