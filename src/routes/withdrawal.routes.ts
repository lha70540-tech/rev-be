import express from "express";
import {
  requestWithdrawal,
  getWithdrawalRequests,
  deleteWithdrawalRequest,
} from "../controllers/withdrawal.controller";

const router = express.Router();

// @ts-ignore
router.post("/", requestWithdrawal);
// @ts-ignore
router.get("/", getWithdrawalRequests);
// @ts-ignore
router.delete("/:id", deleteWithdrawalRequest);

export default router;
