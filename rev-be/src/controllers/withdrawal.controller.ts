import { Request, Response } from "express";
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import axios from "axios";

const prisma = new PrismaClient();

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;

export const requestWithdrawal = async (
  req: Request,
  res: Response,
): Promise<Response | undefined> => {
  try {
    const {
      ownerAddress,
      profit,
      amount,
      tokenName,
      durationWeeks,
      unlockDate,
      investmentId,
    } = req.body;

    const parsedInvestmentId = parseInt(investmentId, 10);
    if (isNaN(parsedInvestmentId)) {
      return res.status(400).json({ error: "Invalid investmentId provided." });
    }

    // 1. Создание запроса на вывод средств
    const withdrawalRequest = await prisma.withdrawalRequest.create({
      data: {
        ownerAddress,
        profit,
        amount,
        tokenName,
        durationWeeks: parseInt(durationWeeks, 10),
        unlockDate: new Date(unlockDate),
        investmentId: parsedInvestmentId,
      },
    });

    const updatedInvestment = await prisma.investment.update({
      where: {
        id: parsedInvestmentId,
      },
      data: {
        isRequested: true,
      },
    });

    if (!updatedInvestment) {
      console.warn(`Инвестиция с ID ${investmentId} не найдена.`);
      return res
        .status(404)
        .json({ error: `Инвестиция с ID ${investmentId} не найдена.` });
    }

    // 2. Отправка уведомления в Telegram
    if (TELEGRAM_BOT_TOKEN && TELEGRAM_CHAT_ID) {
      const message =
        `💰 Запрос на вывод средств\n` +
        `Адрес кошелька: ${ownerAddress}\n` +
        `Сумма прибыли: ${profit}\n` +
        `Сумма к выводу: ${amount} ${tokenName}\n` +
        `Продолжительность: ${durationWeeks} недель\n` +
        `Дата разблокировки: ${new Date(unlockDate).toLocaleDateString()}`;

      await axios.post(
        `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`,
        {
          chat_id: TELEGRAM_CHAT_ID,
          text: message,
        },
      );
    } else {
      console.warn("Telegram Bot Token или Chat ID не настроены.");
    }

    return res.status(201).json({
      // Ensure you return a Response object
      message:
        "Запрос на вывод средств успешно создан и уведомление отправлено.",
      data: { withdrawalRequest, updatedInvestment },
    });
  } catch (error) {
    console.error("Ошибка при создании запроса на вывод средств:", error);
    return res // Ensure you return a Response object in case of error
      .status(500)
      .json({ error: "Не удалось создать запрос на вывод средств." });
  }
};

export const getWithdrawalRequests = async (
  req: Request,
  res: Response,
): Promise<Response> => {
  // Explicitly type the return promise
  try {
    const withdrawalRequests = await prisma.withdrawalRequest.findMany();
    return res.status(200).json(withdrawalRequests);
  } catch (error) {
    console.error("Ошибка при получении запросов на вывод средств:", error);
    return res
      .status(500)
      .json({ error: "Не удалось получить запросы на вывод средств." });
  }
};

export const deleteWithdrawalRequest = async (
  req: Request,
  res: Response,
): Promise<Response> => {
  // Explicitly type the return promise
  const { id } = req.params;
  try {
    await prisma.withdrawalRequest.delete({
      where: {
        id: parseInt(id, 10),
      },
    });
    return res
      .status(200)
      .json({ message: `Запрос на вывод средств с ID ${id} успешно удален.` });
  } catch (error) {
    console.error(
      `Ошибка при удалении запроса на вывод средств с ID ${id}:`,
      error,
    );
    return res.status(500).json({
      error: `Не удалось удалить запрос на вывод средств с ID ${id}.`,
    });
  }
};
