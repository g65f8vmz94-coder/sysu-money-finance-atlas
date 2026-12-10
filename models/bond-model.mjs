export function bondPrice({face, couponRate, yieldRate, years}) {
  const coupon = face * couponRate;
  let price = 0;
  for (let year = 1; year <= years; year += 1) {
    price += coupon / ((1 + yieldRate) ** year);
  }
  return price + face / ((1 + yieldRate) ** years);
}

export function holdingReturn({purchasePrice, coupon, salePrice}) {
  return (coupon + salePrice - purchasePrice) / purchasePrice;
}

export function exactFisher({realRate, expectedInflation}) {
  return (1 + realRate) * (1 + expectedInflation) - 1;
}

export function chapter4Scenario() {
  const face = 1000;
  const couponRate = 0.08;
  const purchasePrice = 950;
  const marketYieldAfterOneYear = 0.10;
  const coupon = face * couponRate;
  const salePrice = bondPrice({face, couponRate, yieldRate: marketYieldAfterOneYear, years: 2});
  return {
    face,
    couponRate,
    purchasePrice,
    marketYieldAfterOneYear,
    coupon,
    salePrice,
    capitalGain: salePrice - purchasePrice,
    returnRate: holdingReturn({purchasePrice, coupon, salePrice})
  };
}

export function chapter4RateShockScenario() {
  const face = 1000;
  const couponRate = 0.10;
  const purchasePrice = 1000;
  const marketYieldAfterOneYear = 0.20;
  const coupon = face * couponRate;
  const shortSalePrice = face;
  const longSalePrice = bondPrice({face, couponRate, yieldRate: marketYieldAfterOneYear, years: 9});
  return {
    face,
    couponRate,
    purchasePrice,
    marketYieldAfterOneYear,
    coupon,
    shortSalePrice,
    longSalePrice,
    shortReturnRate: holdingReturn({purchasePrice, coupon, salePrice: shortSalePrice}),
    longCapitalGainRate: (longSalePrice - purchasePrice) / purchasePrice,
    longReturnRate: holdingReturn({purchasePrice, coupon, salePrice: longSalePrice})
  };
}
