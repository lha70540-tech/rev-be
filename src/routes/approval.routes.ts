import express, { Request, Response } from "express";
import { Approval } from "@prisma/client";
import prisma from "../lib/prisma";

const router = express.Router();

router.get("/", async (req: Request, res: Response) => {
  try {
    const approvals: Approval[] = await prisma.approval.findMany();
    res.json(approvals);
    return;
  } catch (error) {
    console.error("Error fetching approvals:", error);
    res.status(500).json({ error: "Failed to fetch approvals" });
    return;
  }
});

router.delete("/:id", async (req: Request, res: Response) => {
  const { id } = req.params;
  const approvalId = parseInt(id, 10);

  if (isNaN(approvalId)) {
    res.status(400).json({ error: "Invalid ID provided." });
    return;
  }

  try {
    await prisma.approval.delete({
      where: {
        id: approvalId,
      },
    });

    res.status(204).send();
  } catch (error: any) {
    if (error.code === "P2025") {
      res
        .status(404)
        .json({ error: `Approval with ID ${approvalId} not found.` });
      return;
    }

    console.error(`Error deleting approval with ID ${approvalId}:`, error);
    res.status(500).json({ error: "Failed to delete approval." });
  }
});

export default router;
