/** Turns a plain classroom equation into KaTeX source. Only maths symbols survive. */
export function toLatex(expression: string): string {
  return expression
    .replace(/[\\{}$#&_^~%]/g, (char) => (char === '%' ? '\\%' : char === '_' || char === '□' ? '\\square ' : ''))
    .replace(/□/g, '\\square ')
    .replace(/₹/g, '\\text{Rs }')
    .replace(/(\d+)\s*\/\s*(\d+)/g, '\\frac{$1}{$2}')
    .replace(/[×✕*]/g, '\\times ')
    .replace(/(?<=\d)\s+x\s+(?=\d)/g, ' \\times ')
    .replace(/÷/g, '\\div ')
    .replace(/≠/g, '\\neq ')
    .replace(/−/g, '-')
    // Words such as "apples" or "area" are set as text, not as variables.
    .replace(/(?<!\\[a-z]*)\b[A-Za-z]{2,}(?:\s+[A-Za-z]{2,})*\b/g, '\\text{ $& }');
}
