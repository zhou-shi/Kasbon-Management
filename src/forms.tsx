import { ActionPressable as Pressable } from './feedback';
import { useRef, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { ArrowRight, Banknote, BookOpen, Check, ChevronRight, Copy, MessageCircle, Pencil, QrCode, Store as StoreIcon, TriangleAlert, Volume2 } from 'lucide-react-native';
import {
  billMessage, categories, dayKey, debtFor, emptyStore, formatDate, integer, money, postPayment, saveProduct, whatsappNumber,
  type Category, type Customer, type Payment, type Product, type Sale, type Store,
} from './domain';
import { QrisCheck } from './checkout';
import { hashPin, messageOf, newId, type Commit } from './storage';
import { Button, c, Chip, Empty, ErrorText, Field, IconButton, Sheet, styles as ui, Txt } from './ui';
import { defaultReceiptFooter } from './receipt-format';
import { openWhatsApp } from './whatsapp';

function useSubmission() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  async function submit(action: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setError('');
    setBusy(true);
    try { await action(); }
    catch (failure) { setError(messageOf(failure)); }
    finally { locked.current = false; setBusy(false); }
  }
  return { busy, error, submit };
}

export function ProductSheet({ original, store, commit, close, done }: {
  original?: Product; store: Store; commit: Commit; close: () => void; done: (product: Product) => void;
}) {
  const [name, setName] = useState(original?.name ?? '');
  const [price, setPrice] = useState(original ? String(original.price) : '');
  const [stock, setStock] = useState(String(original?.stock ?? 0));
  const [barcode, setBarcode] = useState(original?.barcode ?? '');
  const [category, setCategory] = useState<Category>(original?.category ?? 'Sembako');
  const [history, setHistory] = useState(false);
  const { busy, error, submit } = useSubmission();

  const movements = store.movements.filter(item => item.productId === original?.id);
  return <Sheet title={original ? 'Edit produk' : 'Tambah produk'} onClose={close} busy={busy}>
    <Field label="Nama produk" value={name} onChangeText={setName} placeholder="Mis. Beras 5 kg" maxLength={75} />
    <Txt size={13} weight="bold">Kategori</Txt>
    <View style={styles.chips}>{categories.map(item =>
      <Chip key={item} label={item} active={item === category} onPress={() => setCategory(item)} />)}</View>
    <Field label="Harga jual (Rp)" value={price} onChangeText={setPrice} inputMode="numeric" maxLength={10} placeholder="0" />
    <Field label="Jumlah stok" value={stock} onChangeText={setStock} inputMode="numeric" maxLength={10} />
    <Field label="Barcode" value={barcode} onChangeText={setBarcode} autoCapitalize="none" maxLength={64} placeholder="Opsional" />
    <ErrorText message={error} />
    <Button label={busy ? 'Menyimpan…' : 'Simpan produk'} icon={Check} disabled={busy} onPress={() => void submit(async () => {
      const result: Product = {
        ...original,
        id: original?.id ?? newId(), name: name.trim(), category,
        price: integer(price, 'Harga', 1), stock: integer(stock, 'Jumlah stok'), barcode: barcode.trim(),
      };
      await commit(current => ({ store: saveProduct(current, result), result: undefined }));
      done(result);
    })} />
    {!!movements.length && <Button label={history ? 'Tutup riwayat stok' : 'Lihat riwayat penyesuaian'} tone="light" onPress={() => setHistory(!history)} />}
    {history && movements.map((item, index) => <View key={index} style={styles.row}>
      <Txt size={12}>{formatDate(item.date)}</Txt>
      <Txt size={12} weight="bold">{item.difference > 0 ? '+' : ''}{item.difference} · {item.stock} stok</Txt>
    </View>)}
  </Sheet>;
}

