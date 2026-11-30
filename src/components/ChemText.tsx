import React from 'react';

interface ChemTextProps {
  text: string;
  className?: string;
}

/**
 * Safely renders Vietnamese chemistry text with proper HTML <sub> and <sup>
 * for chemical formulas, structural formulas, ion charges, and LaTeX-like _ / ^ notation.
 */
export function renderChemNodes(input: string): React.ReactNode[] {
  if (!input) return [];

  // Normalize Unicode subscripts/superscripts if present back to ASCII for uniform <sub>/<sup> rendering
  const normalized = input
    .replace(/₀/g, '0')
    .replace(/₁/g, '1')
    .replace(/₂/g, '2')
    .replace(/₃/g, '3')
    .replace(/₄/g, '4')
    .replace(/₅/g, '5')
    .replace(/₆/g, '6')
    .replace(/₇/g, '7')
    .replace(/₈/g, '8')
    .replace(/₉/g, '9')
    .replace(/⁺/g, '^+')
    .replace(/⁻/g, '^-');

  // Tokenize carefully:
  // 1) Explicit ^{...} or ^(+|-|2+|2-|3+|3-)
  // 2) Explicit _{...} or _n / _x / _y / _2
  // 3) Leading positive charge on zwitterion: ^+H3N or +H3N-
  // 4) Chemical formula chunks & ions
  const tokenRegex =
    /(\^\{[^}]+\}|_\{[^}]+\}|\^(?:\d*[+-])|_(?:[A-Za-z0-9+-]+)|(?:\+H3N)(?=[–-])|(?:[A-Z][a-z]?(?:\d+|n|m|x|y)?|\((?:[^()]|\([^()]*\))*\)(?:\d+|n|m|x|y)?|\[(?:[^\[\]]|\([^()]*\))*\](?:\d+|n|m|x|y)?)+(?:[–=-][A-Za-z0-9()[\]=≡–-]+)*[+-]?|\b(?:Ca2\+|Mg2\+|Cu2\+|Fe2\+|Fe3\+|Pb2\+|Hg2\+|Zn2\+|Ba2\+|Al3\+|Ag\+|Na\+|K\+|H\+|OH-|Cl-|Br-|I-|NO3-|SO42-|CO32-|HCO3-|NH4\+|RCOO-)\b)/g;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyCounter = 0;

  while ((match = tokenRegex.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(normalized.slice(lastIndex, match.index));
    }

    const token = match[0];
    nodes.push(...formatChemToken(token, () => `chem-${keyCounter++}`));
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < normalized.length) {
    nodes.push(normalized.slice(lastIndex));
  }

  return nodes;
}

function isLikelyChemicalToken(token: string): boolean {
  if (token.startsWith('^{') || token.startsWith('_{') || token.startsWith('^') || token.startsWith('_')) {
    return true;
  }
  if (token === '+H3N') return true;
  // Common non-chemical codes to protect
  if (/^(E\d+|C\d+|B\d+|A\d+|H\d+|I\d+|V\d+|K\d+|T\d+|P\d+)$/.test(token)) {
    // Allow diatomic molecules H2, N2, O2, F2, Cl2, Br2, I2 and simple hydrides/cations
    return /^(H2|N2|O2|F2|Cl2|Br2|I2|S2|H\+|I-|K\+|C2|C3|C4)?$/.test(token) && !/^C[2-4]$/.test(token);
  }
  // Protect grade/class/test labels like 12A1 or Roman numerals
  if (/^(II|III|IV|VI|VII|VIII|IX|XI|XII)$/.test(token)) return false;

  // Must contain at least one digit, charge, bond, bracket, or 2+ distinct element symbols
  const hasDigit = /\d/.test(token);
  const hasBondOrBracket = /[()[\]=≡–-]/.test(token);
  const hasSubscriptVar = /(?:\)|\]|C|H|O|N)[nmxy]\b/.test(token);
  const hasCharge = /[+-]$/.test(token) && token.length >= 2;
  const elementMatches = token.match(/[A-Z][a-z]?/g) ?? [];

  if (!hasDigit && !hasSubscriptVar && !hasCharge && !hasBondOrBracket) return false;
  if (hasBondOrBracket && elementMatches.length === 0) return false;
  // Avoid matching plain Vietnamese hyphenated words starting with capital letters like "Kết-nối"
  if (/[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i.test(token)) {
    return false;
  }
  // Avoid matching plain words like "NaCl" is fine, "HCl" is fine, "PVC" has no digits so already skipped unless followed by digits
  return hasDigit || hasSubscriptVar || hasCharge || (hasBondOrBracket && elementMatches.length >= 1);
}

