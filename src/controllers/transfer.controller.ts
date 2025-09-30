import { Request, Response, RequestHandler, NextFunction } from "express";
import { transferTokens } from "../services/transfer.service";

export const handleTransfer: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const {
      tokenAddress,
      senderAddress,
      recipientAddress,
      amount,
      tokenForwarderContractAddress,
      userId,
    } = req.body;

    console.log("--- TRANSFER REQUEST RECEIVED ---");
    console.log("userId:", userId, `(Тип: ${typeof userId})`);
    console.log(
      "tokenForwarderContractAddress:",
      tokenForwarderContractAddress,
      `(Тип: ${typeof tokenForwarderContractAddress})`,
    );
    console.log("---------------------------------");

    if (
      !tokenAddress ||
      !senderAddress ||
      !recipientAddress ||
      !amount ||
      !tokenForwarderContractAddress ||
      !userId
    ) {
      res.status(400).json({
        success: false,
        error:
          "tokenAddress, senderAddress, recipientAddress, amount, tokenForwarderContractAddress, and userId are required",
      });
      return;
    }

    const receipt = await transferTokens(
      tokenAddress,
      senderAddress,
      recipientAddress,
      amount,
      tokenForwarderContractAddress,
      userId,
    );

    const replacer = (key: string, value: any) =>
      typeof value === "bigint" ? value.toString() : value;

    res.setHeader("Content-Type", "application/json");

    res
      .status(200)
      .send(JSON.stringify({ success: true, receipt: receipt }, replacer));
  } catch (error: any) {
    console.error("Transfer error in controller:", error);
    res.status(500).json({
      success: false,
      error: error.message || "An unexpected error occurred",
    });
  }
};
