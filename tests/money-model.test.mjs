import test from 'node:test';
import assert from 'node:assert/strict';
import {checkInvariants, stateAt} from '../models/finance-models.mjs';
import {bondPrice, chapter4RateShockScenario, chapter4Scenario, exactFisher, holdingReturn} from '../models/bond-model.mjs';
import {chapter14Scenario, moneyMultiplier, simpleDepositExpansion} from '../models/money-supply-model.mjs';
import {bondMarketShift, gordonPrice, linearBondEquilibrium, moneyMeasures, onePeriodStockPrice, termYield, yieldCurveDecomposition} from '../models/market-models.mjs';
import {bankLiquidityAfterOutflow, borrowerProjectChoice, capitalAdequacy, durationNetWorthChange, expectedDomesticReturn, expenditureMultiplier, fisherRealRate, quantityEquation, reserveMarketScenario, taylorRate, teachingCapitalStress, transmissionShock} from '../models/macro-models.mjs';
import fs from 'node:fs/promises';
import {labCase, readingLab} from '../models/reading-labs.mjs';

test('职业和附录算例固定单位，国际案例按两国和阶段判别', () => {
  assert.deepEqual(labCase('loan',1).values.at(-1),['利息增量','0 元']);
  assert.deepEqual(labCase('loan',0).values.at(-1),['利息增量','2000 元']);
  assert.equal(labCase('gdp',0).correct,0);
  assert.equal(labCase('gdp',2).values.at(-1)[1],'10%（基期指数 100）');
  assert.equal(labCase('gdp',2).values[0][1],'2.2 × 110 = 242 元');
  assert.match(labCase('cycles',1).why,/需求收缩足够强/);
  assert.match(labCase('cycles',2).why,/增速放缓/);
});


test('贴现和乘数用数学分数排版，准备金需求达到走廊两端', async () => {
  const units = JSON.parse(await fs.readFile(new URL('../data/units.json',import.meta.url)));
  for(const chart of ['bond-sale-price','money-multiplier','gordon']){
    assert.match(units.flatMap(u=>u.steps).find(s=>s.chart===chart).equations,/<mfrac>/);
  }
  assert.match(units.find(u=>u.id==='chapter4-bond-pricing').practice.workings[3],/<mfrac>/);
  const {sample} = reserveMarketScenario({initialReserves:300,purchase:200});
  assert.equal(sample.at(-1).rate,1);
  assert.equal(sample[0].rate,5);
});


test('存款与贷款模型保持账户配对', () => {
  for (const step of [0, 1, 2]) {
    const checks = checkInvariants(step);
    assert.equal(checks.residentPreserved, true);
    assert.equal(checks.loanPairMatches, true);
    assert.equal(checks.bankTransactionBalances, true);
  }
  assert.deepEqual(stateAt(1).bank, {cash: 100, loans: 0, deposits: 100});
  assert.deepEqual(stateAt(2).bank, {cash: 20, loans: 80, deposits: 100});
});


test('第 8 章净值约束模型保持总投资固定并改变风险激励', () => {
  const noEquity = borrowerProjectChoice({investment:100,netWorth:0,interestRate:.1,safeRevenue:120,riskySuccessRevenue:210,riskySuccessProbability:.25});
  const withEquity = borrowerProjectChoice({investment:100,netWorth:30,interestRate:.1,safeRevenue:120,riskySuccessRevenue:210,riskySuccessProbability:.25});
  assert.equal(noEquity.debt, 100);
  assert.equal(noEquity.repayment.toFixed(0), '110');
  assert.equal(noEquity.safeProfit.toFixed(1), '10.0');
  assert.equal(noEquity.riskyExpectedProfit.toFixed(1), '25.0');
  assert.equal(noEquity.preferred, 'risky');
  assert.equal(withEquity.debt, 70);
  assert.equal(withEquity.repayment.toFixed(0), '77');
  assert.equal(withEquity.safeProfit.toFixed(1), '13.0');
  assert.equal(withEquity.riskyExpectedProfit.toFixed(1), '3.3');
  assert.equal(withEquity.preferred, 'safe');
});


