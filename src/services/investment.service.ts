import { PrismaClient } from "@prisma/client";
import { calculateProfit } from "../lib/utils";

const prisma = new PrismaClient();

interface CreateInvestmentData {
  amount: string;
  tokenName: string;
  dailyInterest: number;
  unlockDate: Date;
  investorAddress: string;
  duration: string;
}

interface InvestmentInfo {
  id: number;
  amount: string;
  tokenName: string;
  dailyInterest: number;
  unlockDate: Date;
  investorAddress: string;
  createdAt: Date;
  updatedAt: Date;
  profit: string;
  duration: string;
  profitUnlockTime?: Date;
}

export class InvestmentService {
  async createInvestment(data: CreateInvestmentData) {
    return prisma.investment.create({
      data: {
        amount: data.amount,
        tokenName: data.tokenName,
        dailyInterest: data.dailyInterest,
        unlockDate: data.unlockDate,
        investorAddress: data.investorAddress,
        duration: data.duration,
      },
    });
  }

  async findInvestment(
    investorAddress: string,
    tokenName: string,
    duration: string,
  ) {
    return prisma.investment.findFirst({
      where: {
        AND: [
          { investorAddress: investorAddress },
          { tokenName: tokenName },
          { duration: duration },
        ],
      },
    });
  }

  async updateExistingInvestment(
    id: number,
    newAmountToAdd: string,
    newUnlockDate: Date,
  ) {
    const existingInvestment = await prisma.investment.findUnique({
      where: { id: id },
      select: { amount: true },
    });

    if (!existingInvestment) {
      throw new Error(`Инвестиция с ID ${id} не найдена.`);
    }

    const currentAmount = parseFloat(existingInvestment.amount);
    const amountToAdd = parseFloat(newAmountToAdd);
    const updatedAmount = (currentAmount + amountToAdd).toString();

    return prisma.investment.update({
      where: { id: id },
      data: { amount: updatedAmount, unlockDate: newUnlockDate },
    });
  }

  async updateInvestmentUnlockDate(id: number, unlockDate: Date) {
    return prisma.investment.update({
      where: { id: id },
      data: { unlockDate: unlockDate },
    });
  }

  async updateInvestmentProfit(id: number, profit: string) {
    console.log(`Попытка обновить профит для ID ${id} на значение: ${profit}`);

    return prisma.investment.update({
      where: { id: id },
      data: { profit: profit },
    });
  }

  async getInvestmentInfo(investorAddress: string): Promise<any> {
    const investments = await prisma.investment.findMany({
      where: { investorAddress },
    });

    const groupedInvestments: Record<string, InvestmentInfo[]> = {};
    investments.forEach((investment) => {
      if (!groupedInvestments[investment.tokenName]) {
        groupedInvestments[investment.tokenName] = [];
      }
      groupedInvestments[investment.tokenName].push({
        ...investment,
        profit: investment.profit,
        profitUnlockTime: investment.unlockDate,
      });
    });

    return groupedInvestments;
  }

  async deleteInvestment(id: number) {
    return prisma.investment.delete({
      where: { id: id },
    });
  }
}
