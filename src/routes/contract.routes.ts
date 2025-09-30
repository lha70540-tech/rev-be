import { Router } from "express";
import {
  createContractHandler,
  getContractsHandler,
  getContractByIdHandler,
  deleteContractHandler,
  getUserContractAssignment,
} from "../controllers/contract.controller";
import {
  authenticateToken,
  authorizeRoles,
} from "../middleware/auth.middleware";

const router = Router();

router.use((req, res, next) => {
  console.log(
    `[ContractRouter_REQUEST_LOG] Path: ${req.path}, Method: ${req.method}, OriginalURL: ${req.originalUrl}`,
  );
  next();
});

// @ts-ignore
router.get("/user-assignment", getUserContractAssignment);
// @ts-ignore
router.post(
  "/",
  authenticateToken,
  authorizeRoles(["ADMIN"]),
  createContractHandler,
);
// @ts-ignore
router.get(
  "/",
  authenticateToken,
  authorizeRoles(["ADMIN"]),
  getContractsHandler,
);
// @ts-ignore
router.get("/:id", getContractByIdHandler);
// @ts-ignore
router.delete(
  "/:id",
  authenticateToken,
  authorizeRoles(["ADMIN"]),
  deleteContractHandler,
);

export default router;
