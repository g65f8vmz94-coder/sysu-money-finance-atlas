export function simpleDepositExpansion({initialDeposit, requiredReserveRatio}) {
  if (!(initialDeposit >= 0) || !(requiredReserveRatio > 0 && requiredReserveRatio <= 1)) throw new RangeError('原始存款与准备金率超出范围');
  const deposits = initialDeposit / requiredReserveRatio;
  return {deposits, requiredReserves: initialDeposit, loans: deposits - initialDeposit, multiplier: 1 / requiredReserveRatio};
}

export function moneyMultiplier({requiredReserveRatio, currencyRatio, excessReserveRatio}) {
  const denominator = requiredReserveRatio + currencyRatio + excessReserveRatio;
  if (!(requiredReserveRatio >= 0) || !(currencyRatio >= 0) || !(excessReserveRatio >= 0) || denominator <= 0) throw new RangeError('乘数参数超出范围');
  return (1 + currencyRatio) / denominator;
}

export function chapter14Scenario() {
  const currency = 3000;
  const deposits = 8000;
  const excessReserves = 120;
  const requiredReserveRatio = .11;
  const currencyRatio = currency / deposits;
  const excessReserveRatio = excessReserves / deposits;
  return {currency, deposits, excessReserves, requiredReserveRatio, currencyRatio, excessReserveRatio, multiplier: moneyMultiplier({requiredReserveRatio, currencyRatio, excessReserveRatio})};
}
