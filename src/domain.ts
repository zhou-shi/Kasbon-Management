export const categories = ['Sembako', 'Minuman', 'Makanan', 'Rumah Tangga'] as const;
export type Category = typeof categories[number];
export type Art = 'noodles' | 'water' | 'oil' | 'rice' | 'coffee' | 'eggs';
export type Method = 'Tunai' | 'QRIS' | 'Kasbon';

export type Product = {
  id: string;
  name: string;
  category: Category;
  price: number;
  stock: number;
  barcode: string;
  art?: Art;
};

export type Customer = {
  id: string;
  name: string;
  phone: string;
  limit: number;
  pinHash: string;
};

export type Line = { productId: string; name: string; price: number; qty: number };
export type Cart = Record<string, number>;
export type Sale = {
  id: string;
  number: string;
  date: string;
  method: Method;
  customerId?: string;
  customerName?: string;
  lines: Line[];
  total: number;
  paid: number;
  change: number;
  balance: number;
  dueDate?: string;
  signature?: string[];
  note?: string;
  profile?: Profile;
};
export type Payment = {
  id: string;
  number: string;
  date: string;
  customerId: string;
  customerName: string;
  amount: number;
  method: Exclude<Method, 'Kasbon'>;
  balance: number;
  profile?: Profile;
};
export type Movement = {
  productId: string;
  difference: number;
  stock: number;
  date: string;
};
export type PaperWidth = 58 | 80;
export type Profile = {
  name: string;
  address: string;
  cashier: string;
  phone?: string;
  receiptFooter?: string;
  paperWidth?: PaperWidth;
};
export type Store = {
  version: 1;
  demo: boolean;
  actionSounds?: boolean;
  profile: Profile;
  products: Product[];
  customers: Customer[];
  sales: Sale[];
  payments: Payment[];
  movements: Movement[];
  sequence: number;
};

const rupiah = new Intl.NumberFormat('id-ID');
export const money = (value: number) => 'Rp' + rupiah.format(value);
export const receiptMoney = (value: number) => 'Rp ' + rupiah.format(value);
export const formatDate = (value: string) =>
  new Date(value.length === 10 ? value + 'T12:00:00' : value)
    .toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
export function dayKey(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(part => String(part).padStart(2, '0')).join('-');
}
export const debtFor = (store: Store, id: string) =>
  store.sales.reduce((sum, sale) => sum + (sale.customerId === id ? sale.balance : 0), 0);
export const sumLines = (lines: Line[]) => lines.reduce((sum, line) => sum + line.price * line.qty, 0);
export const stockLow = (product: Product) => product.stock <= 5;

export function whatsappNumber(value = '') {
  const digits = value.replace(/\D/g, '');
  const international = digits.startsWith('0') ? '62' + digits.slice(1) : digits;
  return /^[1-9]\d{7,14}$/.test(international) ? international : '';
}

