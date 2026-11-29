import { ActionPressable as Pressable, SoundProvider, useSound } from './src/feedback';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import type { CameraType } from 'expo-camera';
import { lockAsync, OrientationLock, unlockAsync } from 'expo-screen-orientation';
import { useFonts } from 'expo-font';
import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';
import { ArrowRight, BookOpen, Boxes, Check, ReceiptText, RotateCw, Settings, ShoppingBasket, Store as StoreIcon } from 'lucide-react-native';
import { cartLines, money, sumLines, type Cart, type Product, type Store } from './src/domain';
import { CashierScreen, CartCall, HistoryScreen, LedgerScreen, StockScreen } from './src/screens';
import { CartContents, CartSheet, CheckoutSheet } from './src/checkout';
import { BillSheet, CustomerDetails, CustomerSheet, PaymentSheet, ProductSheet, SettingsSheet } from './src/forms';
import { ScannerSheet } from './src/scanner';
import { ReceiptSheet } from './src/receipt';
import { useStore, type Commit } from './src/storage';
import { Button, c, ErrorText, IconButton, styles as ui, Txt, useScreenLayout } from './src/ui';

const tabs = [
  { id: 'cashier', label: 'Kasir', icon: ShoppingBasket },
  { id: 'ledger', label: 'Kasbon', icon: BookOpen },
  { id: 'history', label: 'Riwayat', icon: ReceiptText },
  { id: 'stock', label: 'Stok', icon: Boxes },
] as const;
type Tab = typeof tabs[number]['id'];
type Dialog =
  | { type: 'cart' | 'checkout' | 'scanner' | 'settings' }
  | { type: 'receipt'; id: string }
  | { type: 'product' | 'customer-form'; id?: string }
  | { type: 'customer' | 'debt-pay' | 'bill'; id: string };

function Navigation({ current, change, inline, compact }: {
  current: Tab; change: (tab: Tab) => void; inline?: boolean; compact?: boolean;
}) {
  return <View accessibilityRole="tablist" style={[styles.tabs, inline && styles.inlineTabs, compact && styles.compactTabs]}>
    {tabs.map(({ id, label, icon: Icon }) => {
      const selected = current === id;
      return <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected }} onPress={() => change(id)}
        style={[styles.tab, inline ? styles.inlineTab : styles.bottomTab, compact && styles.compactTab, inline && selected && { backgroundColor: c.mint }]}>
        <View style={[styles.tabIcon, inline && { minWidth: compact ? 18 : 24 }, selected && !inline && { backgroundColor: c.mint }]}>
          <Icon size={inline ? 18 : 21} color={selected ? c.green : c.muted} strokeWidth={selected ? 2.4 : 1.9} />
        </View>
        <Txt lines={1} size={compact ? 10 : inline ? 13 : 10} color={selected ? c.green : c.muted} weight={selected ? 'heavy' : 'bold'}>{label}</Txt>
      </Pressable>;
    })}
  </View>;
}

