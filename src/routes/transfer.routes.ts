import express from "express";
import { handleTransfer } from "../controllers/transfer.controller";

const router = express.Router();

router.post("/transfer", handleTransfer);

export default router;
