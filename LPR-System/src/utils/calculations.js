export function calculateAge(dob) {
  if (!dob) return '';
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return '';

  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age -= 1;
  }
  return age >= 0 ? age : '';
}

export function calculateExpenseTotal(qty, unitPrice) {
  const q = Number(qty) || 0;
  const p = Number(unitPrice) || 0;
  return q * p;
}

export function calculateProjectCost(expenses) {
  if (!Array.isArray(expenses)) return 0;
  return expenses.reduce((sum, item) => {
    const qty = Number(item?.quantity) || 0;
    const unitPrice = Number(item?.unitPrice) || 0;
    const computed = item?.quantity !== undefined && item?.unitPrice !== undefined
      ? qty * unitPrice
      : Number(item?.totalCost) || 0;
    return sum + computed;
  }, 0);
}

export function calculateFundingGap(totalCost, loanRequested, ownContribution) {
  const total = Number(totalCost) || 0;
  const loan = Number(loanRequested) || 0;
  const own = Number(ownContribution) || 0;
  return total - (loan + own);
}