function Workspace({ store, commit }: { store: Store; commit: Commit }) {
  const play = useSound();
  const { width, landscape, compact: shortLandscape } = useScreenLayout();
  const insets = useSafeAreaInsets();
  const usableWidth = width - insets.left - insets.right;
  const compact = shortLandscape && usableWidth >= 500;
  const inlineNav = compact || usableWidth >= 920;
  const contentWide = !compact && usableWidth >= 1040;
  const cartWidth = compact ? Math.min(315, Math.max(206, Math.round(usableWidth * 0.35))) : 316;
  const twoColumns = usableWidth - cartWidth - 34 >= 390;
  const [tab, setTab] = useState<Tab>('cashier');
  const [dialog, setDialog] = useState<Dialog>();
  const [onlyLow, setOnlyLow] = useState(false);
  const [cart, setCart] = useState<Cart>({});
  const cartRef = useRef<Cart>({});
  const [toast, setToast] = useState('');
  const [cameraFacing, setCameraFacing] = useState<CameraType>('back');
  const [orientationLocked, setOrientationLocked] = useState(false);
  const rotating = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); }, [compact]);
  const tell = (message: string) => {
    clearTimeout(timer.current);
    setToast(message);
    timer.current = setTimeout(() => setToast(''), 2400);
  };
  async function rotate() {
    if (rotating.current) return;
    rotating.current = true;
    try {
      if (orientationLocked) await unlockAsync();
      else await lockAsync(landscape ? OrientationLock.PORTRAIT_UP : OrientationLock.LANDSCAPE);
      setOrientationLocked(!orientationLocked);
      if (orientationLocked) tell('Rotasi otomatis mengikuti setelan ponsel');
    } catch {
      tell('Orientasi tidak bisa diubah dari aplikasi');
    } finally {
      rotating.current = false;
    }
  }
  const setQuantities = (next: Cart) => { cartRef.current = next; setCart(next); };
  function change(id: string, shift: number) {
    const next = { ...cartRef.current };
    const quantity = (next[id] ?? 0) + shift;
    const product = store.products.find(item => item.id === id);
    if (!product || (shift > 0 && quantity > product.stock)) return false;
    if (quantity <= 0) delete next[id];
    else next[id] = quantity;
    setQuantities(next);
    return true;
  }
  const goto = (next: Tab) => {
    setTab(next);
    if (next === 'stock') setOnlyLow(false);
    if (next !== tab) scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const close = () => setDialog(undefined);
  const lines = cartLines(store.products, cart);
  const count = lines.reduce((sum, line) => sum + line.qty, 0);
  const total = sumLines(lines);
  const sideCart = inlineNav && tab === 'cashier';
  const showRotate = Platform.OS !== 'web' && !(Platform.OS === 'ios' && Platform.isPad);
  const customer = dialog && 'id' in dialog ? store.customers.find(item => item.id === dialog.id) : undefined;
  const receipt = dialog?.type === 'receipt' ? [...store.sales, ...store.payments].find(item => item.id === dialog.id) : undefined;
  const receiptPhone = receipt?.customerId ? store.customers.find(item => item.id === receipt.customerId)?.phone : undefined;
  const showReceipt = (id: string) => setDialog({ type: 'receipt', id });
  const addProduct = (product: Product) => {
    if (!change(product.id, 1)) return false;
    if (!sideCart) tell(product.name + ' ditambahkan');
    return true;
  };

  return <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
    <View style={styles.top}>
      <View style={[styles.topInner, inlineNav && styles.desktopPad, compact && styles.compactHeader]}>
        <View style={styles.brand}>
          <View style={[styles.brandMark, compact && { width: 35, height: 35, borderRadius: 10 }]}><StoreIcon color="#F4F5E7" size={compact ? 19 : 23} strokeWidth={2.1} /></View>
          <View style={{ flexShrink: 1 }}>
            <Txt size={compact ? 16 : 20} weight="heavy" color={c.greenDark} style={{ letterSpacing: -0.9 }}>KasirBon</Txt>
            {(!compact || usableWidth >= 590) && <Txt size={compact ? 9 : 11} color={c.muted} weight="semi" lines={1}>{store.profile.name}</Txt>}
          </View>
        </View>
        {inlineNav && <Navigation current={tab} change={goto} inline compact={compact} />}
        <View style={[ui.row, compact && { gap: 5 }]}>
          {store.demo && (!compact || usableWidth >= 675) && <View style={styles.demo}><View style={styles.dot} /><Txt size={10} weight="bold" color={c.green}>Data contoh</Txt></View>}
          {showRotate && <IconButton icon={RotateCw} label={orientationLocked ? 'Aktifkan rotasi otomatis' : landscape ? 'Gunakan mode potret' : 'Gunakan mode lanskap'}
            tone={orientationLocked ? 'mint' : 'paper'} size={compact ? 38 : 43} onPress={() => void rotate()} />}
          <IconButton icon={Settings} label="Pengaturan toko" size={compact ? 38 : 43} onPress={() => setDialog({ type: 'settings' })} />
        </View>
      </View>
    </View>

    <View style={[styles.body, inlineNav && styles.desktopPad, compact && styles.compactBody]}>
      <ScrollView ref={scroll} style={{ flex: 1, minWidth: 0 }} contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {tab === 'cashier' && <CashierScreen store={store} cart={cart} add={addProduct} wide={contentWide} compact={compact} twoColumns={twoColumns}
            onScan={() => setDialog({ type: 'scanner' })} onLedger={() => goto('ledger')}
            onStock={() => { goto('stock'); setOnlyLow(true); }} />}
          {tab === 'ledger' && <LedgerScreen store={store} onNew={() => setDialog({ type: 'customer-form' })}
            onCustomer={item => setDialog({ type: 'customer', id: item.id })}
            onBill={item => setDialog({ type: 'bill', id: item.id })} />}
          {tab === 'history' && <HistoryScreen store={store} onSale={sale => showReceipt(sale.id)} onPayment={payment => showReceipt(payment.id)} />}
          {tab === 'stock' && <StockScreen store={store} low={onlyLow} setLow={setOnlyLow}
            onEdit={item => setDialog({ type: 'product', id: item.id })} onNew={() => setDialog({ type: 'product' })} />}
      </ScrollView>
      {sideCart && <View style={[ui.card, styles.sideCart, { width: cartWidth }, compact && styles.compactCart]}>
          <View style={ui.between}><View>
            <Txt size={compact ? 17 : 22} weight="heavy" style={{ letterSpacing: -0.65 }}>Keranjang</Txt>
            <Txt size={12} color={c.muted}>{count} barang dipilih</Txt>
          </View><View style={[styles.cartMark, compact && { height: 34, width: 34, borderRadius: 10 }]}><ShoppingBasket size={compact ? 17 : 22} color={c.green} /></View></View>
          <ScrollView accessibilityLabel="Daftar barang di keranjang" style={styles.cartScroll} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
            <CartContents lines={lines} products={store.products} change={change} compact={compact} />
          </ScrollView>
          <View style={[styles.desktopTotal, compact && { paddingTop: 6 }]}><Txt weight="bold" size={compact ? 12 : 13}>Total belanja</Txt>
            <Txt weight="heavy" size={compact ? 19 : 24} color={c.green}>{money(total)}</Txt></View>
          <Button icon={ArrowRight} label="Lanjut pembayaran" disabled={!count} onPress={() => setDialog({ type: 'checkout' })} />
      </View>}
    </View>

    {!inlineNav && <>
      {tab === 'cashier' && <View style={styles.cartDock}><CartCall count={count} total={total} onPress={() => setDialog({ type: 'cart' })} /></View>}
      <Navigation current={tab} change={goto} />
    </>}

    {!!toast && !dialog && <View pointerEvents="none" accessibilityLiveRegion="polite" style={[styles.toast, { bottom: inlineNav ? 16 : tab === 'cashier' ? 132 : 66 }]}>
      <Check size={15} color="#E2F2DE" /><Txt color="white" size={12} weight="bold">{toast}</Txt>
    </View>}
    {dialog?.type === 'cart' && <CartSheet lines={lines} store={store} change={change} close={close} next={() => setDialog({ type: 'checkout' })} />}
    {dialog?.type === 'checkout' && <CheckoutSheet store={store} lines={lines} cart={cart} commit={commit} close={close}
      back={() => sideCart ? close() : setDialog({ type: 'cart' })} done={sale => { play('success'); setQuantities({}); showReceipt(sale.id); }} />}
    {dialog?.type === 'scanner' && <ScannerSheet products={store.products} close={close} add={addProduct} facing={cameraFacing} changeFacing={setCameraFacing} />}
    {dialog?.type === 'receipt' && receipt && <ReceiptSheet key={receipt.id} receipt={receipt} profile={store.profile} phone={receiptPhone} close={close} />}
    {dialog?.type === 'product' && <ProductSheet original={store.products.find(item => item.id === dialog.id)} store={store} commit={commit} close={close}
      done={product => {
        const next = { ...cartRef.current };
        if (next[product.id] > product.stock) {
          if (product.stock) next[product.id] = product.stock;
          else delete next[product.id];
          setQuantities(next);
        }
        close();
        tell('Produk disimpan');
      }} />}
    {dialog?.type === 'customer-form' && <CustomerSheet original={customer} commit={commit} close={close}
      done={item => setDialog({ type: 'customer', id: item.id })} />}
    {dialog?.type === 'customer' && customer && <CustomerDetails customer={customer} store={store} close={close}
      edit={() => setDialog({ type: 'customer-form', id: customer.id })}
      pay={() => setDialog({ type: 'debt-pay', id: customer.id })} receipt={sale => showReceipt(sale.id)}
      remind={() => setDialog({ type: 'bill', id: customer.id })} />}
    {dialog?.type === 'bill' && customer && <BillSheet customer={customer} store={store}
      close={() => setDialog({ type: 'customer', id: customer.id })} edit={() => setDialog({ type: 'customer-form', id: customer.id })} />}
    {dialog?.type === 'debt-pay' && customer && <PaymentSheet customer={customer} store={store} commit={commit}
      close={() => setDialog({ type: 'customer', id: customer.id })} done={payment => { play('success'); showReceipt(payment.id); }} />}
    {dialog?.type === 'settings' && <SettingsSheet store={store} commit={commit} close={close}
      done={() => { close(); tell('Pengaturan disimpan'); }}
      reset={() => { setQuantities({}); close(); goto('cashier'); tell('Toko siap digunakan'); }} />}
  </SafeAreaView>;
}

