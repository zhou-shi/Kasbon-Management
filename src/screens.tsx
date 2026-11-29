import { ActionPressable as Pressable, useReducedMotion } from './feedback';
import { useEffect, useRef, useState } from 'react';
import { Animated, Image, ScrollView, StyleSheet, View } from 'react-native';
import {
  ArrowDownToLine, ArrowRight, ArrowUpRight, Banknote, BookOpen, Boxes, CalendarDays,
  ChevronRight, CircleCheck, Coffee, CookingPot, LayoutGrid, MessageCircle, Package, Plus, QrCode, ReceiptText,
  ScanLine, Search as SearchIcon, ShoppingBasket, TriangleAlert, Users, Wallet,
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  categories, dayKey, debtFor, formatDate, money, stockLow,
  type Art, type Cart, type Category, type Customer, type Payment, type Product, type Sale, type Store,
} from './domain';
import { Button, c, Chip, Empty, IconButton, Search, styles as ui, Txt } from './ui';

const art: Record<Art, number> = {
  noodles: require('../assets/noodles.webp'), water: require('../assets/water.webp'),
  oil: require('../assets/oil.webp'), rice: require('../assets/rice.webp'),
  coffee: require('../assets/coffee.webp'), eggs: require('../assets/eggs.webp'),
};
const backdrop: Record<Art, string> = {
  noodles: '#F8ECD2', water: '#E5F0EC', oil: '#F6ECD2', rice: '#E8EDDF', coffee: '#F4E7E0', eggs: '#F8EBDF',
};
const categoryIcon = { Sembako: CookingPot, Minuman: Coffee, Makanan: ShoppingBasket, 'Rumah Tangga': Package };
const bannerArt = require('../assets/register.webp');

export function ProductArt({ product, compact = false }: { product: Product; compact?: boolean }) {
  const Fallback = categoryIcon[product.category];
  return <View style={[
    styles.art, { backgroundColor: product.art ? backdrop[product.art] : '#EDEFE6' },
    compact && { height: 53, width: 53, borderRadius: 12 },
  ]}>
    {product.art ? <Image accessible={false} source={art[product.art]} resizeMode="contain" style={{ width: '76%', height: '79%' }} />
      : <Fallback size={compact ? 23 : 38} color={c.green} strokeWidth={1.45} />}
  </View>;
}

function SectionTitle({ title, description }: { title: string; description: string }) {
  return <View style={{ gap: 3 }}><Txt size={30} weight="heavy" style={{ letterSpacing: -1.3 }}>{title}</Txt>
    <Txt size={13} color={c.muted}>{description}</Txt></View>;
}

