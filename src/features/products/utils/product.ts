export function productPrice(minor: number | null) {
  return minor === null
    ? 'Price unavailable'
    : new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
      }).format(minor / 100);
}
export function productDate(value: string | null) {
  return value
    ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(
        new Date(value),
      )
    : 'Date unavailable';
}
export function normalizedPrefix(value: string) {
  return value
    .trim()
    .normalize('NFKC')
    .toLocaleLowerCase('en-US')
    .replace(/\s+/g, ' ');
}
