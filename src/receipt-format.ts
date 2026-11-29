import { formatDate, receiptMoney, type PaperWidth, type Payment, type Profile, type Sale } from './domain';

export const defaultReceiptFooter = 'Terima kasih sudah berbelanja. Simpan struk ini sebagai bukti pembayaran.';
export type Receipt = Sale | Payment;
export const isSale = (receipt: Receipt): receipt is Sale => 'lines' in receipt;
type ReceiptRow = { label: string; value: string; strong?: boolean };

export function describeReceipt(receipt: Receipt, profile: Profile) {
  const date = new Date(receipt.date);
  const dateTime = date.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' }) +
    ', ' + date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false });
  const meta: ReceiptRow[] = [
    { label: 'No. struk', value: receipt.number, strong: true },
    { label: 'Waktu', value: dateTime },
    { label: 'Kasir', value: profile.cashier },
    { label: 'Pelanggan', value: receipt.customerName || 'Pelanggan umum' },
    { label: 'Pembayaran', value: receipt.method.toUpperCase(), strong: true },
  ];
  if (!isSale(receipt)) return {
    meta, lines: [],
    totals: [
      { label: 'TOTAL DIBAYAR', value: receiptMoney(receipt.amount), strong: true },
      { label: 'Sisa setelah bayar', value: receiptMoney(receipt.balance) },
    ],
    status: receipt.balance ? 'CICILAN TERCATAT' : 'KASBON LUNAS',
  };
  const totals: ReceiptRow[] = [{ label: 'TOTAL BELANJA', value: receiptMoney(receipt.total), strong: true }];
  if (receipt.method === 'Tunai') totals.push(
    { label: 'Uang diterima', value: receiptMoney(receipt.paid) },
    { label: 'Kembalian', value: receiptMoney(receipt.change), strong: true },
  );
  if (receipt.method === 'QRIS') totals.push({ label: 'QRIS diterima', value: receiptMoney(receipt.paid) });
  if (receipt.method === 'Kasbon') {
    totals.push(
      { label: 'Uang muka awal', value: receiptMoney(receipt.paid) },
      { label: 'Sisa piutang saat ini', value: receiptMoney(receipt.balance), strong: true },
    );
    if (receipt.dueDate && receipt.balance) totals.push({ label: 'Jatuh tempo', value: formatDate(receipt.dueDate) });
  }
  return {
    meta, lines: receipt.lines, totals,
    status: receipt.method === 'Kasbon' && receipt.balance ? 'KASBON AKTIF' : 'LUNAS',
  };
}

export function receiptText(receipt: Receipt, profile: Profile) {
  const data = describeReceipt(receipt, profile);
  const head = [profile.name, profile.address, profile.phone ? 'Telp/WA ' + profile.phone : ''].filter(Boolean);
  const itemLines = data.lines.flatMap(line => [line.name, line.qty + ' × ' + receiptMoney(line.price) + ' = ' + receiptMoney(line.qty * line.price)]);
  return [
    ...head, '', ...data.meta.map(row => row.label + '  ' + row.value), '',
    ...itemLines, ...data.totals.map(row => row.label + '  ' + row.value), '',
    data.status, ...(isSale(receipt) && receipt.note ? [receipt.note] : []), '',
    profile.receiptFooter ?? defaultReceiptFooter,
  ].join('\n');
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[character]!));

export function receiptHtml(receipt: Receipt, profile: Profile, width: PaperWidth) {
  const { meta, lines, totals, status } = describeReceipt(receipt, profile);
  const columnRows = (rows: ReceiptRow[]) => rows.map(row =>
    '<div class="row' + (row.strong ? ' strong' : '') + '"><span>' + escapeHtml(row.label) +
    '</span><span>' + escapeHtml(row.value) + '</span></div>').join('');
  const lineRows = lines.map(line => '<div class="item"><b>' + escapeHtml(line.name) + '</b>' +
    columnRows([{ label: line.qty + ' × ' + receiptMoney(line.price), value: receiptMoney(line.price * line.qty) }]) + '</div>').join('');
  const signature = isSale(receipt) && receipt.signature?.length
    ? '<p class="center">Tanda tangan pelanggan</p><svg viewBox="0 0 320 100" width="100%" height="45">' +
      receipt.signature.map(path => '<path d="' + escapeHtml(path) + '" fill="none" stroke="#111" stroke-width="2.4"/>').join('') + '</svg>'
    : '';
  return '<!doctype html><html lang="id"><head><meta charset="utf-8"><title>' + escapeHtml(receipt.number) + '</title><style>' +
    '@page{margin:2mm}*{box-sizing:border-box}body{margin:0 auto;width:' + (width - 4) + 'mm;max-width:100%;color:#111;' +
    'font:9px/1.45 monospace;overflow-wrap:anywhere}.center{text-align:center}.shop{font-size:12px;font-weight:700}' +
    '.part{border-top:1px dashed #999;margin-top:7px;padding-top:7px}.row{display:grid;grid-template-columns:1fr auto;gap:4px;margin-bottom:2px}' +
    '.row span:last-child{text-align:right;max-width:' + (width === 58 ? 28 : 40) + 'mm}.strong{font-weight:700}' +
    '.item{margin-bottom:5px;break-inside:avoid}.mark{display:inline-block;border:1px solid #bbb;padding:1px 4px}p{margin:4px 0}' +
    '</style></head><body><header class="center"><div class="shop">' + escapeHtml(profile.name) + '</div>' +
    (profile.address ? '<div>' + escapeHtml(profile.address) + '</div>' : '') +
    (profile.phone ? '<div>Telp/WA ' + escapeHtml(profile.phone) + '</div>' : '') +
    '</header><section class="part">' + columnRows(meta) + '</section>' +
    (lines.length ? '<section class="part">' + lineRows + '</section>' : '') +
    '<section class="part">' + columnRows(totals) + '</section><footer class="part"><div class="center"><strong class="mark">' +
    escapeHtml(status) + '</strong></div>' +
    (isSale(receipt) && receipt.note ? '<p>' + escapeHtml(receipt.note) + '</p>' : '') + signature +
    '<p class="center">' + escapeHtml(profile.receiptFooter ?? defaultReceiptFooter) + '</p></footer></body></html>';
}
