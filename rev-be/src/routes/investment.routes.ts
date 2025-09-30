import express from "express";
import { investmentController } from "../controllers/investment.controller";
import {
  authenticateToken,
  authorizeRoles,
} from "../middleware/auth.middleware";

const router = express.Router();

// @ts-ignore
router.post("/", investmentController.createInvestment);
// @ts-ignore
router.get("/", investmentController.getInvestmentInfo);
// @ts-ignore
router.delete(
  "/:id",
  authenticateToken,
  authorizeRoles(["ADMIN"]),
  investmentController.deleteInvestment,
);

export default router;
