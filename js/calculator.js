// Evaluates the amount field: numbers with + − × ÷ and parentheses, e.g. "52.50 / 2".
export function calculateAmount(expression) {
  const input = expression
    .replace(/\s/g, '')
    .replace(/[×xX]/g, '*')
    .replace(/÷/g, '/')
    .replace(/[−–—]/g, '-');
  let position = 0;
  const peek = () => input[position];

  const readNumber = () => {
    const match = input.slice(position).match(/^(?:\d+(?:\.\d*)?|\.\d+)/);
    if (!match) throw new Error('Enter a valid amount or equation.');
    position += match[0].length;
    return Number(match[0]);
  };
  const primary = () => {
    if (peek() !== '(') return readNumber();
    position += 1;
    const value = addSubtract();
    if (input[position++] !== ')') throw new Error('Check the parentheses in your equation.');
    return value;
  };
  const multiplyDivide = () => {
    let value = primary();
    while (peek() === '*' || peek() === '/') {
      const operator = input[position++];
      const right = primary();
      if (operator === '/' && right === 0) throw new Error('You cannot divide by zero.');
      value = operator === '*' ? value * right : value / right;
    }
    return value;
  };
  const addSubtract = () => {
    let value = multiplyDivide();
    while (peek() === '+' || peek() === '-') {
      const operator = input[position++];
      const right = multiplyDivide();
      value = operator === '+' ? value + right : value - right;
    }
    return value;
  };

  const result = addSubtract();
  if (position !== input.length || !Number.isFinite(result) || result <= 0) throw new Error('Your final amount must be greater than zero.');
  return Math.round((result + Number.EPSILON) * 100) / 100;
}