export function CustomerSheet({ original, commit, close, done }: {
  original?: Customer; commit: Commit; close: () => void; done: (customer: Customer) => void;
}) {
  const [name, setName] = useState(original?.name ?? '');
  const [phone, setPhone] = useState(original?.phone ?? '');
  const [limit, setLimit] = useState(String(original?.limit ?? 300000));
  const [pin, setPin] = useState('');
  const { busy, error, submit } = useSubmission();
  return <Sheet title={original ? 'Edit pelanggan' : 'Tambah pelanggan'} onClose={close} busy={busy}>
    <Field label="Nama pelanggan" value={name} onChangeText={setName} maxLength={65} placeholder="Nama lengkap" />
    <Field label="Nomor WhatsApp" value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={26} placeholder="Opsional · 08xxxxxxxxxx" />
    <Field label="Limit kasbon (Rp)" value={limit} onChangeText={setLimit} inputMode="numeric" maxLength={10} />
    <Field label="PIN pelanggan" value={pin} onChangeText={value => setPin(value.replace(/\D/g, ''))} secureTextEntry keyboardType="number-pad"
      maxLength={4} placeholder={original ? 'Isi untuk mengganti PIN' : 'Buat PIN 4 digit'} />
    <ErrorText message={error} />
    <Button label={busy ? 'Menyimpan…' : 'Simpan pelanggan'} icon={Check} disabled={busy} onPress={() => void submit(async () => {
      if (!name.trim()) throw new Error('Nama pelanggan wajib diisi.');
      const digits = phone.replace(/\D/g, '');
      if (phone.trim() && !whatsappNumber(digits)) throw new Error('Nomor WhatsApp tidak valid.');
      if ((!original || pin) && !/^\d{4}$/.test(pin)) throw new Error('PIN pelanggan harus terdiri dari 4 digit.');
      const id = original?.id ?? newId();
      const creditLimit = integer(limit, 'Limit kasbon');
      const pinHash = pin ? await hashPin(id, pin) : original!.pinHash;
      const customer = { id, name: name.trim(), phone: digits, limit: creditLimit, pinHash };
      await commit(current => {
        if (creditLimit < debtFor(current, id)) throw new Error('Limit tidak boleh di bawah total piutang aktif.');
        const customers = original ? current.customers.map(item => item.id === id ? customer : item) : [...current.customers, customer];
        return { store: { ...current, customers }, result: undefined };
      });
      done(customer);
    })} />
  </Sheet>;
}

export function CustomerDetails({ customer, store, close, edit, pay, receipt, remind }: {
  customer: Customer; store: Store; close: () => void; edit: () => void; pay: () => void; receipt: (sale: Sale) => void; remind: () => void;
}) {
  const balance = debtFor(store, customer.id);
  const bills = store.sales.filter(sale => sale.customerId === customer.id);
  return <Sheet title={customer.name} subtitle={customer.phone || 'Detail pelanggan'} onClose={close}>
    <View style={[styles.balance, ui.between]}>
      <View style={{ flex: 1 }}><Txt size={12} weight="bold" color={c.orange}>Sisa kasbon</Txt>
        <Txt size={28} weight="heavy" color={c.orange}>{money(balance)}</Txt>
        <Txt size={12} color={c.orange}>Limit {money(customer.limit)}</Txt></View>
      <IconButton icon={Pencil} label="Edit pelanggan" onPress={edit} />
    </View>
    {balance > 0 && <View style={styles.chips}>
      <Button label="Catat pembayaran" icon={Banknote} onPress={pay} style={{ flex: 1 }} />
      <Button label="Tagih via WhatsApp" tone="light" icon={MessageCircle} onPress={remind} style={{ flex: 1 }} />
    </View>}
    <Txt size={16} weight="heavy">Tagihan pelanggan</Txt>
    {!bills.length && <Empty icon={BookOpen} title="Belum ada tagihan" description="Kasbon dari kasir akan tercatat di sini." />}
    {bills.map(sale => {
      const overdue = !!(sale.balance && sale.dueDate && sale.dueDate < dayKey());
      return <Pressable key={sale.id} accessibilityRole="button" onPress={() => receipt(sale)} style={styles.row}>
        <View style={{ flex: 1 }}>
          <Txt size={13} weight="bold">{sale.number}</Txt>
          <Txt size={11} color={overdue ? '#A33D2B' : c.muted}>
            {sale.dueDate ? (overdue ? 'Lewat tempo · ' : 'Jatuh tempo · ') + formatDate(sale.dueDate) : formatDate(sale.date)}
          </Txt>
        </View>
        <Txt size={13} weight="heavy" color={sale.balance ? c.orange : c.green}>{sale.balance ? money(sale.balance) : 'Lunas'}</Txt>
        <ChevronRight color={c.muted} size={16} />
      </Pressable>;
    })}
  </Sheet>;
}

