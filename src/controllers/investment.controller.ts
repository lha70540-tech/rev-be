import { Request, Response } from "express";
import { isValidAddress } from "../lib/utils";
import { InvestmentService } from "../services/investment.service";

const investmentService = new InvestmentService();

export const investmentController = {
  async createInvestment(req: Request, res: Response) {
    try {
      const {
        amount,
        tokenName,
        dailyInterest,
        unlockDate: newUnlockDateStr,
        investorAddress,
        duration,
      } = req.body;

      if (
        !amount ||
        !tokenName ||
        dailyInterest === undefined ||
        !newUnlockDateStr ||
        !investorAddress ||
        !duration
      ) {
        res.status(400).json({
          message: "All required fields are not provided.",
        });
        return;
      }

      const dailyInterestFloat = parseFloat(dailyInterest);

      if (isNaN(dailyInterestFloat)) {
        res.status(400).json({
          message: "Invalid format for dailyInterest. Expected a number.",
        });
        return;
      }

      if (!isValidAddress(investorAddress)) {
        res.status(400).json({ message: "req" });
        return;
      }

      const existingInvestment = await investmentService.findInvestment(
        investorAddress,
        tokenName,
        duration,
      );

      const newUnlockDate = new Date(newUnlockDateStr);

      let updatedInvestment;

      if (existingInvestment) {
        updatedInvestment = await investmentService.updateExistingInvestment(
          existingInvestment.id,
          amount,
          newUnlockDate,
        );
        res.status(200).json({
          message: "req",
          investment: updatedInvestment,
        });
        return;
      } else {
        const newInvestment = await investmentService.createInvestment({
          amount,
          tokenName,
          dailyInterest: dailyInterestFloat,
          unlockDate: newUnlockDate,
          investorAddress,
          duration,
        });
        res.status(201).json(newInvestment);
        return;
      }
    } catch (error: any) {
      console.error(error);
      res.status(500).json({ message: "error" });
      return;
    }
  },

  async getInvestmentInfo(req: Request, res: Response) {
    try {
      const { investorAddress } = req.query;

      if (!investorAddress || typeof investorAddress !== "string") {
        res.status(400).json({ message: "req" });
        return;
      }

      if (!isValidAddress(investorAddress)) {
        res.status(400).json({ message: "req" });
        return;
      }

      const groupedInvestments =
        await investmentService.getInvestmentInfo(investorAddress);

      res.status(200).json(groupedInvestments);
      return;
    } catch (error: any) {
      console.error(error);
      res.status(500).json({ message: "error" });
      return;
    }
  },

  async deleteInvestment(req: Request, res: Response) {
    try {
      const { id } = req.params;

      if (!id) {
        res.status(400).json({ message: "Investment ID is required." });
        return;
      }

      const investmentId = parseInt(id, 10);

      if (isNaN(investmentId)) {
        res.status(400).json({ message: "Invalid Investment ID." });
        return;
      }

      await investmentService.deleteInvestment(investmentId);

      res
        .status(200)
        .json({ message: `Investment with ID ${id} successfully deleted.` });
      return;
    } catch (error: any) {
      console.error("Error deleting investment:", error);
      if (error.code === "P2025") {
        res
          .status(404)
          .json({ message: `Investment with ID ${req.params.id} not found.` });
        return;
      }
      res.status(500).json({ message: "Failed to delete investment." });
      return;
    }
  },
};