test('第 4 章债券价格、持有期回报和费雪关系可复算', () => {
  assert.equal(bondPrice({face: 1000, couponRate: .08, yieldRate: .08, years: 3}).toFixed(2), '1000.00');
  const lowerYield = bondPrice({face: 1000, couponRate: .08, yieldRate: .06, years: 3});
  const higherYield = bondPrice({face: 1000, couponRate: .08, yieldRate: .10, years: 3});
  assert.ok(lowerYield > higherYield);
  const scenario = chapter4Scenario();
  assert.equal(scenario.coupon, 80);
  assert.equal(scenario.salePrice.toFixed(2), '965.29');
  assert.equal(scenario.returnRate.toFixed(4), '0.1003');
  assert.equal(holdingReturn({purchasePrice: 950, coupon: 80, salePrice: scenario.salePrice}), scenario.returnRate);
  assert.equal(exactFisher({realRate: .02, expectedInflation: .06}).toFixed(4), '0.0812');
  const shock = chapter4RateShockScenario();
  assert.equal(shock.shortReturnRate.toFixed(3), '0.100');
  assert.equal(shock.longSalePrice.toFixed(2), '596.90');
  assert.equal(shock.longCapitalGainRate.toFixed(4), '-0.4031');
  assert.equal(shock.longReturnRate.toFixed(4), '-0.3031');
});


test('第 14 章简单存款扩张与一般货币乘数分开复算', () => {
  const simple = simpleDepositExpansion({initialDeposit:500000,requiredReserveRatio:.10});
  assert.deepEqual(simple,{deposits:5000000,requiredReserves:500000,loans:4500000,multiplier:10});
  const scenario = chapter14Scenario();
  assert.equal(scenario.currencyRatio,.375);
  assert.equal(scenario.excessReserveRatio,.015);
  assert.equal(scenario.multiplier,2.75);
  assert.ok(moneyMultiplier({requiredReserveRatio:.11,currencyRatio:.5,excessReserveRatio:.02}) < moneyMultiplier({requiredReserveRatio:.11,currencyRatio:.2,excessReserveRatio:.01}));
  assert.throws(()=>simpleDepositExpansion({initialDeposit:1,requiredReserveRatio:0}),RangeError);
});


test('第 3、5、6、7 章的货币、债券供求、期限结构与股票估值可复算', () => {
  assert.deepEqual(moneyMeasures({cash:300,demandDeposits:700,nearMoney:1500}), {M0:300,M1:1000,M2:2500});
  assert.throws(() => moneyMeasures({cash:-1,demandDeposits:0,nearMoney:0}), RangeError);
  assert.deepEqual(bondMarketShift('expectedInflationUp'), {demand:'left',supply:'right',price:'down',interest:'up'});
  const bondEquilibrium = linearBondEquilibrium({demandIntercept:1000,supplyIntercept:700,slope:.5,face:1000});
  assert.deepEqual({quantity:bondEquilibrium.quantity,price:bondEquilibrium.price},{quantity:300,price:850});
  assert.equal(bondEquilibrium.yieldRate.toFixed(4),'0.1765');
  assert.equal(termYield([.03,.05]).toFixed(3), '0.040');
  assert.equal(termYield([.03,.05],.006).toFixed(3), '0.046');
  const curve = yieldCurveDecomposition([.02,.03,.04,.06,.07],[.02,.03,.05,.06,.08]);
  assert.deepEqual(curve.expectedAverages.map(value => Number((value*100).toFixed(2))),[2,2.5,3,3.75,4.4]);
  assert.deepEqual(curve.liquidityPremiums.map(value => Number((value*100).toFixed(2))),[0,.5,2,2.25,3.6]);
  assert.equal(onePeriodStockPrice({dividend:1,salePrice:20,requiredReturn:.15}).toFixed(2), '18.26');
  assert.equal(gordonPrice({lastDividend:3,growth:.07,requiredReturn:.18}).toFixed(2), '29.18');
  assert.throws(() => gordonPrice({lastDividend:3,growth:.18,requiredReturn:.18}), RangeError);
});