function Root() {
  const { store, error, retry, commit } = useStore();
  const [loaded, fontError] = useFonts({
    PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold,
  });
  return <>
    <StatusBar style="dark" />
    {store && (loaded || fontError) ? <SoundProvider enabled={store.actionSounds ?? true}><Workspace store={store} commit={commit} /></SoundProvider>
      : <View style={styles.loading}>{error ? <><ErrorText message={error} /><Button label="Coba lagi" onPress={retry} /></>
        : <ActivityIndicator size="large" color={c.green} accessibilityLabel="Membuka KasirBon" />}</View>}
  </>;
}

export default function App() {
  return <SafeAreaProvider style={{ backgroundColor: c.bg }}><Root /></SafeAreaProvider>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.bg },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 26 },
  top: { backgroundColor: c.bg, borderBottomWidth: 1, borderBottomColor: c.line },
  topInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 67, paddingHorizontal: 16, maxWidth: 1180, width: '100%', alignSelf: 'center' },
  compactHeader: { minHeight: 50, paddingHorizontal: 10, gap: 5 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 9, flexShrink: 1 },
  brandMark: { backgroundColor: c.green, borderRadius: 13, width: 43, height: 43, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: '#103627' },
  demo: { backgroundColor: c.mint, paddingVertical: 6, paddingHorizontal: 7, borderRadius: 9, flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#457758' },
  desktopPad: { paddingHorizontal: 27 },
  body: { flex: 1, minHeight: 0, alignSelf: 'center', flexDirection: 'row', width: '100%', paddingHorizontal: 16, gap: 23, maxWidth: 1180 },
  compactBody: { paddingHorizontal: 10, gap: 10 },
  content: { alignItems: 'center', paddingTop: 10, paddingBottom: 12, paddingRight: 1 },
  tabs: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', gap: 3, minHeight: 55, backgroundColor: c.paper, borderTopWidth: 1, borderColor: c.line, paddingHorizontal: 10, paddingVertical: 4 },
  inlineTabs: { height: 55, flexShrink: 0, backgroundColor: 'transparent', borderTopWidth: 0, paddingHorizontal: 0, gap: 9 },
  compactTabs: { minHeight: 44, height: 44, paddingVertical: 0, gap: 3 },
  tab: { alignItems: 'center', justifyContent: 'center', gap: 1 },
  bottomTab: { flex: 1, minHeight: 44 },
  inlineTab: { width: 94, height: 44, flexDirection: 'row', borderRadius: 12, gap: 4 },
  compactTab: { width: 66, height: 40 },
  tabIcon: { alignItems: 'center', justifyContent: 'center', minWidth: 42, height: 25, borderRadius: 9 },
  cartDock: { backgroundColor: c.bg, borderTopWidth: 1, borderTopColor: c.line, paddingHorizontal: 16, paddingVertical: 6 },
  cartMark: { height: 43, width: 43, borderRadius: 13, backgroundColor: c.mint, alignItems: 'center', justifyContent: 'center' },
  sideCart: { minWidth: 0, minHeight: 0, borderRadius: 22, padding: 16, gap: 15, marginVertical: 10 },
  compactCart: { borderRadius: 16, padding: 9, gap: 5, marginTop: 8, marginBottom: 8 },
  cartScroll: { flex: 1, minHeight: 0 },
  desktopTotal: { borderTopColor: c.line, borderTopWidth: 1, paddingTop: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5 },
  toast: { position: 'absolute', maxWidth: '85%', alignSelf: 'center', paddingHorizontal: 13, paddingVertical: 8, backgroundColor: c.greenDark, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
});
