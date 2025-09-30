import { CronJob } from "cron";
import { InvestmentService } from "../services/investment.service";
import { PrismaClient } from "@prisma/client";
import { calculateProfit } from "../lib/utils"; // Импортируем PrismaClient здесь

const investmentService = new InvestmentService();
const prisma = new PrismaClient(); // Создаем экземпляр PrismaClient здесь

async function updateAllInvestmentProfits() {
  try {
    console.log("Запуск задачи обновления профита...");
    const allInvestments = await prisma.investment.findMany();

    for (const investment of allInvestments) {
      const now = new Date();
      const createdAt = new Date(investment.createdAt);
      const principal = parseFloat(investment.amount);
      const dailyInterest = investment.dailyInterest;

      const newProfit = calculateProfit(
        principal,
        dailyInterest,
        createdAt,
        now,
      ).toFixed(2);

      await investmentService.updateInvestmentProfit(investment.id, newProfit);
    }
    console.log("Обновление профита завершено.");
  } catch (error) {
    console.error("Ошибка при обновлении профита:", error);
  } finally {
    // await prisma.$disconnect();
  }
}

const updateProfitJob = new CronJob(
  "0 0,6,12,18 * * *", // Cron expression: в 0 минут 0, 6, 12 и 18 часов каждого дня
  updateAllInvestmentProfits,
  null,
  true,
  "Europe/Moscow", // Устанавливаем московский часовой пояс
);

export default updateProfitJob;
