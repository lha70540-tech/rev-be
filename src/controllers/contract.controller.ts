import { Request, Response } from "express";
import prisma from "../lib/prisma";
import crypto from "crypto";
import { ethers } from "ethers";
import bcrypt from "bcrypt";
import { Prisma } from "@prisma/client";

const ENCRYPTION_KEY = process.env.CONTRACT_PRIVATE_KEY_ENCRYPTION_KEY;
const IV_LENGTH = 16;

if (!ENCRYPTION_KEY || ENCRYPTION_KEY.length !== 64) {
  console.error(
    "CRITICAL: CONTRACT_PRIVATE_KEY_ENCRYPTION_KEY is missing or not a 64-character hex string (32 bytes).",
  );
  // process.exit(1); // Or handle more gracefully depending on application startup
}

function encrypt(text: string): string {
  if (!ENCRYPTION_KEY) {
    throw new Error("Encryption key is not available.");
  }
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(
    "aes-256-cbc",
    Buffer.from(ENCRYPTION_KEY, "hex"),
    iv,
  );
  let encrypted = cipher.update(text);
  encrypted = Buffer.concat([encrypted, cipher.final()]);
  return iv.toString("hex") + ":" + encrypted.toString("hex");
}

export function decrypt(text: string): string {
  if (!ENCRYPTION_KEY) {
    throw new Error("Encryption key is not available.");
  }
  const textParts = text.split(":");
  const iv = Buffer.from(textParts.shift()!, "hex");
  const encryptedText = Buffer.from(textParts.join(":"), "hex");
  const decipher = crypto.createDecipheriv(
    "aes-256-cbc",
    Buffer.from(ENCRYPTION_KEY, "hex"),
    iv,
  );
  let decrypted = decipher.update(encryptedText);
  decrypted = Buffer.concat([decrypted, decipher.final()]);
  return decrypted.toString();
}

export const createContractHandler = async (req: Request, res: Response) => {
  const { contractAddress, poolAddress, privateKey } = req.body;

  if (!contractAddress || !poolAddress || !privateKey) {
    res.status(400).json({
      error: "contractAddress, poolAddress, and privateKey are required.",
    });
    return;
  }

  try {
    const encryptedPrivateKey = encrypt(privateKey);
    const newContract = await prisma.contract.create({
      data: {
        contractAddress: contractAddress.toLowerCase(),
        poolAddress: poolAddress.toLowerCase(),
        encryptedPrivateKey,
      },
    });
    // Exclude encryptedPrivateKey from the response
    const { encryptedPrivateKey: _, ...responseData } = newContract;
    res.status(201).json(responseData);
    return;
  } catch (error: any) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      res.status(409).json({
        error:
          "A contract with this contractAddress or poolAddress already exists.",
        fields: error.meta?.target,
      });
      return;
    }
    console.error("Error creating contract:", error);
    res
      .status(500)
      .json({ error: "Failed to create contract.", details: error.message });
    return;
  }
};

export const getContractsHandler = async (req: Request, res: Response) => {
  const { assigned, unassigned } = req.query;
  let whereClause: Prisma.ContractWhereInput = {};

  if (assigned === "true") {
    whereClause = { userId: { not: null } };
  } else if (unassigned === "true") {
    whereClause = { userId: null };
  }
  // If no query param, or an unrecognized one, it fetches all.

  try {
    const contracts = await prisma.contract.findMany({
      where: whereClause,
      select: {
        // Explicitly select fields, excluding sensitive ones by default
        id: true,
        contractAddress: true,
        poolAddress: true,
        userId: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    res.status(200).json(contracts);
    return;
  } catch (error) {
    console.error("Error fetching contracts:", error);
    res.status(500).json({ error: "Failed to retrieve contracts." });
    return;
  }
};

export const getContractByIdHandler = async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const contract = await prisma.contract.findUnique({
      where: { id: parseInt(id, 10) },
      select: {
        // Exclude sensitive data
        id: true,
        contractAddress: true,
        poolAddress: true,
        userId: true,
        createdAt: true,
        updatedAt: true,
        user: { select: { id: true, email: true, walletAddress: true } }, // Include related user info
      },
    });

    if (!contract) {
      res.status(404).json({ error: "Contract not found." });
      return;
    }
    res.status(200).json(contract);
    return;
  } catch (error) {
    console.error("Error fetching contract by ID:", error);
    res.status(500).json({ error: "Failed to retrieve contract." });
    return;
  }
};

export const deleteContractHandler = async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    // Optional: Check if contract is assigned and prevent deletion or handle cascade.
    const existingContract = await prisma.contract.findUnique({
      where: { id: parseInt(id, 10) },
    });

    if (!existingContract) {
      res.status(404).json({ error: "Contract not found." });
      return;
    }
    // if (existingContract.userId) {
    // return res.status(400).json({ error: 'Cannot delete an assigned contract. Unassign it first or use a force delete option.' });
    // }

    await prisma.contract.delete({
      where: { id: parseInt(id, 10) },
    });
    res.status(204).send();
    return;
  } catch (error: any) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      res.status(404).json({ error: "Contract to delete not found." });
      return;
    }
    console.error("Error deleting contract:", error);
    res.status(500).json({ error: "Failed to delete contract." });
    return;
  }
};

