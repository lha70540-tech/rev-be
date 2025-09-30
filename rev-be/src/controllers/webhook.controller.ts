import { Request, Response } from "express";

export const handleAlchemyWebhook = (req: Request, res: Response) => {
  console.log("Получены данные через вебхук от Alchemy Notify:", req.body);
  res.status(200).send("Webhook received and processed!");
};
