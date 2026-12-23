// Lógica pura de la calculadora del monto (sin React Native; se puede probar con node). La expresión es un texto de
// dígitos y operadores (+ − × ÷), siempre bien formado por construcción: lo que se teclea pasa por las funciones de
// abajo, que rechazan lo que rompería la forma (operadores seguidos, ceros a la izquierda, números de >12 dígitos).
// ponytail: sin tokenizador ni paréntesis: dividir el texto en números y operadores basta para esta gramática.

export const MAX_DIGITS = 12;
export const MAX_AMOUNT = 10 ** MAX_DIGITS - 1; // igual que el tope de 12 dígitos del campo de texto anterior

const OP = /[+−×÷]/;
const isOp = (ch: string) => OP.test(ch);
export const hasOperator = (expr: string) => OP.test(expr);

// Añade uno o varios dígitos ('7', '000'), uno a uno, respetando el tope por número y los ceros a la izquierda.
export function pressDigit(expr: string, digits: string) {
  let out = expr;
  for (const d of digits) {
    const run = /\d*$/.exec(out)![0]; // número que se está escribiendo (puede ser vacío)
    if (run.length >= MAX_DIGITS) continue;
    if (run === '0') out = d === '0' ? out : out.slice(0, -1) + d; // «0» + dígito: el dígito reemplaza al cero
    else out += d;
  }
  return out;
}

// Sin expresión no se admite ningún operador; uno tras otro, el nuevo reemplaza al anterior.
export function pressOperator(expr: string, op: string) {
  if (expr === '') return expr;
  return (isOp(expr.slice(-1)) ? expr.slice(0, -1) : expr) + op;
}

export const backspace = (expr: string) => expr.slice(0, -1);
export const clear = () => '';

export type CalcResult =
  | { kind: 'empty' }
  | { kind: 'ok'; value: number } // entero (ya redondeado)
  | { kind: 'error'; message: string };

export const DIV_ZERO = 'No se puede dividir por 0';
export const TOO_BIG = 'El monto es demasiado grande';

// Evalúa con la precedencia matemática (× ÷ antes que + −) en coma flotante y redondea solo el resultado final.
// Un operador al final se ignora ("12×" da 12).
export function evaluate(expr: string): CalcResult {
  const text = expr !== '' && isOp(expr.slice(-1)) ? expr.slice(0, -1) : expr;
  if (text === '') return { kind: 'empty' };

  const nums = text.split(OP).map(Number);
  const ops = text.match(/[+−×÷]/g) ?? [];

  let sum = 0;
  let sign = 1;
  let term = nums[0];
  for (let i = 0; i < ops.length; i++) {
    const n = nums[i + 1];
    if (ops[i] === '×') term *= n;
    else if (ops[i] === '÷') {
      if (n === 0) return { kind: 'error', message: DIV_ZERO };
      term /= n;
    } else {
      sum += sign * term;
      sign = ops[i] === '+' ? 1 : -1;
      term = n;
    }
  }
  sum += sign * term;

  // Infinity/NaN (productos gigantes) y cualquier cosa fuera del tope se reportan, nunca se muestran.
  if (!Number.isFinite(sum) || Math.abs(sum) > MAX_AMOUNT) return { kind: 'error', message: TOO_BIG };
  return { kind: 'ok', value: Math.round(sum) + 0 }; // «+ 0» evita el -0 de Math.round(-0.4)
}

// Monto que se puede aplicar: entero > 0.
export const applicable = (r: CalcResult) => (r.kind === 'ok' && r.value > 0 ? r.value : null);