// In src/controllers/contract.controller.ts

export const getUserContractAssignment = async (
  req: Request,
  res: Response,
) => {
  const { walletAddress } = req.query;
  const reqId = `[Req-${Date.now().toString().slice(-6)}]`; // Simple request ID for logging

  console.log(
    `${reqId} [getUserContractAssignment] START. Query walletAddress: ${walletAddress}`,
  );

  if (
    !walletAddress ||
    typeof walletAddress !== "string" ||
    !ethers.isAddress(walletAddress.toString())
  ) {
    console.log(
      `${reqId} [getUserContractAssignment] Invalid walletAddress. Responding 400.`,
    );
    res
      .status(400)
      .json({ message: "Valid walletAddress query parameter is required." });
    return;
  }
  const normalizedWalletAddress = walletAddress.toString().toLowerCase();
  console.log(
    `${reqId} [getUserContractAssignment] Normalized walletAddress: ${normalizedWalletAddress}`,
  );

  try {
    console.log(
      `${reqId} [getUserContractAssignment] Attempting to find user: ${normalizedWalletAddress}`,
    );
    let user = await prisma.user.findUnique({
      where: { walletAddress: normalizedWalletAddress },
      include: { Contract: true },
    });
    console.log(
      `${reqId} [getUserContractAssignment] prisma.user.findUnique result: ${user ? `User ID ${user.id}` : "null (User not found)"}`,
    );

    if (user) {
      if (user.Contract) {
        console.log(
          `${reqId} [getUserContractAssignment] User found with existing contract ID ${user.Contract.id}. Responding 200.`,
        );
        res.status(200).json({
          contractAddress: user.Contract.contractAddress,
          poolAddress: user.Contract.poolAddress,
        });
        return;
      } else {
        console.log(
          `${reqId} [getUserContractAssignment] User ID ${user.id} found, but no contract assigned. Looking for available contract.`,
        );
        const availableContract = await prisma.contract.findFirst({
          where: { userId: null },
        });
        console.log(
          `${reqId} [getUserContractAssignment] prisma.contract.findFirst for available contract result: ${availableContract ? `Contract ID ${availableContract.id}` : "null (No available contract)"}`,
        );

        if (availableContract) {
          console.log(
            `${reqId} [getUserContractAssignment] Available Contract ID ${availableContract.id} found. Attempting to assign to User ID ${user.id}.`,
          );
          const updatedContract = await prisma.contract.update({
            where: { id: availableContract.id },
            data: { userId: user.id },
          });
          console.log(
            `${reqId} [getUserContractAssignment] Contract ID ${updatedContract.id} assigned to User ID ${user.id}. Responding 200.`,
          );
          res.status(200).json({
            contractAddress: updatedContract.contractAddress,
            poolAddress: updatedContract.poolAddress,
          });
          return;
        } else {
          console.log(
            `${reqId} [getUserContractAssignment] No available contract for existing User ID ${user.id}. Responding 404.`,
          );
          res.status(404).json({
            message:
              "User identified, but no contract is currently available for assignment.",
            contractAddress: null,
            poolAddress: null,
          });
          return;
        }
      }
    } else {
      // User not found, attempt to create
      console.log(
        `${reqId} [getUserContractAssignment] User not found for ${normalizedWalletAddress}. Proceeding to create user.`,
      );
      const saltRounds = 10;
      const placeholderPassword = `Pass_${crypto.randomBytes(8).toString("hex")}_${Date.now()}`;

      console.log(
        `${reqId} [getUserContractAssignment] Hashing placeholder password...`,
      );
      const passwordHash = await bcrypt.hash(placeholderPassword, saltRounds);
      console.log(`${reqId} [getUserContractAssignment] Password hashed.`);

      let createdOrFetchedUser; // To store user from create or catch block

      try {
        console.log(
          `${reqId} [getUserContractAssignment] Attempting to create new user for ${normalizedWalletAddress}.`,
        );
        createdOrFetchedUser = await prisma.user.create({
          data: {
            walletAddress: normalizedWalletAddress,
            email: `${normalizedWalletAddress.substring(0, 10)}_placeholder@example.com`,
            passwordHash: passwordHash,
            role: "USER",
          },
          // Note: 'create' does not include relations by default.
        });
        console.log(
          `${reqId} [getUserContractAssignment] User created with ID: ${createdOrFetchedUser.id}. Now refetching with Contract relation.`,
        );
        // Re-fetch to include the Contract relation (which will be null) to match the 'user' variable's expected type
        user = await prisma.user.findUniqueOrThrow({
          where: { id: createdOrFetchedUser.id },
          include: { Contract: true },
        });
        console.log(
          `${reqId} [getUserContractAssignment] Newly created User ID ${user.id} refetched with (null) Contract relation.`,
        );
      } catch (creationError: any) {
        console.error(
          `${reqId} [getUserContractAssignment] Error during user creation: ${creationError.message}`,
        );
        if (
          creationError?.code === "P2002" &&
          creationError?.meta?.target?.includes("walletAddress")
        ) {
          console.log(
            `${reqId} [getUserContractAssignment] User creation failed with P2002 (likely concurrent creation). Attempting to fetch existing user ${normalizedWalletAddress}.`,
          );
          user = await prisma.user.findUniqueOrThrow({
            // Assign to the outer 'user' variable
            where: { walletAddress: normalizedWalletAddress },
            include: { Contract: true },
          });
          console.log(
            `${reqId} [getUserContractAssignment] Fetched existing User ID ${user.id} in catch block, with Contract relation.`,
          );
        } else {
          console.error(
            `${reqId} [getUserContractAssignment] Unhandled error during user creation. Rethrowing.`,
          );
          throw creationError; // Rethrow if it's not the P2002 we can handle
        }
      }

      // At this point, 'user' variable should hold the created or fetched user, typed with 'Contract' relation
      console.log(
        `${reqId} [getUserContractAssignment] User (ID: ${user.id}) available. Looking for available contract.`,
      );
      const availableContract = await prisma.contract.findFirst({
        where: { userId: null },
      });
      console.log(
        `${reqId} [getUserContractAssignment] prisma.contract.findFirst for new user result: ${availableContract ? `Contract ID ${availableContract.id}` : "null (No available contract)"}`,
      );

      if (availableContract) {
        console.log(
          `${reqId} [getUserContractAssignment] Available Contract ID ${availableContract.id} found. Attempting to assign to new User ID ${user.id}.`,
        );
        const updatedContract = await prisma.contract.update({
          where: { id: availableContract.id },
          data: { userId: user.id }, // user.id will be defined here
        });
        console.log(
          `${reqId} [getUserContractAssignment] Contract ID ${updatedContract.id} assigned to new User ID ${user.id}. Responding 201.`,
        );
        res.status(201).json({
          contractAddress: updatedContract.contractAddress,
          poolAddress: updatedContract.poolAddress,
          message: "User created and contract assigned.",
        });
        return;
      } else {
        console.log(
          `${reqId} [getUserContractAssignment] No available contract for new User ID ${user.id}. Responding 201.`,
        );
        res.status(201).json({
          message:
            "User created, but no contract currently available for assignment. It may be assigned upon your first approval.",
          contractAddress: null,
          poolAddress: null,
        });
        return;
      }
    }
  } catch (error: any) {
    console.error(
      `${reqId} [getUserContractAssignment] CRITICAL ERROR in handler:`,
      error.message,
      error.stack,
    );
    // Ensure a response is always sent in case of unexpected errors
    if (!res.headersSent) {
      res.status(500).json({
        message: "Server error while processing contract assignment.",
      });
      return;
    }
  }
};