function QuantityKey({ quantity, unavailable, reduced }: { quantity: number; unavailable: boolean; reduced: boolean }) {
  const spring = useRef(new Animated.Value(1)).current;
  const previous = useRef(quantity);
  useEffect(() => {
    const added = quantity > previous.current;
    previous.current = quantity;
    if (reduced || !added) { spring.setValue(1); return; }
    spring.setValue(1.2);
    const animation = Animated.spring(spring, { toValue: 1, tension: 130, friction: 5, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [quantity, reduced, spring]);
  return <Animated.View style={[styles.addKey, unavailable && { opacity: 0.45 }, { transform: [{ scale: spring }] }]}>
    {quantity ? <Txt size={13} weight="heavy" color={c.green}>{quantity}</Txt> : <Plus size={18} color={c.green} strokeWidth={2.6} />}
  </Animated.View>;
}

function Metric({ icon: Icon, title, value, kind, onPress }: {
  icon: typeof BookOpen; title: string; value: string; kind: 'kasbon' | 'stock'; onPress: () => void;
}) {
  const isDebt = kind === 'kasbon';
  const color = isDebt ? c.orange : c.ochre;
  return <Pressable accessibilityRole="button" accessibilityLabel={title + ', ' + value} onPress={onPress}
    style={({ pressed }) => [
      styles.metric, { backgroundColor: isDebt ? c.peach : c.butter, borderColor: isDebt ? '#ECD4C7' : '#EDE0C4' },
      pressed && ui.pressed,
    ]}>
    <View style={ui.between}>
      <View style={[styles.metricIcon, { backgroundColor: isDebt ? '#F1D8C9' : '#F1E1B9' }]}><Icon size={15} color={color} strokeWidth={2.2} /></View>
      <ArrowUpRight size={15} color={color} />
    </View>
    <Txt size={11} color={color} weight="bold" style={{ marginTop: 5 }}>{title}</Txt>
    <Txt size={19} color={c.ink} weight="heavy" style={{ letterSpacing: -0.55 }}>{value}</Txt>
  </Pressable>;
}

export function CashierScreen({ store, cart, add, onScan, onLedger, onStock, wide, compact, twoColumns }: {
  store: Store; cart: Cart; add: (product: Product) => void; onScan: () => void;
  onLedger: () => void; onStock: () => void; wide: boolean; compact: boolean; twoColumns: boolean;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category | 'Semua'>('Semua');
  const reduced = useReducedMotion();
  const today = dayKey();
  const todaySales = store.sales.filter(sale => dayKey(new Date(sale.date)) === today);
  const turnover = todaySales.reduce((sum, sale) => sum + sale.total, 0);
  const totalDebt = store.sales.reduce((sum, sale) => sum + sale.balance, 0);
  const lowStock = store.products.filter(stockLow).length;
  const filtered = store.products.filter(p => (category === 'Semua' || category === p.category) &&
    (p.name.toLowerCase().includes(query.trim().toLowerCase()) || p.barcode.includes(query.trim())));
  const date = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', weekday: 'short' });
  return <View style={[styles.screen, compact && { gap: 8 }]}>
    {!compact && <>
      <View style={ui.between}>
        <SectionTitle title="Kasir" description="Pilih barang untuk mulai jualan." />
        <View style={styles.date}><CalendarDays color={c.green} size={14} /><Txt size={11} weight="bold" color={c.green}>{date}</Txt></View>
      </View>
      <LinearGradient colors={['#174433', '#255A45', '#42745A']} start={{ x: 0, y: 0.9 }} end={{ x: 1, y: 0 }}
        style={[styles.hero, wide && { minHeight: 180 }]}>
        <View pointerEvents="none" style={[styles.orbit, { right: -46, top: -79, width: 258, height: 258 }]} />
        <View pointerEvents="none" style={[styles.orbit, { right: -17, top: -52, width: 202, height: 202 }]} />
        <View pointerEvents="none" style={[styles.orbit, { right: 12, top: -23, width: 146, height: 146 }]} />
        <Image source={bannerArt} accessibilityIgnoresInvertColors resizeMode="contain" style={[styles.heroImage, wide && { height: 192, width: 238, right: 29, bottom: -20 }]} />
        <View style={styles.heroText}>
          <Txt size={13} color="#E5F0DC" weight="bold">Penjualan hari ini</Txt>
          <Txt size={wide ? 37 : 31} color="#FFFFFF" weight="heavy" style={{ letterSpacing: -1.4 }}>{money(turnover)}</Txt>
          <View style={styles.heroBadge}><ReceiptText color="#E5F2D9" size={13} /><Txt size={11} color="#F1F7EF" weight="bold">{todaySales.length} transaksi</Txt></View>
        </View>
      </LinearGradient>

      <View style={styles.metrics}>
        <Metric icon={BookOpen} title="Kasbon aktif" value={money(totalDebt)} kind="kasbon" onPress={onLedger} />
        <Metric icon={TriangleAlert} title="Stok menipis" value={lowStock + ' produk'} kind="stock" onPress={onStock} />
      </View>
    </>}

    <View style={[styles.catalog, compact && { gap: 6 }]}>
      <View style={ui.between}>
        <Txt size={compact ? 17 : 22} weight="heavy" style={{ letterSpacing: -0.65 }}>Katalog produk</Txt>
        <Txt size={12} color={c.muted} weight="bold">{filtered.length} barang</Txt>
      </View>
      <View style={ui.row}>
        <Search icon={SearchIcon} value={query} onChange={setQuery} placeholder="Cari produk atau barcode" />
        <IconButton icon={ScanLine} label="Pindai barcode" onPress={onScan} size={49} tone="green" />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
        <Chip label="Semua" icon={LayoutGrid} active={category === 'Semua'} onPress={() => setCategory('Semua')} />
        {categories.map(item => <Chip key={item} label={item} active={category === item} onPress={() => setCategory(item)} />)}
      </ScrollView>
      {!filtered.length && <Empty icon={Package} title="Produk tidak ditemukan" description={store.products.length ? 'Coba nama atau barcode lain.' : 'Tambahkan barang dari tab Stok.'} />}
      <View style={[styles.productGrid, compact && { gap: 6 }]}>
        {filtered.map(product => {
          const quantity = cart[product.id] ?? 0;
          const unavailable = product.stock <= quantity;
          const addKey = <QuantityKey quantity={quantity} unavailable={unavailable} reduced={reduced} />;
          const stockLabel = product.stock ? 'Stok ' + product.stock : 'Habis';
          return <Pressable key={product.id} accessibilityRole="button" cue="add"
            accessibilityLabel={'Tambah ' + product.name} accessibilityState={{ disabled: unavailable }}
            disabled={unavailable} onPress={() => add(product)}
            style={({ pressed }) => [
              ui.card, styles.product, compact && styles.productCompact,
              { width: compact ? (twoColumns ? '49%' : '100%') : wide ? '31.9%' : '48.25%' },
              pressed && ui.pressed,
            ]}>
            {compact ? <>
              <ProductArt product={product} compact />
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Txt size={12} weight="heavy" lines={2}>{product.name}</Txt>
                <View style={styles.compactPrice}>
                  <Txt size={12} weight="heavy" color={c.green}>{money(product.price)}</Txt>
                  <Txt size={10} weight="bold" color={stockLow(product) ? c.ochre : c.muted}>{stockLabel}</Txt>
                </View>
              </View>
              {addKey}
            </> : <>
              <View>
                <ProductArt product={product} />
                <View style={[styles.sticker, stockLow(product) && { backgroundColor: '#FDF0DC' }]}>
                  <Txt size={10} weight="bold" color={stockLow(product) ? c.ochre : c.green}>
                    {stockLabel}
                  </Txt>
                </View>
              </View>
              <View style={styles.productBody}>
                <Txt size={13} weight="heavy" lines={2}>{product.name}</Txt>
                <View style={ui.between}>
                  <Txt color={c.green} size={15} weight="heavy" style={{ letterSpacing: -0.4 }}>{money(product.price)}</Txt>
                  {addKey}
                </View>
              </View>
            </>}
          </Pressable>;
        })}
      </View>
    </View>
    {compact && <View style={styles.compactSummary}>
      <View style={[ui.row, { gap: 5 }]}>
        <ReceiptText size={15} color={c.green} />
        <Txt size={11} weight="bold" color={c.green}>Penjualan hari ini {money(turnover)}</Txt>
      </View>
      <Chip label={'Kasbon ' + money(totalDebt)} icon={BookOpen} onPress={onLedger} />
      <Chip label={'Stok menipis ' + lowStock} icon={TriangleAlert} onPress={onStock} />
    </View>}
  </View>;
}

export function LedgerScreen({ store, onNew, onCustomer, onBill }: {
  store: Store; onNew: () => void; onCustomer: (customer: Customer) => void; onBill: (customer: Customer) => void;
}) {
  const [query, setQuery] = useState('');
  const [activeOnly, setActiveOnly] = useState(false);
  const total = store.sales.reduce((sum, sale) => sum + sale.balance, 0);
  const balances = store.customers.map(customer => ({ customer, debt: debtFor(store, customer.id) }));
  const activeCount = balances.filter(item => item.debt > 0).length;
  const filtered = balances.filter(({ customer, debt }) => (!activeOnly || debt > 0) &&
    (customer.name.toLowerCase().includes(query.trim().toLowerCase()) || customer.phone.includes(query.trim())));
  return <View style={styles.screen}>
    <View style={ui.between}>
      <View style={{ flex: 1 }}><SectionTitle title="Buku kasbon" description="Catat, tagih, dan terima cicilan." /></View>
      <IconButton icon={Plus} label="Tambah pelanggan" tone="green" onPress={onNew} />
    </View>
    <LinearGradient colors={['#804529', '#AC6946']} start={{ x: 0, y: 0.8 }} end={{ x: 1, y: 0 }} style={styles.balanceCard}>
      <View style={{ gap: 5 }}>
        <Txt color="#FFF1E7" size={13} weight="bold">Total piutang aktif</Txt>
        <Txt color="white" size={34} weight="heavy" style={{ letterSpacing: -1 }}>{money(total)}</Txt>
        <Txt color="#FFF1E7" size={12}>{activeCount} pelanggan dengan kasbon</Txt>
      </View>
      <View style={styles.balanceIcon}><BookOpen color="#FFF5E8" size={32} strokeWidth={1.65} /></View>
    </LinearGradient>
    <Search icon={SearchIcon} value={query} onChange={setQuery} placeholder="Cari pelanggan" />
    <View style={ui.row}>
      <Chip label="Semua pelanggan" active={!activeOnly} onPress={() => setActiveOnly(false)} />
      <Chip label="Kasbon aktif" active={activeOnly} onPress={() => setActiveOnly(true)} />
    </View>
    <View style={styles.list}>
      {filtered.map(({ customer, debt }) => {
        const initials = customer.name.split(/\s+/).slice(0, 2).map(word => word[0]?.toUpperCase()).join('');
        return <View key={customer.id} style={[ui.card, styles.listItem]}>
          <Pressable accessibilityRole="button" accessibilityLabel={customer.name + ', ' + money(debt)}
            onPress={() => onCustomer(customer)} style={({ pressed }) => [styles.customerRow, pressed && ui.pressed]}>
            <View style={[styles.listIcon, { backgroundColor: debt ? c.peach : c.mint }]}><Txt size={14} weight="heavy" color={debt ? c.orange : c.green}>{initials}</Txt></View>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt size={14} weight="heavy" lines={2}>{customer.name}</Txt>
              <Txt size={11} color={c.muted}>Limit {money(customer.limit)}</Txt>
            </View>
            <Txt size={13} weight="heavy" color={debt ? c.orange : c.green}>{debt ? money(debt) : 'Lunas'}</Txt>
            <ChevronRight size={15} color={c.muted} />
          </Pressable>
          {debt > 0 && <IconButton icon={MessageCircle} tone="mint" label={'Tagih via WhatsApp ' + customer.name} onPress={() => onBill(customer)} />}
        </View>;
      })}
      {!filtered.length && <Empty icon={Users} title="Belum ada pelanggan" description={store.customers.length ? 'Coba ubah pencarian atau filter.' : 'Tambahkan pelanggan untuk mencatat kasbon.'} />}
    </View>
  </View>;
}

export function HistoryScreen({ store, onSale, onPayment }: {
  store: Store; onSale: (sale: Sale) => void; onPayment: (payment: Payment) => void;
}) {
  const [filter, setFilter] = useState<'Semua' | 'Penjualan' | 'Cicilan'>('Semua');
  const events = [
    ...store.sales.map(sale => ({ date: sale.date, id: sale.id, sale })),
    ...store.payments.map(payment => ({ date: payment.date, id: payment.id, payment })),
  ].sort((a, b) => b.date.localeCompare(a.date) || Number(b.id.split('-')[1]) - Number(a.id.split('-')[1]))
    .filter(event => filter === 'Semua' || (filter === 'Penjualan' ? 'sale' in event : 'payment' in event));
  return <View style={styles.screen}>
    <SectionTitle title="Riwayat transaksi" description="Buka dan bagikan kembali struk toko." />
    <View style={ui.row}>
      {(['Semua', 'Penjualan', 'Cicilan'] as const).map(item => <Chip key={item} label={item} active={filter === item} onPress={() => setFilter(item)} />)}
    </View>
    <View style={styles.list}>
      {events.map(event => {
        const sale = 'sale' in event ? event.sale : undefined;
        const payment = 'payment' in event ? event.payment : undefined;
        const data = sale ?? payment!;
        const Icon = payment ? ArrowDownToLine : sale?.method === 'QRIS' ? QrCode : sale?.method === 'Kasbon' ? BookOpen : Banknote;
        return <Pressable key={event.id} accessibilityRole="button" accessibilityLabel={'Struk ' + data.number}
          onPress={() => sale ? onSale(sale) : onPayment(payment!)}
          style={({ pressed }) => [ui.card, styles.listItem, pressed && ui.pressed]}>
          <View style={[styles.listIcon, sale?.method === 'Kasbon' ? { backgroundColor: c.peach } : null]}><Icon size={21} color={sale?.method === 'Kasbon' ? c.orange : c.green} /></View>
          <View style={{ flex: 1, gap: 3 }}>
            <Txt size={13} weight="heavy">{data.number}</Txt>
            <Txt size={11} color={c.muted}>{formatDate(data.date)} · {payment ? 'Cicilan' : sale?.method}</Txt>
          </View>
          <Txt size={13} weight="heavy">{money(sale?.total ?? payment!.amount)}</Txt>
          <ChevronRight size={16} color={c.muted} />
        </Pressable>;
      })}
      {!events.length && <Empty icon={ReceiptText} title="Belum ada transaksi" description="Penjualan dan cicilan yang tersimpan akan muncul di sini." />}
    </View>
  </View>;
}

export function StockScreen({ store, low, setLow, onEdit, onNew }: {
  store: Store; low: boolean; setLow: (low: boolean) => void; onEdit: (product: Product) => void; onNew: () => void;
}) {
  const [query, setQuery] = useState('');
  const filtered = store.products.filter(p => (!low || stockLow(p)) &&
    (p.name.toLowerCase().includes(query.trim().toLowerCase()) || p.barcode.includes(query.trim())));
  return <View style={styles.screen}>
    <View style={ui.between}>
      <View style={{ flex: 1 }}><SectionTitle title="Stok barang" description="Kelola produk, harga, dan jumlah barang." /></View>
      <IconButton icon={Plus} label="Tambah produk" tone="green" onPress={onNew} />
    </View>
    <Search icon={SearchIcon} value={query} onChange={setQuery} placeholder="Cari produk di stok" />
    <View style={ui.row}>
      <Chip label="Semua stok" icon={Boxes} active={!low} onPress={() => setLow(false)} />
      <Chip label="Menipis" icon={TriangleAlert} active={low} onPress={() => setLow(true)} />
    </View>
    <View style={styles.list}>
      {filtered.map(product => <Pressable key={product.id} accessibilityRole="button" accessibilityLabel={'Edit ' + product.name}
        onPress={() => onEdit(product)} style={({ pressed }) => [ui.card, styles.listItem, pressed && ui.pressed]}>
        <ProductArt product={product} compact />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt size={14} weight="heavy">{product.name}</Txt>
          <Txt size={11} color={c.muted}>{product.category} · {money(product.price)}</Txt>
        </View>
        <View style={[styles.stockTag, { backgroundColor: stockLow(product) ? c.butter : c.mint }]}>
          <Txt size={11} weight="bold" color={stockLow(product) ? c.ochre : c.green}>{product.stock} stok</Txt>
        </View>
        <ChevronRight size={15} color={c.muted} />
      </Pressable>)}
      {!filtered.length && <Empty icon={Package} title="Daftar stok kosong" description={store.products.length ? 'Ubah pencarian atau pilih semua stok.' : 'Tambahkan produk untuk mulai jualan.'} />}
    </View>
  </View>;
}

export function SummaryBadge({ method, balance }: { method: Sale['method']; balance: number }) {
  return <View style={[styles.stockTag, ui.row, { backgroundColor: balance ? c.peach : c.mint, alignSelf: 'flex-start', gap: 5 }]}>
    {balance ? <Wallet size={14} color={c.orange} /> : <CircleCheck size={14} color={c.green} />}
    <Txt size={11} weight="bold" color={balance ? c.orange : c.green}>{balance ? 'Kasbon aktif' : method + ' · Lunas'}</Txt>
  </View>;
}

export function CartCall({ count, total, onPress }: { count: number; total: number; onPress: () => void }) {
  return <View style={[ui.card, styles.cartCall]}>
    <View style={styles.cartIcon}>
      <ShoppingBasket size={22} color={c.green} strokeWidth={2} />
      {count > 0 && <View style={styles.cartCount}><Txt size={9} weight="heavy" color="white">{count}</Txt></View>}
    </View>
    <View style={{ flex: 1 }}>
      <Txt size={10} color={c.muted} weight="bold">Total belanja</Txt>
      <Txt size={18} weight="heavy" style={{ letterSpacing: -0.65 }}>{money(total)}</Txt>
    </View>
    <Button label="Keranjang" icon={ArrowRight} onPress={onPress} style={{ minHeight: 43 }} />
  </View>;
}

const styles = StyleSheet.create({
  screen: { gap: 14, width: '100%' },
  date: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#EEEFE7', borderRadius: 11, paddingHorizontal: 9, paddingVertical: 7 },
  hero: { minHeight: 141, overflow: 'hidden', borderRadius: 23, borderBottomColor: '#103C2D', borderBottomWidth: 4, justifyContent: 'center' },
  orbit: { position: 'absolute', borderRadius: 150, borderWidth: 1, borderColor: '#D9EAC935' },
  heroImage: { position: 'absolute', width: '48%', height: 149, bottom: -9, right: 0 },
  heroText: { paddingVertical: 15, paddingLeft: 17, paddingRight: 8, width: '70%', alignItems: 'flex-start', gap: 2 },
  heroBadge: { backgroundColor: '#D9F0D327', marginTop: 5, borderRadius: 9, paddingHorizontal: 8, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: 5 },
  metrics: { flexDirection: 'row', gap: 10 },
  metric: { flex: 1, borderWidth: 1, borderBottomWidth: 3, borderRadius: 16, paddingHorizontal: 11, paddingTop: 8, paddingBottom: 7 },
  metricIcon: { width: 26, height: 25, alignItems: 'center', justifyContent: 'center', borderRadius: 7 },
  catalog: { marginTop: 1, gap: 10 },
  chips: { gap: 7, paddingRight: 1 },
  productGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' },
  product: { padding: 6, minWidth: 0 },
  productCompact: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 64, borderRadius: 13, padding: 4 },
  compactPrice: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 5, rowGap: 2 },
  compactSummary: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  art: { height: 86, width: '100%', alignItems: 'center', justifyContent: 'center', borderRadius: 13, overflow: 'hidden' },
  sticker: { position: 'absolute', top: 6, left: 6, borderRadius: 7, paddingHorizontal: 6, paddingVertical: 3, backgroundColor: '#FFFFFFE8' },
  productBody: { paddingHorizontal: 4, paddingTop: 5, paddingBottom: 0, gap: 3 },
  addKey: { height: 31, width: 33, borderRadius: 9, backgroundColor: c.mint, borderBottomWidth: 2, borderBottomColor: '#CBDCCB', alignItems: 'center', justifyContent: 'center' },
  balanceCard: { borderRadius: 22, padding: 18, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 4, borderBottomColor: '#783618', gap: 8 },
  balanceIcon: { borderRadius: 20, width: 64, height: 64, backgroundColor: '#F8E2C92B', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-8deg' }] },
  list: { gap: 9 },
  listItem: { flexDirection: 'row', gap: 9, alignItems: 'center', padding: 10, minHeight: 69 },
  customerRow: { flex: 1, minHeight: 44, minWidth: 0, flexDirection: 'row', gap: 7, alignItems: 'center' },
  listIcon: { width: 43, height: 43, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: c.mint },
  stockTag: { borderRadius: 8, paddingHorizontal: 7, paddingVertical: 4 },
  cartCall: { flexDirection: 'row', gap: 10, alignItems: 'center', padding: 8, minHeight: 65, borderRadius: 17 },
  cartIcon: { width: 41, height: 41, borderRadius: 12, backgroundColor: c.mint, alignItems: 'center', justifyContent: 'center' },
  cartCount: { position: 'absolute', top: -3, right: -4, minWidth: 16, height: 16, paddingHorizontal: 3, backgroundColor: c.green, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
});
