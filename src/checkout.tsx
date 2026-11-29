import { ActionPressable as Pressable, useSound } from './feedback';
import { useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import { ArrowLeft, ArrowRight, Banknote, BookOpen, Check, Minus, Plus, QrCode, ShoppingBasket, Trash2 } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import { checkout, debtFor, integer, money, sumLines, type Cart, type Line, type Method, type Sale, type Store } from './domain';
import { hashPin, messageOf, type Commit } from './storage';
import { CreditCard } from './credit-card';
import { Button, c, Chip, Empty, ErrorText, Field, IconButton, Sheet, styles as ui, Txt, useScreenLayout } from './ui';

const methods = [{ label: 'Tunai', icon: Banknote }, { label: 'QRIS', icon: QrCode }, { label: 'Kasbon', icon: BookOpen }] as const;

export function CartContents({ lines, products, change, compact }: {
  lines: Line[]; products: Store['products']; change: (id: string, shift: number) => void; compact?: boolean;
}) {
  return lines.length ? <View style={{ gap: compact ? 5 : 9 }}>
    {lines.map(line => <View key={line.productId} style={[styles.line, compact && styles.compactLine]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt weight="bold" size={13}>{line.name}</Txt>
        <Txt size={compact ? 11 : 12} color={c.muted}>{compact && line.qty > 1 ? money(line.price) + ' × ' + line.qty + ' · ' : ''}{money(line.price * line.qty)}</Txt>
      </View>
      <View style={[ui.row, { gap: 6 }]}>
        <IconButton icon={line.qty === 1 ? Trash2 : Minus} label={'Kurangi ' + line.name} size={36} onPress={() => change(line.productId, -1)} />
        <Txt weight="heavy" size={13} style={{ minWidth: 18, textAlign: 'center' }}>{line.qty}</Txt>
        <IconButton icon={Plus} label={'Tambah jumlah ' + line.name} size={36} onPress={() => change(line.productId, 1)} tone="mint" cue="add"
          disabled={line.qty >= (products.find(product => product.id === line.productId)?.stock ?? 0)} />
      </View>
    </View>)}
  </View> : compact ? <View style={styles.compactEmpty}><ShoppingBasket size={19} color={c.green} />
    <Txt size={12} weight="bold" color={c.muted}>Ketuk barang di katalog.</Txt>
  </View> : <Empty icon={ShoppingBasket} title="Keranjang kosong" description="Ketuk produk di katalog untuk menambahkannya." />;
}

export function CartSheet({ lines, store, change, close, next }: {
  lines: Line[]; store: Store; change: (id: string, shift: number) => void; close: () => void; next: () => void;
}) {
  const count = lines.reduce((sum, line) => sum + line.qty, 0);
  return <Sheet title="Keranjang" subtitle={count + ' barang dipilih'} onClose={close}>
    <CartContents lines={lines} products={store.products} change={change} />
    <View style={styles.total}><Txt weight="bold" size={13}>Total belanja</Txt><Txt weight="heavy" size={24} color={c.green}>{money(sumLines(lines))}</Txt></View>
    <Button label="Lanjut pembayaran" icon={ArrowRight} disabled={!count} onPress={next} />
  </Sheet>;
}

export function QrisCheck({ value, onChange }: { value: boolean; onChange: () => void }) {
  return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: value }} onPress={onChange} style={[styles.line, { alignItems: 'center' }]}>
    <View style={[styles.check, value && { backgroundColor: c.green, borderColor: c.green }]}>
      {value && <Check size={15} color="white" strokeWidth={2.5} />}
    </View>
    <Txt size={13} weight="semi" style={{ flex: 1 }}>Pembayaran sudah masuk di aplikasi QRIS toko.</Txt>
  </Pressable>;
}

