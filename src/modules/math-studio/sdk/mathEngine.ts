import { toEnglishDigits, toPersianDigits } from '../../../sdk/jalali';

export function fmtNum(val: number, maxDecimals = 2): string {
  if (!Number.isFinite(val)) return 'تعریف‌نشده';
  const cleaned = Math.abs(val) < 1e-10 ? 0 : val;
  const fixed = Number(cleaned.toFixed(maxDecimals));
  const str = String(fixed).replace('.', '٫');
  if (str.startsWith('-')) {
    return `−${toPersianDigits(str.slice(1))}`;
  }
  return toPersianDigits(str);
}

export function fmtSigned(val: number, maxDecimals = 2): string {
  const cleaned = Math.abs(val) < 1e-10 ? 0 : val;
  if (cleaned > 0) return `+${fmtNum(cleaned, maxDecimals)}`;
  if (cleaned < 0) return fmtNum(cleaned, maxDecimals);
  return '۰';
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function lcm(a: number, b: number): number {
  const x = Math.abs(Math.round(a));
  const y = Math.abs(Math.round(b));
  if (x === 0 || y === 0) return 0;
  return (x / gcd(x, y)) * y;
}

export function simplifyFraction(num: number, den: number): { num: number; den: number } {
  if (den === 0) return { num: 0, den: 1 };
  const sign = (num < 0 ? -1 : 1) * (den < 0 ? -1 : 1);
  const a = Math.abs(Math.round(num));
  const b = Math.abs(Math.round(den));
  if (a === 0) return { num: 0, den: 1 };
  const g = gcd(a, b);
  return { num: sign * (a / g), den: b / g };
}

export function primeFactors(n: number): { prime: number; exp: number }[] {
  let x = Math.floor(Math.abs(n));
  if (x < 2) return [];
  const res: { prime: number; exp: number }[] = [];
  let d = 2;
  while (d * d <= x) {
    if (x % d === 0) {
      let exp = 0;
      while (x % d === 0) {
        x = Math.floor(x / d);
        exp++;
      }
      res.push({ prime: d, exp });
    }
    d += d === 2 ? 1 : 2;
  }
  if (x > 1) res.push({ prime: x, exp: 1 });
  return res;
}

export function getDivisors(n: number): number[] {
  const x = Math.floor(Math.abs(n));
  if (x < 1 || x > 100000) return [];
  const small: number[] = [];
  const large: number[] = [];
  for (let i = 1; i * i <= x; i++) {
    if (x % i === 0) {
      small.push(i);
      if (i !== x / i) large.push(x / i);
    }
  }
  return [...small, ...large.reverse()];
}

export function formatPersianSpokenTime(hours24: number, minutes: number): string {
  const h12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const nextH12 = h12 === 12 ? 1 : h12 + 1;
  const hNames = [
    '',
    'یک',
    'دو',
    'سه',
    'چهار',
    'پنج',
    'شش',
    'هفت',
    'هشت',
    'نه',
    'ده',
    'یازده',
    'دوازده',
  ];
  const hStr = hNames[h12];
  const nextStr = hNames[nextH12];

  if (minutes === 0) return `ساعت ${hStr} دقیق`;
  if (minutes === 15) return `${hStr} و ربع`;
  if (minutes === 30) return `${hStr} و نیم`;
  if (minutes === 45) return `یک ربع به ${nextStr}`;
  if (minutes > 45) return `${toPersianDigits(60 - minutes)} دقیقه به ${nextStr}`;
  return `${hStr} و ${toPersianDigits(minutes)} دقیقه`;
}

// ============================================================================
// Safe Recursive-Descent Math Expression Parser (Zero eval, 100% CSP safe)
// Supports: + - * / ^, parentheses, implicit multiplication (2x, 3(x+1), 2sin(x)),
// variables x, a, b, c, constants pi, e, functions sin, cos, tan, abs, sqrt, ln, log, floor, ceil, exp
// ============================================================================

type TokenType = 'num' | 'ident' | 'op' | 'lparen' | 'rparen';
interface Token {
  type: TokenType;
  value: string;
}

const KNOWN_FUNCS = new Set([
  'sin',
  'cos',
  'tan',
  'abs',
  'sqrt',
  'ln',
  'log',
  'floor',
  'ceil',
  'exp',
]);

function tokenize(raw: string): Token[] {
  const src = toEnglishDigits(raw)
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/\s+/g, '')
    .toLowerCase();

  const tokens: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let j = i;
      while (j < src.length && ((src[j] >= '0' && src[j] <= '9') || src[j] === '.')) {
        j++;
      }
      tokens.push({ type: 'num', value: src.slice(i, j) });
      i = j;
      continue;
    }
    if (ch >= 'a' && ch <= 'z') {
      let j = i;
      while (j < src.length && src[j] >= 'a' && src[j] <= 'z') {
        j++;
      }
      const word = src.slice(i, j);
      if (KNOWN_FUNCS.has(word) || word === 'pi') {
        tokens.push({ type: 'ident', value: word });
      } else {
        // Split implicit multi-letter products like "ax" -> "a", "*", "x"
        for (let k = 0; k < word.length; k++) {
          tokens.push({ type: 'ident', value: word[k] });
        }
      }
      i = j;
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '(' || ch === '[') {
      tokens.push({ type: 'lparen', value: '(' });
      i++;
      continue;
    }
    if (ch === ')' || ch === ']') {
      tokens.push({ type: 'rparen', value: ')' });
      i++;
      continue;
    }
    // Skip unknown characters gracefully
    i++;
  }

  // Insert implicit '*' where appropriate: e.g. 2 x, 2 (, ) x, ) (, x (, a x
  const out: Token[] = [];
  for (let idx = 0; idx < tokens.length; idx++) {
    const cur = tokens[idx];
    const prev = out[out.length - 1];
    if (prev) {
      const prevIsVal =
        prev.type === 'num' ||
        prev.type === 'rparen' ||
        (prev.type === 'ident' && !KNOWN_FUNCS.has(prev.value));
      const curStartsVal =
        cur.type === 'ident' || cur.type === 'lparen' || cur.type === 'num';
      if (prevIsVal && curStartsVal) {
        out.push({ type: 'op', value: '*' });
      }
    }
    out.push(cur);
  }
  return out;
}

