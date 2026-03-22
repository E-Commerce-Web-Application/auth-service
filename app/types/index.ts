import { Optional } from "sequelize";
import { Request } from "express";

export type UserAttributes = {
  id: string;
  fullName: string;
  email: string;
  password: string;
  type: string;
  isEmailVerified: boolean;
  emailVerificationCode?: number | null;
  emailVerificationExpires?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
  refreshToken?: string[] | null;
};

export interface UserCreationAttributes extends Optional<
  UserAttributes,
  | "id"
  | "isEmailVerified"
  | "emailVerificationCode"
  | "emailVerificationExpires"
  | "createdAt"
  | "updatedAt"
  | "type"
> {}

export type DecodedToken = {
  userID: string;
};

export interface AuthRequest extends Request {
  userID?: string;
}