export function SignatureInk({ paths, color = c.green }: { paths: string[]; color?: string }) {
  return <Svg width="100%" height="100%" viewBox="0 0 320 100">
    {paths.map((path, index) => <Path key={index} d={path} fill="none" stroke={color} strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round" />)}
  </Svg>;
}

function SignaturePad({ paths, setPaths }: { paths: string[]; setPaths: (paths: string[]) => void }) {
  const box = useRef({ width: 320, height: 100 });
  const strokes = useRef<string[]>(paths);
  const move = (x: number, y: number) => {
    const scale = Math.min(box.current.width / 320, box.current.height / 100);
    const offsetX = (box.current.width - 320 * scale) / 2;
    const offsetY = (box.current.height - 100 * scale) / 2;
    return Math.round(Math.max(0, Math.min(320, (x - offsetX) / scale))) + ' ' +
      Math.round(Math.max(0, Math.min(100, (y - offsetY) / scale)));
  };
  const responder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: ({ nativeEvent }) => {
      if (strokes.current.length >= 35) return;
      strokes.current = [...strokes.current, 'M ' + move(nativeEvent.locationX, nativeEvent.locationY)];
    },
    onPanResponderMove: ({ nativeEvent }) => {
      const latest = strokes.current.at(-1);
      if (!latest || latest.length >= 2800) return;
      strokes.current = [...strokes.current.slice(0, -1), latest + ' L ' + move(nativeEvent.locationX, nativeEvent.locationY)];
      setPaths(strokes.current);
    },
    onPanResponderRelease: () => { strokes.current = strokes.current.filter(path => path.includes(' L ')); },
  })).current;
  return <View style={{ gap: 6 }}>
    <View style={ui.between}><Txt size={13} weight="bold">Tanda tangan opsional</Txt>
      <Pressable accessibilityRole="button" onPress={() => { strokes.current = []; setPaths([]); }}>
        <Txt size={12} weight="bold" color={c.green}>Hapus tanda tangan</Txt>
      </Pressable>
    </View>
    <View {...responder.panHandlers} onLayout={event => { box.current = event.nativeEvent.layout; }} style={styles.signature}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {paths.length ? <SignatureInk paths={paths} /> : <View style={styles.signatureHint}><Txt size={12} color={c.muted}>Tanda tangan di sini</Txt></View>}
      </View>
    </View>
  </View>;
}