function formatChemToken(token: string, nextKey: () => string): React.ReactNode[] {
  if (token.startsWith('^{')) {
    return [<sup key={nextKey()}>{token.slice(2, -1)}</sup>];
  }
  if (token.startsWith('_{')) {
    return [<sub key={nextKey()}>{token.slice(2, -1)}</sub>];
  }
  if (token.startsWith('^')) {
    return [<sup key={nextKey()}>{token.slice(1).replace('-', '−')}</sup>];
  }
  if (token.startsWith('_')) {
    return [<sub key={nextKey()}>{token.slice(1)}</sub>];
  }
  if (token === '+H3N') {
    return [
      <sup key={nextKey()}>+</sup>,
      'H',
      <sub key={nextKey()}>3</sub>,
      'N',
    ];
  }

  if (!isLikelyChemicalToken(token)) {
    return [token];
  }

  // Handle explicit ion endings first (keep neutral standalone -COO- ester linkage uncharged unless prefixed e.g. RCOO-, CH3COO-)
  const ionSuffixes: Array<[RegExp, string]> = [
    [/^(Ca|Mg|Cu|Fe|Pb|Hg|Zn|Ba)2\+$/, '2+'],
    [/^(Fe|Al)3\+$/, '3+'],
    [/^(SO4|CO3)2-$/, '2−'],
    [/^(Ag|Na|K|H|NH4|CH3NH3|C6H5NH3|RNH3)\+$/, '+'],
    [/^(OH|Cl|Br|I|NO3|HCO3|RCOO|CH3COO|C17H35COO|C15H31COO|OSO3|SO3)-$/, '−'],
  ];

  for (const [re, chargeDisplay] of ionSuffixes) {
    const m = token.match(re);
    if (m) {
      const base = m[1];
      return [...formatFormulaBase(base, nextKey), <sup key={nextKey()}>{chargeDisplay}</sup>];
    }
  }

  // Handle generic trailing + or - on chemical groups like H2N-CH2-COO- or C2H5NH3+
  if (token.endsWith('+') || token.endsWith('-')) {
    // Only treat trailing '-' as negative charge if it's an ion (e.g. OH-, RCOO-, H2N-CH2-COO-, OSO3-, SO3-) and not standalone "-COO-" ester group
    const isLikelyIon =
      token.endsWith('+') ||
      (token !== 'COO-' && /(?:OH|Cl|Br|I|NO3|SO4|CO3|COO|OSO3|SO3)-$/.test(token));
    if (isLikelyIon && token.length >= 2 && !token.startsWith('-')) {
      const base = token.slice(0, -1);
      const charge = token.endsWith('+') ? '+' : '−';
      return [...formatFormulaBase(base, nextKey), <sup key={nextKey()}>{charge}</sup>];
    }
  }

  return formatFormulaBase(token, nextKey);
}

function formatFormulaBase(base: string, nextKey: () => string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  // Match:
  // 1) Closing bracket ) or ] followed by subscript digits or n/m/x/y
  // 2) Chemical element (1-2 letters) followed by subscript expression (e.g., 2n+3, 2n+2, 2n-2, 2n, 3n, digits, or n/m/x/y)
  // 3) Avoid subscripting standalone leading stoichiometric coefficient before a formula (handled because digits before capital letters aren't attached to a preceding element!)
  const subRegex =
    /(\)|\]|[A-Z][a-z]?)(2n\+3|2n\+2|2n-2|2n|3n|\d+|[nmxy](?![a-z]))/g;

  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = subRegex.exec(base)) !== null) {
    if (m.index > last) {
      parts.push(base.slice(last, m.index));
    }
    const prefix = m[1];
    const subVal = m[2];
    parts.push(prefix);
    parts.push(<sub key={nextKey()}>{subVal}</sub>);
    last = subRegex.lastIndex;
  }

  if (last < base.length) {
    parts.push(base.slice(last));
  }

  return parts;
}

export function ChemText({ text, className }: ChemTextProps) {
  return <span className={className}>{renderChemNodes(text)}</span>;
}
