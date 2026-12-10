export function moneyMeasures({cash, demandDeposits, nearMoney}) {
  if ([cash,demandDeposits,nearMoney].some(value => value < 0)) throw new RangeError('货币层次分项不能为负');
  return {M0:cash, M1:cash+demandDeposits, M2:cash+demandDeposits+nearMoney};
}

const shifts = {
  expectedInflationUp:{demand:'left',supply:'right',price:'down',interest:'up'},
  wealthDown:{demand:'left',supply:'same',price:'down',interest:'up'},
  bondLiquidityUp:{demand:'right',supply:'same',price:'up',interest:'down'},
  bondRiskUp:{demand:'left',supply:'same',price:'down',interest:'up'}
};
export function bondMarketShift(shock) {
  if (!shifts[shock]) throw new RangeError('未知债券市场冲击');
  return shifts[shock];
}

export function linearBondEquilibrium({demandIntercept, supplyIntercept, slope = .5, face = 1000}) {
  if (![demandIntercept, supplyIntercept, slope, face].every(Number.isFinite)) throw new TypeError('债券市场参数必须是有限数值');
  if (slope <= 0 || face <= 0 || demandIntercept <= supplyIntercept) throw new RangeError('债券市场参数不能形成正交易量均衡');
  const quantity = (demandIntercept - supplyIntercept) / (2 * slope);
  const price = demandIntercept - slope * quantity;
  if (price <= 0) throw new RangeError('均衡债券价格必须为正');
  return {quantity, price, yieldRate: (face - price) / price};
}

export function termYield(expectedShortRates, liquidityPremium = 0) {
  if (!expectedShortRates.length) throw new RangeError('至少需要一期短期利率预期');
  return expectedShortRates.reduce((sum, value) => sum + value, 0) / expectedShortRates.length + liquidityPremium;
}

export function yieldCurveDecomposition(expectedShortRates, observedYields) {
  if (!expectedShortRates.length || expectedShortRates.length !== observedYields.length) throw new RangeError('预期短期利率与观测长期利率必须等长且非空');
  if (![...expectedShortRates, ...observedYields].every(Number.isFinite)) throw new TypeError('收益率必须是有限数值');
  const expectedAverages = expectedShortRates.map((_, index) => termYield(expectedShortRates.slice(0, index + 1)));
  return {
    expectedAverages,
    liquidityPremiums: observedYields.map((value, index) => value - expectedAverages[index])
  };
}

export function onePeriodStockPrice({dividend, salePrice, requiredReturn}) {
  if (requiredReturn <= -1) throw new RangeError('必要回报率无效');
  return (dividend + salePrice) / (1 + requiredReturn);
}

export function gordonPrice({lastDividend, growth, requiredReturn}) {
  if (requiredReturn <= growth) throw new RangeError('必要回报率必须高于永续增长率');
  return lastDividend * (1 + growth) / (requiredReturn - growth);
}