export interface EvalParams {
  a?: number;
  b?: number;
  c?: number;
}

export function compileMathExpression(
  expr: string
): ((x: number, params?: EvalParams) => number) | null {
  const tokens = tokenize(expr);
  if (tokens.length === 0) return null;

  // Validate once with x=1
  const evaluate = (x: number, params?: EvalParams): number => {
    let pos = 0;
    const peek = (): Token | undefined => tokens[pos];
    const consume = (): Token => tokens[pos++];

    const parseAddSub = (): number => {
      let left = parseMulDiv();
      while (peek()?.type === 'op' && (peek()?.value === '+' || peek()?.value === '-')) {
        const op = consume().value;
        const right = parseMulDiv();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    };

    const parseMulDiv = (): number => {
      let left = parseUnary();
      while (peek()?.type === 'op' && (peek()?.value === '*' || peek()?.value === '/')) {
        const op = consume().value;
        const right = parseUnary();
        left = op === '*' ? left * right : left / right;
      }
      return left;
    };

    const parseUnary = (): number => {
      if (peek()?.type === 'op' && peek()?.value === '-') {
        consume();
        return -parseUnary();
      }
      if (peek()?.type === 'op' && peek()?.value === '+') {
        consume();
        return parseUnary();
      }
      return parsePow();
    };

    const parsePow = (): number => {
      const base = parsePrimary();
      if (peek()?.type === 'op' && peek()?.value === '^') {
        consume();
        const exponent = parseUnary();
        return Math.pow(base, exponent);
      }
      return base;
    };

    const parsePrimary = (): number => {
      const tok = peek();
      if (!tok) return NaN;

      if (tok.type === 'num') {
        consume();
        return Number(tok.value);
      }

      if (tok.type === 'lparen') {
        consume();
        const val = parseAddSub();
        if (peek()?.type === 'rparen') consume();
        return val;
      }

      if (tok.type === 'ident') {
        consume();
        const name = tok.value;
        if (KNOWN_FUNCS.has(name)) {
          let arg: number;
          if (peek()?.type === 'lparen') {
            consume();
            arg = parseAddSub();
            if (peek()?.type === 'rparen') consume();
          } else {
            arg = parseUnary();
          }
          switch (name) {
            case 'sin':
              return Math.sin(arg);
            case 'cos':
              return Math.cos(arg);
            case 'tan':
              return Math.tan(arg);
            case 'abs':
              return Math.abs(arg);
            case 'sqrt':
              return arg < 0 ? NaN : Math.sqrt(arg);
            case 'ln':
              return arg <= 0 ? NaN : Math.log(arg);
            case 'log':
              return arg <= 0 ? NaN : Math.log10(arg);
            case 'floor':
              return Math.floor(arg);
            case 'ceil':
              return Math.ceil(arg);
            case 'exp':
              return Math.exp(arg);
            default:
              return NaN;
          }
        }
        if (name === 'x') return x;
        if (name === 'pi') return Math.PI;
        if (name === 'e') return Math.E;
        if (name === 'a') return params?.a ?? 1;
        if (name === 'b') return params?.b ?? 0;
        if (name === 'c') return params?.c ?? 0;
        return NaN;
      }

      return NaN;
    };

    return parseAddSub();
  };

  // Sanity check syntax
  try {
    const testVal = evaluate(1.23, { a: 1, b: 1, c: 1 });
    if (typeof testVal !== 'number') return null;
    return evaluate;
  } catch {
    return null;
  }
}