test('银行管理、政策规则、外汇、数量方程与 IS 计算可独立复算', () => {
  assert.equal(capitalAdequacy({capital:5,riskWeightedAssets:45}).toFixed(4), '0.1111');
  assert.equal(taylorRate({neutralRealRate:.02,inflation:.03,inflationTarget:.02,outputGap:-.02}).toFixed(3), '0.045');
  assert.equal(expectedDomesticReturn({domesticInterest:.04,expectedAppreciation:.02}).toFixed(2), '0.06');
  assert.equal(quantityEquation({velocity:4,price:2,output:5}), 2.5);
  assert.equal(quantityEquation({money:5,price:3,output:5}), 3);
  assert.equal(expenditureMultiplier(.8).toFixed(0), '5');
  assert.equal(fisherRealRate({nominalRate:.05,expectedInflation:.02}).toFixed(4), '0.0294');
  assert.deepEqual(durationNetWorthChange({assets:10000,liabilities:9000,assetDuration:4,liabilityDuration:3,rateChange:-.02}), {assetChange:800,liabilityChange:540,netWorthChange:260});
  assert.deepEqual(teachingCapitalStress({assets:1000,liabilities:900,loss:40,minimumEquityAssetRatio:.08}), {
    equityBefore:100,
    assetsAfterLoss:960,
    equityAfterLoss:60,
    equityAssetRatioAfterLoss:.0625,
    maximumAssets:750,
    requiredAssetShrink:210
  });
});


test('优先章节账表、准备金市场与传导模型保持不变量', () => {
  const bank=bankLiquidityAfterOutflow({reserves:300,securities:400,loans:1300,deposits:1800,outflow:500});
  assert.deepEqual(bank,{reserves:0,securities:200,loans:1300,deposits:1300,securitiesSale:200,assetsBefore:2000,assetsAfter:1500});
  assert.equal(bank.assetsAfter-bank.deposits,200);
  const reserveMarket=reserveMarketScenario({initialReserves:300,purchase:200});
  assert.deepEqual({beforeReserves:reserveMarket.beforeReserves,afterReserves:reserveMarket.afterReserves,beforeRate:reserveMarket.beforeRate,afterRate:reserveMarket.afterRate,floor:reserveMarket.floor,ceiling:reserveMarket.ceiling},{beforeReserves:300,afterReserves:500,beforeRate:5,afterRate:3,floor:1,ceiling:5});
  assert.ok(reserveMarket.sample.length >= 2);
  assert.equal(reserveMarket.sample.find(point=>point.reserves===300).rate,reserveMarket.beforeRate);
  assert.equal(reserveMarket.sample.find(point=>point.reserves===500).rate,reserveMarket.afterRate);
  assert.ok(reserveMarket.sample.every(point=>point.rate>=reserveMarket.floor&&point.rate<=reserveMarket.ceiling));
  const full=transmissionShock({nominalBefore:.05,nominalAfter:.03,expectedInflation:.02,investmentSensitivity:2,baselineInvestment:100,bankPassThrough:1});
  const tight=transmissionShock({nominalBefore:.05,nominalAfter:.03,expectedInflation:.02,investmentSensitivity:2,baselineInvestment:100,bankPassThrough:.35});
  assert.equal(full.beforeInvestment,tight.beforeInvestment);
  assert.ok(full.deltaInvestment>tight.deltaInvestment);
  assert.equal(tight.deltaInvestment.toFixed(6),(full.deltaInvestment*.35).toFixed(6));
});

test('25 章的课程阅读、题解与教材页码可逐项对应', async () => {
  const load = async name => JSON.parse(await fs.readFile(new URL('../data/' + name + '.json', import.meta.url), 'utf8'));
  const [units, book] = await Promise.all([load('units'), load('book-map')]);
  assert.equal(units.length, 29);
  assert.equal(units.reduce((count, unit) => count + unit.steps.length, 0), 95);
  assert.equal(book.chapters.length, 25);
  const supplemental = [];
  for (const chapter of book.chapters) {
    const chapterUnits = units.filter(unit => Number(unit.chapter.match(/\d+/)[0]) === chapter.no);
    assert.ok(chapterUnits.length);
    for (const unit of chapterUnits) {
      assert.ok(unit.source && unit.practice.answer.length && unit.practice.choices.some(choice => choice.id === unit.practice.correct));
      for (const step of unit.steps) {
        assert.ok(step.scene.given && step.prediction.choices.some(option => option.id === step.prediction.correct));
      }
    }
    for (const section of chapter.readings) {
      assert.equal(section.pdfPage, section.page + 12);
      assert.ok(section.html && /<(?:p|dl|ol|ul)[ >]/.test(section.html));
      if (section.origin === '本版补读') {
        supplemental.push([chapter.no, section.id]);
        assert.ok(readingLab(chapter.no,section.id));
      }
    }
  }
  assert.equal(book.chapters.flatMap(chapter => chapter.readings).length, 138);
  assert.deepEqual(supplemental, [[1,'s5'],[1,'s7'],[1,'s8'],[1,'s9'],[1,'s10'],[1,'s11'],[22,'s7']]);
});