export function CheckoutSheet({ store, lines, cart, commit, done, close, back }: {
  store: Store; lines: Line[]; cart: Cart; commit: Commit; done: (sale: Sale) => void; close: () => void; back: () => void;
}) {
  const { compact } = useScreenLayout();
  const play = useSound();
  const [method, setMethod] = useState<Method>('Tunai');
  const [cash, setCash] = useState('');
  const [qris, setQris] = useState(false);
  const [customerId, setCustomer] = useState('');
  const [customerQuery, setCustomerQuery] = useState('');
  const [pin, setPin] = useState('');
  const [dueDate, setDue] = useState('');
  const [note, setNote] = useState('');
  const [paths, setPaths] = useState<string[]>([]);
  const [showSignature, setShowSignature] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const locked = useRef(false);
  const total = sumLines(lines);
  const customer = store.customers.find(item => item.id === customerId);
  const matching = store.customers.filter(item => item.name.toLowerCase().includes(customerQuery.trim().toLowerCase()));
  const selectMethod = (next: Method) => {
    if (method === next) return;
    setMethod(next);
    setCash('');
    setError('');
    setQris(false);
  };
  async function confirm() {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      const amount = method === 'QRIS' || (method === 'Kasbon' && !cash) ? 0 :
        integer(cash, method === 'Kasbon' ? 'Uang muka' : 'Uang diterima');
      if (method === 'Kasbon' && !customer) throw new Error('Pilih pelanggan kasbon.');
      const pinHash = method === 'Kasbon' && customer && /^\d{4}$/.test(pin) ? await hashPin(customer.id, pin) : undefined;
      const sale = await commit(current => {
        const result = checkout(current, {
          cart, method, cash: amount, qrisConfirmed: qris, customerId, pinHash,
          dueDate: dueDate.trim(), note, signature: paths.filter(path => path.includes(' L ')),
        });
        if (total !== result.sale.total) throw new Error('Harga produk berubah. Buka ulang aplikasi untuk melihat harga terbaru.');
        return { store: result.store, result: result.sale };
      });
      done(sale);
    } catch (failure) {
      setError(messageOf(failure));
      play('warning');
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  const actions = <>
    <Button label={busy ? 'Menyimpan…' : method === 'Kasbon' ? 'Verifikasi dan simpan kasbon' : 'Simpan transaksi'} icon={Check}
      onPress={() => void confirm()} disabled={busy || (method === 'Kasbon' && !customer) || (method === 'QRIS' && !qris)}
      style={compact ? { flex: 1 } : undefined} />
    <Button label="Kembali ke keranjang" tone="light" icon={ArrowLeft} onPress={back} disabled={busy}
      style={compact ? { flex: 1 } : undefined} />
  </>;
  return <Sheet title="Pembayaran" subtitle={compact ? 'Total belanja ' + money(total) : 'Pilih cara bayar untuk transaksi ini.'}
    onClose={close} busy={busy} footer={compact && <View style={styles.inlineActions}>{actions}</View>}>
    {!compact && <View style={styles.total}><Txt weight="bold" size={13}>Total belanja</Txt><Txt weight="heavy" size={24} color={c.green}>{money(total)}</Txt></View>}
    <View style={[ui.row, { gap: 7, flexWrap: 'wrap' }]}>
      {methods.map(item => <Chip key={item.label} icon={item.icon} label={item.label} active={method === item.label} onPress={() => selectMethod(item.label)} />)}
    </View>
    {method === 'Tunai' && <>
      <Field label="Uang diterima (Rp)" inputMode="numeric" value={cash} onChangeText={value => setCash(value.replace(/\D/g, ''))} placeholder="0" maxLength={10} />
      <View style={[ui.row, { flexWrap: 'wrap', gap: 7 }]}>
        <Chip label="Uang pas" onPress={() => setCash(String(total))} />
        {[10000, 20000, 50000, 100000].filter(amount => amount > total).slice(0, 2)
          .map(amount => <Chip key={amount} label={money(amount)} onPress={() => setCash(String(amount))} />)}
      </View>
      <View style={[styles.total, { paddingVertical: 10 }]}>
        <Txt size={13} weight="bold">{Number(cash) < total && cash ? 'Kekurangan' : 'Kembalian'}</Txt>
        <Txt size={17} weight="heavy" color={c.green}>{money(cash ? Math.abs(Number(cash) - total) : 0)}</Txt>
      </View>
    </>}
    {method === 'QRIS' && <>
      <Txt size={13} color={c.muted}>Minta pelanggan memindai QRIS toko lalu periksa dana yang diterima.</Txt>
      <QrisCheck value={qris} onChange={() => setQris(!qris)} />
    </>}
    {method === 'Kasbon' && <>
      <CreditCard customer={customer?.name} balance={Math.max(total - Number(cash), 0)}
        available={customer ? customer.limit - debtFor(store, customer.id) : undefined} />
      {!store.customers.length && <Txt size={13} color={c.muted}>Tambahkan pelanggan dari tab Kasbon terlebih dahulu.</Txt>}
      {!!store.customers.length && !customer && <Field label="Cari pelanggan" value={customerQuery} onChangeText={setCustomerQuery} placeholder="Nama pelanggan" />}
      {!customer && matching.map(item => <Pressable key={item.id} accessibilityRole="button" onPress={() => { setCustomer(item.id); setPin(''); setPaths([]); setError(''); }} style={styles.line}>
        <Txt size={13} weight="bold" style={{ flex: 1 }}>{item.name}</Txt>
        <Txt size={11} color={c.muted}>Sisa limit {money(item.limit - debtFor(store, item.id))}</Txt>
      </Pressable>)}
      {customer && <>
        <View style={styles.line}>
          <View style={{ flex: 1 }}><Txt weight="heavy">{customer.name}</Txt>
            <Txt size={11} color={c.muted}>Sisa limit {money(customer.limit - debtFor(store, customer.id))}</Txt></View>
          <Button label="Ganti" tone="light" onPress={() => setCustomer('')} style={{ minHeight: 36 }} />
        </View>
        {store.demo && /^c[1-3]$/.test(customer.id) && <Txt size={12} color={c.muted}>PIN awal pelanggan contoh 1234.</Txt>}
        <Field label="PIN pelanggan" secureTextEntry keyboardType="number-pad" maxLength={4}
          value={pin} onChangeText={value => setPin(value.replace(/\D/g, ''))} placeholder="4 digit" />
        <Field label="Uang muka (Rp)" inputMode="numeric" value={cash} onChangeText={value => setCash(value.replace(/\D/g, ''))} placeholder="Opsional" maxLength={10} />
        <View style={[styles.total, { paddingVertical: 10 }]}><Txt size={13} weight="bold">Piutang baru</Txt>
          <Txt size={17} weight="heavy" color={c.orange}>{money(Math.max(total - Number(cash), 0))}</Txt></View>
        <Field label="Jatuh tempo" value={dueDate} onChangeText={setDue} maxLength={10} placeholder="Opsional · TTTT-BB-HH" />
        <Field label="Catatan" value={note} onChangeText={setNote} maxLength={200} placeholder="Opsional" />
        {showSignature ? <SignaturePad paths={paths} setPaths={setPaths} />
          : <Button label="Tambah tanda tangan" tone="light" onPress={() => setShowSignature(true)} />}
      </>}
    </>}
    <ErrorText message={error} />
    {!compact && actions}
  </Sheet>;
}

const styles = StyleSheet.create({
  line: { borderWidth: 1, borderColor: c.line, borderRadius: 13, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 9 },
  compactLine: { paddingVertical: 4, paddingHorizontal: 6, gap: 4, borderRadius: 10 },
  compactEmpty: { padding: 8, backgroundColor: c.bg, borderRadius: 11, flexDirection: 'row', alignItems: 'center', gap: 6 },
  inlineActions: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingTop: 6 },
  total: { backgroundColor: c.mint, borderRadius: 14, padding: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 7 },
  check: { width: 23, height: 23, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.green, borderRadius: 6 },
  signature: { height: 105, borderWidth: 1, borderStyle: 'dashed', borderColor: c.muted, borderRadius: 13, overflow: 'hidden', backgroundColor: c.bg },
  signatureHint: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
