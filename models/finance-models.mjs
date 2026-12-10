export const initial = {
  resident: {cash: 100, deposit: 0},
  bank: {cash: 0, loans: 0, deposits: 0},
  firm: {cash: 0, loan: 0}
};

export function stateAt(step) {
  if (step === 0) return structuredClone(initial);
  if (step === 1) {
    return {
      resident: {cash: 0, deposit: 100},
      bank: {cash: 100, loans: 0, deposits: 100},
      firm: {cash: 0, loan: 0}
    };
  }
  return {
    resident: {cash: 0, deposit: 100},
    bank: {cash: 20, loans: 80, deposits: 100},
    firm: {cash: 80, loan: 80}
  };
}

export function checkInvariants(step) {
  const state = stateAt(step);
  const residentTotal = state.resident.cash + state.resident.deposit;
  const bankAssets = state.bank.cash + state.bank.loans;
  const bankLiabilities = state.bank.deposits;
  const firmNet = state.firm.cash - state.firm.loan;
  return {
    residentTotal,
    bankAssets,
    bankLiabilities,
    bankEquityDelta: bankAssets - bankLiabilities,
    firmNet,
    residentPreserved: residentTotal === 100,
    bankTransactionBalances: step === 0 || bankAssets === bankLiabilities,
    loanPairMatches: state.bank.loans === state.firm.loan
  };
}

export const routeLabels = {
  direct: ['居民/储蓄者', '金融市场', '企业/借款者'],
  indirect: ['居民/储蓄者', '银行发行存款', '银行发放贷款', '企业/借款者']
};
