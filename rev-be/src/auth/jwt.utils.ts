import jwt, { SignOptions } from "jsonwebtoken";
import { Admin } from "@prisma/client";
import { StringValue } from "ms";

if (!process.env.ACCESS_TOKEN_SECRET) {
  throw new Error(
    "ACCESS_TOKEN_SECRET is not defined in environment variables.",
  );
}
if (!process.env.REFRESH_TOKEN_SECRET) {
  throw new Error(
    "REFRESH_TOKEN_SECRET is not defined in environment variables.",
  );
}

const ACCESS_SECRET: jwt.Secret = process.env.ACCESS_TOKEN_SECRET;
const REFRESH_SECRET: jwt.Secret = process.env.REFRESH_TOKEN_SECRET;

export const ACCESS_EXPIRATION = (process.env.ACCESS_TOKEN_EXPIRY ||
  "15m") as StringValue;
export const REFRESH_EXPIRATION = (process.env.REFRESH_TOKEN_EXPIRY ||
  "7d") as StringValue;

export interface JwtPayload {
  adminId: number;
  email: string;
  role: string;
}

export const generateAccessToken = (admin: Admin): string => {
  const payload: JwtPayload = {
    adminId: admin.id,
    email: admin.email,
    role: admin.role,
  };
  return jwt.sign(payload, ACCESS_SECRET, { expiresIn: ACCESS_EXPIRATION });
};

export const generateRefreshToken = (admin: Admin): string => {
  const payload: JwtPayload = {
    adminId: admin.id,
    email: admin.email,
    role: admin.role,
  };
  return jwt.sign(payload, REFRESH_SECRET, { expiresIn: REFRESH_EXPIRATION });
};

export const verifyAccessToken = (token: string): JwtPayload | null => {
  try {
    return jwt.verify(token, ACCESS_SECRET) as JwtPayload;
  } catch (error) {
    return null;
  }
};

export const verifyRefreshToken = (token: string): JwtPayload | null => {
  try {
    return jwt.verify(token, REFRESH_SECRET) as JwtPayload;
  } catch (error) {
    return null;
  }
};
