import express from "express";
import {
  registerAdmin,
  loginAdmin,
  refreshAdminToken,
  logoutAdmin,
} from "../controllers/auth.controller";
import { authenticateToken } from "../middleware/auth.middleware";

const router = express.Router();

// @ts-ignore
router.post("/register", registerAdmin);
// @ts-ignore
router.post("/login", loginAdmin);
// @ts-ignore
router.post("/token/refresh", refreshAdminToken);
// @ts-ignore
router.post("/logout", authenticateToken, logoutAdmin);

export default router;