export function BillSheet({ customer, store, close, edit }: { customer: Customer; store: Store; close: () => void; edit: () => void }) {
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const phone = whatsappNumber(customer.phone);
  const message = billMessage(store, customer);
  async function send() {
    setError('');
    try { await openWhatsApp(message, phone); }
    catch { setError('WhatsApp tidak dapat dibuka. Salin tagihan untuk membagikannya.'); }
  }
  async function copy() {
    setError('');
    try {
      if (!(await Clipboard.setStringAsync(message))) throw new Error();
      setCopied(true);
    } catch { setError('Teks tagihan tidak dapat disalin.'); }
  }
  return <Sheet title="Tagihan WhatsApp" subtitle={customer.name} onClose={close} footer={<View style={styles.billActions}>
    <ErrorText message={error} />
    <View style={ui.row}>
      <Button label={phone ? 'Buka WhatsApp' : 'Pilih kontak di WhatsApp'} icon={MessageCircle} onPress={() => void send()} style={{ flex: 1 }} />
      <IconButton icon={copied ? Check : Copy} label={copied ? 'Tagihan disalin' : 'Salin tagihan'} onPress={() => void copy()} />
    </View>
  </View>}>
    <View style={styles.billMessage}><Txt size={13} selectable>{message}</Txt></View>
    <Txt size={12} color={c.muted}>{phone ? 'Tujuan +' + phone + '. Periksa teks sebelum mengirim.' :
      'Nomor pelanggan kosong. Pilih kontak di WhatsApp atau isi nomor pelanggan.'}</Txt>
    {!phone && <Button label="Isi nomor pelanggan" tone="light" icon={Pencil} onPress={edit} />}
  </Sheet>;
}

export function PaymentSheet({ customer, store, commit, close, done }: {
  customer: Customer; store: Store; commit: Commit; close: () => void; done: (payment: Payment) => void;
}) {
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<Payment['method']>('Tunai');
  const [qris, setQris] = useState(false);
  const { busy, error, submit } = useSubmission();
  const balance = debtFor(store, customer.id);
  return <Sheet title="Bayar kasbon" subtitle={customer.name} onClose={close} busy={busy}>
    <View style={[styles.balance, ui.between]}><Txt size={13} weight="bold" color={c.orange}>Sisa kasbon</Txt>
      <Txt size={22} weight="heavy" color={c.orange}>{money(balance)}</Txt></View>
    <Field label="Jumlah dibayar (Rp)" value={amount} onChangeText={setAmount} inputMode="numeric" maxLength={10} placeholder="0" />
    <View style={styles.chips}>
      <Chip label="Bayar penuh" onPress={() => setAmount(String(balance))} />
      <Chip label="Tunai" icon={Banknote} active={method === 'Tunai'} onPress={() => { setMethod('Tunai'); setQris(false); }} />
      <Chip label="QRIS" icon={QrCode} active={method === 'QRIS'} onPress={() => setMethod('QRIS')} />
    </View>
    {method === 'QRIS' && <QrisCheck value={qris} onChange={() => setQris(!qris)} />}
    <ErrorText message={error} />
    <Button label={busy ? 'Menyimpan…' : 'Simpan pembayaran'} icon={Check} disabled={busy || (method === 'QRIS' && !qris)}
      onPress={() => void submit(async () => {
        const payment = await commit(current => {
          const result = postPayment(current, customer.id, integer(amount, 'Jumlah dibayar', 1), method);
          return { store: result.store, result: result.payment };
        });
        done(payment);
      })} />
  </Sheet>;
}

