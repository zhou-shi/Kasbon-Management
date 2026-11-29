import { dayKey, emptyStore, type Customer, type Product, type Sale, type Store } from './domain';

const products: Product[] = [
  { id: 'p1', name: 'Indomie Goreng', category: 'Makanan', price: 3500, stock: 48, barcode: '8998866200011', art: 'noodles' },
  { id: 'p2', name: 'Aqua 600 ml', category: 'Minuman', price: 4000, stock: 36, barcode: '8992752112021', art: 'water' },
  { id: 'p3', name: 'Minyak Goreng 1 L', category: 'Sembako', price: 18500, stock: 5, barcode: '8992628020011', art: 'oil' },
  { id: 'p4', name: 'Beras Pandan 5 kg', category: 'Sembako', price: 72000, stock: 12, barcode: '8997004365016', art: 'rice' },
  { id: 'p5', name: 'Kopi Kapal Api', category: 'Minuman', price: 2000, stock: 60, barcode: '8991002101210', art: 'coffee' },
  { id: 'p6', name: 'Telur Ayam 1 kg', category: 'Sembako', price: 29000, stock: 8, barcode: '', art: 'eggs' },
  { id: 'p7', name: 'Sabun Cuci Piring', category: 'Rumah Tangga', price: 12000, stock: 3, barcode: '8999999056602' },
  { id: 'p8', name: 'Gula Pasir 1 kg', category: 'Sembako', price: 16500, stock: 4, barcode: '' },
];

export async function demoStore(hashPin: (id: string, pin: string) => Promise<string>): Promise<Store> {
  const now = new Date();
  const nextWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7);
  const customers: Customer[] = await Promise.all(['Bu Siti Aminah', 'Pak Hendra', 'Kang Dedi'].map(async (name, index) => {
    const id = 'c' + (index + 1);
    return { id, name, phone: '', limit: 300000, pinHash: await hashPin(id, '1234') };
  }));
  const makeSale = (sequence: number, method: Sale['method'], items: [number, number][], daysAgo: number, customer?: Customer): Sale => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, 8, sequence * 5);
    if (date > now) date.setTime(now.getTime());
    const lines = items.map(([index, qty]) => {
      const { id, name, price } = products[index];
      return { productId: id, name, price, qty };
    });
    const total = lines.reduce((sum, line) => sum + line.price * line.qty, 0);
    return {
      id: 'sale-' + sequence, number: 'KB-' + dayKey(date).replaceAll('-', '').slice(2) + '-00' + sequence,
      date: date.toISOString(), method, lines, total, paid: customer ? 0 : total, change: 0,
      balance: customer ? total : 0, customerId: customer?.id, customerName: customer?.name,
      dueDate: customer ? dayKey(nextWeek) : undefined,
    };
  };
  return {
    ...emptyStore(), demo: true, sequence: 5, products, customers,
    profile: { name: 'Warung Berkah Jaya', address: 'Jl. Melati Raya No. 12', cashier: 'Kasir Utama' },
    sales: [
      makeSale(5, 'Tunai', [[3, 2], [4, 5]], 0),
      makeSale(4, 'QRIS', [[0, 6], [1, 4]], 0),
      makeSale(3, 'Tunai', [[2, 2], [5, 1]], 0),
      makeSale(2, 'Kasbon', [[3, 1], [5, 1]], 1, customers[0]),
      makeSale(1, 'Kasbon', [[2, 2], [4, 6]], 2, customers[1]),
    ],
  };
}
