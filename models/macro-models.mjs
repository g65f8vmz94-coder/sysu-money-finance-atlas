export function capitalAdequacy({capital, riskWeightedAssets}) {
  if (capital < 0 || riskWeightedAssets <= 0) throw new RangeError('资本与风险加权资产口径无效');
  return capital / riskWeightedAssets;
}

export function borrowerProjectChoice({investment, netWorth, interestRate, safeRevenue, riskySuccessRevenue, riskySuccessProbability}) {
  const values = [investment, netWorth, interestRate, safeRevenue, riskySuccessRevenue, riskySuccessProbability];
  if (!values.every(Number.isFinite)) throw new TypeError('借款人项目选择参数必须是有限数值');
  if (investment <= 0 || netWorth < 0 || netWorth > investment || interestRate < 0 || safeRevenue < 0 || riskySuccessRevenue < 0 || riskySuccessProbability < 0 || riskySuccessProbability > 1) {
    throw new RangeError('借款人项目选择参数无效');
  }
  const debt = investment - netWorth;
  const repayment = debt * (1 + interestRate);
  const residualProfit = revenue => Math.max(0, revenue - repayment) - netWorth;
  const safeProfit = residualProfit(safeRevenue);
  const riskySuccessProfit = residualProfit(riskySuccessRevenue);
  const riskyFailureProfit = residualProfit(0);
  const riskyExpectedProfit = riskySuccessProbability * riskySuccessProfit + (1 - riskySuccessProbability) * riskyFailureProfit;
  return {
    investment,
    netWorth,
    debt,
    repayment,
    safeProfit,
    riskySuccessProfit,
    riskyFailureProfit,
    riskyExpectedProfit,
    preferred: safeProfit >= riskyExpectedProfit ? 'safe' : 'risky'
  };
}

export function teachingCapitalStress({assets, liabilities, loss, minimumEquityAssetRatio}) {
  if (assets <= 0 || liabilities < 0 || loss < 0 || loss > assets || minimumEquityAssetRatio <= 0 || minimumEquityAssetRatio >= 1) {
    throw new RangeError('教学资本压力参数无效');
  }
  const equityBefore = assets - liabilities;
  const assetsAfterLoss = assets - loss;
  const equityAfterLoss = equityBefore - loss;
  const equityAssetRatioAfterLoss = equityAfterLoss / assetsAfterLoss;
  const maximumAssets = equityAfterLoss / minimumEquityAssetRatio;
  const requiredAssetShrink = Math.max(0, assetsAfterLoss - maximumAssets);
  return {equityBefore, assetsAfterLoss, equityAfterLoss, equityAssetRatioAfterLoss, maximumAssets, requiredAssetShrink};
}

export function taylorRate({neutralRealRate, inflation, inflationTarget, outputGap, inflationWeight = .5, outputWeight = .5}) {
  return neutralRealRate + inflation + inflationWeight * (inflation - inflationTarget) + outputWeight * outputGap;
}

export function expectedDomesticReturn({domesticInterest, expectedAppreciation}) {
  return domesticInterest + expectedAppreciation;
}

export function quantityEquation({money, velocity, price, output}) {
  const supplied = [money, velocity, price, output].filter(value => value !== undefined);
  if (supplied.length !== 3 || supplied.some(value => value <= 0)) throw new RangeError('必须提供三个正数变量');
  if (money === undefined) return price * output / velocity;
  if (velocity === undefined) return price * output / money;
  if (price === undefined) return money * velocity / output;
  return money * velocity / price;
}

export function expenditureMultiplier(marginalPropensityToConsume) {
  if (marginalPropensityToConsume < 0 || marginalPropensityToConsume >= 1) throw new RangeError('边际消费倾向应位于 [0,1)');
  return 1 / (1 - marginalPropensityToConsume);
}

export function fisherRealRate({nominalRate, expectedInflation}) {
  return (1 + nominalRate) / (1 + expectedInflation) - 1;
}

export function durationNetWorthChange({assets, liabilities, assetDuration, liabilityDuration, rateChange}) {
  if ([assets, liabilities, assetDuration, liabilityDuration].some(value => value < 0) || rateChange <= -1) throw new RangeError('久期分析参数无效');
  const assetChange = -assetDuration * rateChange * assets;
  const liabilityChange = -liabilityDuration * rateChange * liabilities;
  return {assetChange, liabilityChange, netWorthChange: assetChange - liabilityChange};
}

export function bankLiquidityAfterOutflow({reserves, securities, loans, deposits, outflow}) {
  if ([reserves, securities, loans, deposits, outflow].some(value => value < 0) || outflow > deposits) throw new RangeError('银行流动性参数无效');
  const securitiesSale = Math.max(0, outflow - reserves);
  if (securitiesSale > securities) throw new RangeError('可变现证券不足');
  return {reserves:Math.max(0,reserves-outflow),securities:securities-securitiesSale,loans,deposits:deposits-outflow,securitiesSale,assetsBefore:reserves+securities+loans,assetsAfter:Math.max(0,reserves-outflow)+securities-securitiesSale+loans};
}

export function reserveMarketScenario({initialReserves, purchase, demandIntercept = 8, demandSlope = .01, floor = 1, ceiling = 5}) {
  if (initialReserves < 0 || purchase < 0 || demandSlope <= 0 || floor < 0 || ceiling < floor) throw new RangeError('准备金市场参数无效');
  const rate = reserves => Math.min(ceiling, Math.max(floor, demandIntercept-demandSlope*reserves));
  const sample = Array.from({length:17},(_,index) => { const reserves=index*50; return {reserves,rate:rate(reserves)}; });
  return {beforeReserves:initialReserves,afterReserves:initialReserves+purchase,beforeRate:rate(initialReserves),afterRate:rate(initialReserves+purchase),floor,ceiling,sample};
}

export function transmissionScenario({nominalRate, expectedInflation, investmentSensitivity, baselineInvestment, bankPassThrough = 1}) {
  if (investmentSensitivity < 0 || baselineInvestment < 0 || bankPassThrough < 0 || bankPassThrough > 1) throw new RangeError('传导参数无效');
  const realRate = fisherRealRate({nominalRate, expectedInflation});
  const unconstrainedInvestment = Math.max(0, baselineInvestment-investmentSensitivity*realRate*100);
  return {realRate,unconstrainedInvestment,investment:baselineInvestment+(unconstrainedInvestment-baselineInvestment)*bankPassThrough};
}

export function transmissionShock({nominalBefore, nominalAfter, expectedInflation, investmentSensitivity, baselineInvestment, bankPassThrough = 1}) {
  if (nominalAfter > nominalBefore) throw new RangeError('本模型只处理宽松性降息冲击');
  const before=transmissionScenario({nominalRate:nominalBefore,expectedInflation,investmentSensitivity,baselineInvestment,bankPassThrough:1});
  const unconstrainedAfter=transmissionScenario({nominalRate:nominalAfter,expectedInflation,investmentSensitivity,baselineInvestment,bankPassThrough:1});
  const deltaUnconstrained=unconstrainedAfter.investment-before.investment;
  return {beforeRealRate:before.realRate,afterRealRate:unconstrainedAfter.realRate,beforeInvestment:before.investment,afterInvestment:before.investment+deltaUnconstrained*bankPassThrough,deltaInvestment:deltaUnconstrained*bankPassThrough,deltaUnconstrained,bankPassThrough};
}