export function SettingsSheet({ store, commit, close, done, reset }: {
  store: Store; commit: Commit; close: () => void; done: () => void; reset: () => void;
}) {
  const [profile, setProfile] = useState(store.profile);
  const [actionSounds, setActionSounds] = useState(store.actionSounds ?? true);
  const [confirm, setConfirm] = useState(false);
  const { busy, error, submit } = useSubmission();
  return <Sheet title="Pengaturan toko" onClose={close} busy={busy}>
    <View style={[styles.row, { backgroundColor: c.mint }]}><StoreIcon size={19} color={c.green} />
      <Txt size={13} color={c.green} weight="bold" style={{ flex: 1 }}>Data tersimpan di perangkat ini.</Txt>
    </View>
    <Field label="Nama toko" value={profile.name} onChangeText={name => setProfile({ ...profile, name })} maxLength={65} />
    <Field label="Alamat toko" value={profile.address} onChangeText={address => setProfile({ ...profile, address })} maxLength={160} placeholder="Opsional" />
    <Field label="Nama kasir" value={profile.cashier} onChangeText={cashier => setProfile({ ...profile, cashier })} maxLength={65} />
    <Field label="Telepon / WhatsApp toko" value={profile.phone ?? ''} onChangeText={phone => setProfile({ ...profile, phone })}
      keyboardType="phone-pad" maxLength={24} placeholder="Opsional · tampil di struk" />
    <Field label="Pesan di akhir struk" value={profile.receiptFooter ?? ''} onChangeText={receiptFooter => setProfile({ ...profile, receiptFooter })}
      maxLength={180} placeholder={defaultReceiptFooter} />
    <View style={styles.row}>
      <Txt size={13} weight="bold">Lebar struk</Txt>
      <View style={ui.row}>
        {([58, 80] as const).map(paperWidth => <Chip key={paperWidth} label={paperWidth + ' mm'}
          active={(profile.paperWidth ?? 58) === paperWidth} onPress={() => setProfile({ ...profile, paperWidth })} />)}
      </View>
    </View>
    <View style={styles.row}>
      <View style={ui.row}><Volume2 size={18} color={c.green} /><Txt size={13} weight="bold">Suara aksi</Txt></View>
      <Switch accessibilityLabel="Suara aksi" value={actionSounds} onValueChange={setActionSounds} trackColor={{ true: c.green }} />
    </View>
    <ErrorText message={error} />
    <Button label={busy ? 'Menyimpan…' : 'Simpan pengaturan'} icon={Check} disabled={busy} onPress={() => void submit(async () => {
      if (!profile.name.trim() || !profile.cashier.trim()) throw new Error('Nama toko dan kasir wajib diisi.');
      const clean = {
        name: profile.name.trim(), address: profile.address.trim(), cashier: profile.cashier.trim(),
        phone: profile.phone?.trim() || undefined, receiptFooter: profile.receiptFooter?.trim() || undefined, paperWidth: profile.paperWidth ?? 58,
      };
      await commit(current => ({ store: { ...current, profile: clean, actionSounds }, result: undefined }));
      done();
    })} />
    {store.demo && <View style={styles.balance}>
      <View style={ui.row}><TriangleAlert size={18} color={c.orange} /><Txt weight="heavy" color={c.orange}>Mode contoh</Txt></View>
      <Txt size={12} color={c.orange}>{confirm
        ? 'Semua produk, pelanggan, stok, dan transaksi pada mode contoh akan dihapus dari perangkat.'
        : 'Mulai dengan data kosong saat toko siap berjualan.'}</Txt>
      {confirm ? <View style={styles.chips}>
        <Button label="Batal" tone="light" onPress={() => setConfirm(false)} disabled={busy} style={{ flex: 1 }} />
        <Button label="Hapus dan mulai" tone="clay" disabled={busy} style={{ flex: 1 }} onPress={() => void submit(async () => {
          await commit(current => ({ store: { ...emptyStore(), profile: current.profile, actionSounds: current.actionSounds }, result: undefined }));
          reset();
        })} />
      </View> : <Button label="Mulai toko saya" tone="clay" icon={ArrowRight} onPress={() => setConfirm(true)} />}
    </View>}
  </Sheet>;
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  row: { borderWidth: 1, borderColor: c.line, borderRadius: 13, padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 9 },
  balance: { backgroundColor: c.peach, borderRadius: 16, padding: 13, gap: 9 },
  billMessage: { borderRadius: 14, padding: 12, backgroundColor: c.mint },
  billActions: { paddingHorizontal: 15, paddingTop: 7, gap: 5 },
});
