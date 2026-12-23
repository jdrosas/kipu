const cop = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

const plain = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });

// 1250000 -> "1.250.000" (sin el símbolo $; sirve para campos de texto).
export const formatNumber = (n: number) => plain.format(n);

// 1250000 -> "$ 1.250.000". Los montos se guardan como enteros en pesos.
export const formatCOP = (n: number) => cop.format(n);
