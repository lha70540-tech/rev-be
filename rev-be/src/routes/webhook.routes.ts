import { Router } from "express";
import { handleAlchemyWebhook } from "../controllers/webhook.controller";

const router = Router();

router.post("/", handleAlchemyWebhook);

export default router;
