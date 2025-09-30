import { ethers } from "ethers";

export function isValidAddress(address: string): boolean {
  try {
    return ethers.isAddress(address);
  } catch (error) {
    return false;
  }
}

export function calculateProfit(
  principal: number,
  dailyInterest: number,
  startDate: Date,
  endDate: Date,
): number {
  const days =
    (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24);
  const profit = principal * (dailyInterest / 100) * days;
  return profit;
}
