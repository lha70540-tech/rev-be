import { Request, Response, NextFunction } from "express";
import { PrismaClient } from "@prisma/client";
import { comparePasswords, hashPassword } from "../auth/password.utils";
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  JwtPayload,
  REFRESH_EXPIRATION,
} from "../auth/jwt.utils";
import crypto from "crypto";
import ms, { StringValue } from "ms";

const prisma = new PrismaClient();

declare global {
  namespace Express {
    interface Request {
      admin?: JwtPayload;
    }
  }
}

export const registerAdmin = async (req: Request, res: Response) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required." });
  }

  try {
    const existingAdmin = await prisma.admin.findUnique({ where: { email } });
    if (existingAdmin) {
      return res
        .status(409)
        .json({ error: "Admin with this email already exists." });
    }

    const hashedPassword = await hashPassword(password);

    const newAdmin = await prisma.admin.create({
      data: {
        email,
        passwordHash: hashedPassword,
        role: "ADMIN",
      },
    });

    res.status(201).json({
      message: "Admin registered successfully.",
      adminId: newAdmin.id,
    });
  } catch (error) {
    console.error("Error registering admin:", error);
    res.status(500).json({ error: "Internal server error." });
  }
};

export const loginAdmin = async (req: Request, res: Response) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required." });
  }

  try {
    const admin = await prisma.admin.findUnique({ where: { email } });

    if (!admin || !(await comparePasswords(password, admin.passwordHash))) {
      return res.status(401).json({ error: "Invalid credentials." });
    }

    await prisma.refreshToken.deleteMany({
      where: {
        adminId: admin.id,
      },
    });

    const accessToken = generateAccessToken(admin);
    const refreshToken = generateRefreshToken(admin);

    const refreshTokenHash = crypto
      .createHash("sha256")
      .update(refreshToken)
      .digest("hex");

    const expiresAt = new Date(
      Date.now() + ms(REFRESH_EXPIRATION as StringValue),
    );

    await prisma.refreshToken.create({
      data: {
        tokenHash: refreshTokenHash,
        adminId: admin.id,
        expiresAt: expiresAt,
      },
    });

    res.status(200).json({
      message: "Logged in successfully",
      accessToken,
      refreshToken,
      user: {
        id: admin.id,
        email: admin.email,
        role: admin.role,
      },
    });
  } catch (error) {
    console.error("Error logging in admin:", error);
    res.status(500).json({ error: "Internal server error." });
  }
};

export const refreshAdminToken = async (req: Request, res: Response) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return res.status(400).json({ error: "Refresh token is required." });
  }

  try {
    const decoded = verifyRefreshToken(refreshToken);
    if (!decoded) {
      return res.status(403).json({ error: "Invalid refresh token." });
    }

    const refreshTokenHash = crypto
      .createHash("sha256")
      .update(refreshToken)
      .digest("hex");

    const storedRefreshToken = await prisma.refreshToken.findUnique({
      where: { tokenHash: refreshTokenHash },
      include: { admin: true },
    });

    if (!storedRefreshToken || storedRefreshToken.expiresAt < new Date()) {
      if (storedRefreshToken) {
        await prisma.refreshToken.delete({
          where: { id: storedRefreshToken.id },
        });
      }
      return res.status(403).json({
        error: "Refresh token expired or not found. Please log in again.",
      });
    }

    const newAccessToken = generateAccessToken(storedRefreshToken.admin);
    const newRefreshToken = generateRefreshToken(storedRefreshToken.admin);

    await prisma.refreshToken.delete({ where: { id: storedRefreshToken.id } });
    const newRefreshTokenHash = crypto
      .createHash("sha256")
      .update(newRefreshToken)
      .digest("hex");
    const newExpiresAt = new Date(
      Date.now() +
        parseInt(process.env.REFRESH_TOKEN_EXPIRY!) * 24 * 60 * 60 * 1000,
    );

    await prisma.refreshToken.create({
      data: {
        tokenHash: newRefreshTokenHash,
        adminId: storedRefreshToken.admin.id,
        expiresAt: newExpiresAt,
      },
    });

    res.status(200).json({
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    });
  } catch (error) {
    console.error("Error refreshing token:", error);
    res.status(500).json({ error: "Internal server error." });
  }
};

export const logoutAdmin = async (req: Request, res: Response) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return res.status(400).json({ error: "Refresh token is required." });
  }

  try {
    const refreshTokenHash = crypto
      .createHash("sha256")
      .update(refreshToken)
      .digest("hex");
    await prisma.refreshToken.deleteMany({
      where: { tokenHash: refreshTokenHash },
    });

    res.status(200).json({ message: "Logged out successfully." });
  } catch (error) {
    console.error("Error logging out admin:", error);
    res.status(500).json({ error: "Internal server error." });
  }
};
