export const money = (n: number) =>
  'Q ' + n.toLocaleString('es-GT', { maximumFractionDigits: 0 });
