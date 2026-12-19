// Универсальный генератор UUID v4: crypto.randomUUID есть только
// в secure context (localhost/https); в локальной сети по http://
// собираем UUID вручную из crypto.getRandomValues (он доступен везде).
export function uid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40; // версия 4
  b[8] = (b[8] & 0x3f) | 0x80; // вариант 10xx
  const h = Array.from(b).map((x) => x.toString(16).padStart(2, '0'));
  return (
    h.slice(0, 4).join('') + '-' + h.slice(4, 6).join('') + '-' +
    h.slice(6, 8).join('') + '-' + h.slice(8, 10).join('') + '-' +
    h.slice(10).join('')
  );
}