export function openBillsFor(store: Store, customerId: string) {
  return store.sales.filter(sale => sale.customerId === customerId && sale.balance > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function billMessage(store: Store, customer: Customer) {
  const bills = openBillsFor(store, customer.id);
  const total = bills.reduce((sum, bill) => sum + bill.balance, 0);
  const items = bills.slice(0, 5).map(bill => '• ' + bill.number + ' — ' + receiptMoney(bill.balance) +
    (bill.dueDate ? ' (jatuh tempo ' + formatDate(bill.dueDate) + ')' : ''));
  const extra = bills.length - items.length;
  return [
    'Halo ' + customer.name + ', berikut tagihan kasbon di ' + store.profile.name + '.',
    '', ...items, ...(extra > 0 ? ['• Dan ' + extra + ' tagihan lainnya.'] : []),
    '', 'Total sisa kasbon ' + receiptMoney(total) + '.', 'Terima kasih.',
  ].join('\n');
}

export function cartLines(products: Product[], cart: Cart): Line[] {
  return products.flatMap(product => cart[product.id] > 0
    ? [{ productId: product.id, name: product.name, price: product.price, qty: cart[product.id] }]
    : []);
}

export function integer(value: string, label: string, minimum = 0) {
  if (!/^\d+$/.test(value.trim())) throw new Error(label + ' harus berupa angka bulat.');
  const result = Number(value.trim());
  if (!Number.isSafeInteger(result) || result < minimum || result > 1_000_000_000) {
    throw new Error(label + ' harus antara ' + minimum + ' dan 1.000.000.000.');
  }
  return result;
}

export function validDueDate(value: string, today: string) {
  const date = new Date(value + 'T12:00:00');
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(date.valueOf()) &&
    dayKey(date) === value && value >= today;
}

type Checkout = {
  cart: Cart;
  method: Method;
  cash: number;
  qrisConfirmed: boolean;
  customerId?: string;
  pinHash?: string;
  dueDate?: string;
  note?: string;
  signature?: string[];
};

const reference = (prefix: string, date: Date, sequence: number) =>
  prefix + '-' + dayKey(date).replaceAll('-', '').slice(2) + '-' + String(sequence).padStart(3, '0');

export function checkout(store: Store, input: Checkout, now = new Date()) {
  const lines = cartLines(store.products, input.cart);
  const quantities = Object.entries(input.cart);
  if (!lines.length || lines.length !== quantities.length) throw new Error('Periksa barang di keranjang.');
  const validStock = store.products.filter(p => input.cart[p.id] !== undefined).every(p =>
    Number.isSafeInteger(input.cart[p.id]) && input.cart[p.id] > 0 && input.cart[p.id] <= p.stock);
  if (!validStock) throw new Error('Stok berubah. Sesuaikan jumlah barang di keranjang.');
  const total = sumLines(lines);
  if (!Number.isSafeInteger(total) || total <= 0) throw new Error('Total transaksi tidak valid.');
  if (!Number.isSafeInteger(input.cash) || input.cash < 0) throw new Error('Nominal pembayaran tidak valid.');

  const customer = store.customers.find(c => c.id === input.customerId);
  let paid = total;
  let change = 0;
  let balance = 0;
  if (input.method === 'Tunai') {
    if (input.cash < total) throw new Error('Uang diterima masih kurang.');
    paid = input.cash;
    change = paid - total;
  } else if (input.method === 'QRIS') {
    if (!input.qrisConfirmed) throw new Error('Periksa pembayaran QRIS sebelum mencatat transaksi.');
  } else {
    if (!customer) throw new Error('Pilih pelanggan kasbon.');
    if (!customer.pinHash || customer.pinHash !== input.pinHash) throw new Error('PIN pelanggan tidak cocok.');
    if (input.cash >= total) throw new Error('Uang muka harus kurang dari total belanja.');
    paid = input.cash;
    balance = total - paid;
    if (debtFor(store, customer.id) + balance > customer.limit) throw new Error('Kasbon melebihi limit pelanggan.');
    if (input.dueDate && !validDueDate(input.dueDate, dayKey(now))) {
      throw new Error('Gunakan tanggal jatuh tempo yang valid (TTTT-BB-HH).');
    }
  }

  const sequence = store.sequence + 1;
  const date = now.toISOString();
  const sale: Sale = {
    id: 'sale-' + sequence,
    number: reference('KB', now, sequence),
    date, method: input.method, lines, total, paid, change, balance, profile: store.profile,
    ...(input.method === 'Kasbon' && customer && {
      customerId: customer.id, customerName: customer.name, dueDate: input.dueDate || undefined,
      note: input.note?.trim() || undefined, signature: input.signature?.length ? input.signature : undefined,
    }),
  };
  const next: Store = {
    ...store, sequence, sales: [sale, ...store.sales],
    products: store.products.map(p => input.cart[p.id] ? { ...p, stock: p.stock - input.cart[p.id] } : p),
  };
  return { store: next, sale };
}

export function postPayment(store: Store, customerId: string, amount: number, method: Payment['method'], now = new Date()) {
  const customer = store.customers.find(c => c.id === customerId);
  if (!customer) throw new Error('Pelanggan tidak ditemukan.');
  const previous = debtFor(store, customerId);
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > previous) {
    throw new Error('Jumlah pembayaran harus lebih dari nol dan paling banyak sebesar sisa kasbon.');
  }
  let remaining = amount;
  const updates = new Map<string, number>();
  const openSales = store.sales.filter(s => s.customerId === customerId && s.balance > 0).reverse();
  for (const sale of openSales) {
    const allocated = Math.min(remaining, sale.balance);
    updates.set(sale.id, sale.balance - allocated);
    remaining -= allocated;
    if (!remaining) break;
  }
  const sequence = store.sequence + 1;
  const payment: Payment = {
    id: 'payment-' + sequence,
    number: reference('BYR', now, sequence),
    date: now.toISOString(), customerId, customerName: customer.name,
    amount, method, balance: previous - amount, profile: store.profile,
  };
  const next: Store = {
    ...store, sequence, payments: [payment, ...store.payments],
    sales: store.sales.map(sale => updates.has(sale.id) ? { ...sale, balance: updates.get(sale.id)! } : sale),
  };
  return { store: next, payment };
}

export function saveProduct(store: Store, product: Product, now = new Date()): Store {
  if (!product.name.trim()) throw new Error('Nama produk wajib diisi.');
  if (!categories.includes(product.category)) throw new Error('Pilih kategori produk.');
  integer(String(product.price), 'Harga', 1);
  integer(String(product.stock), 'Jumlah stok');
  if (product.barcode && store.products.some(p => p.barcode === product.barcode && p.id !== product.id)) {
    throw new Error('Barcode sudah dipakai untuk produk lain.');
  }
  const previous = store.products.find(p => p.id === product.id);
  const difference = product.stock - (previous?.stock ?? 0);
  const movement = { productId: product.id, difference, stock: product.stock, date: now.toISOString() };
  return {
    ...store,
    products: previous ? store.products.map(p => p.id === product.id ? product : p) : [...store.products, product],
    movements: difference ? [movement, ...store.movements] : store.movements,
  };
}

export function emptyStore(): Store {
  return {
    version: 1, demo: false, sequence: 0,
    profile: { name: 'Toko Saya', address: '', cashier: 'Kasir' },
    products: [], customers: [], sales: [], payments: [], movements: [],
  };
}
