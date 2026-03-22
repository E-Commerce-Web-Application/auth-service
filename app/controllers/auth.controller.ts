import User from "../models/user.model.js";
import type { Request, Response } from "express";
import { loginSchema, registerSchema } from "../schemas/index.js";
import { generateVerificationCode } from "../utils/generateOTP.js";
import bcrypt from "bcrypt";
import { sendEmail } from "../utils/sendEmail.js";
import { generateAccessToken, generateRefreshToken } from "../utils/jwt.js";
import { AuthRequest } from "../types/index.js";
import logger from "../configs/logger.js";
import jwt from "jsonwebtoken";
import { Op } from "sequelize";

const createUser = async (req: Request, res: Response) => {
  try {
    const { fullName, email, password } = req.body;

    const validationResult = registerSchema.safeParse({
      fullName,
      email,
      password,
    });

    if (!validationResult.success) {
      return res.status(400).json({
        error: "Data validation failed",
        details: validationResult.error,
      });
    }

    const existingUser = await User.findOne({
      where: { email: validationResult.data.email },
    });

    if (existingUser) {
      return res.status(409).json({
        error: "Email already exists",
      });
    }

    const verificationCode = generateVerificationCode();

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(
      validationResult.data.password,
      salt,
    );

    const newUser = await User.create({
      fullName: validationResult.data.fullName,
      email: validationResult.data.email,
      password: hashedPassword,
      emailVerificationCode: verificationCode,
      emailVerificationExpires: new Date(Date.now() + 1000 * 60 * 15),
    });

    await sendEmail({
      email: validationResult.data.email,
      otp: verificationCode,
    });

    const { password: userPassword, ...userResponse } = newUser.get({
      plain: true,
    });

    logger.info(`User is created successfully : ${userResponse.id}`);
    res.status(201).json({
      message: "User created successfully",
      user: userResponse,
    });
  } catch (error) {
    logger.error("Error in creating the user", { error });
    res.status(500).json({
      error: "Error in creating the user",
      details: error,
    });
  }
};

const confirmVerificationCode = async (req: Request, res: Response) => {
  try {
    const { code } = req.body;

    if (!code) {
      return res.status(400).json({
        message: "Missing required information",
      });
    }

    const user = await User.findOne({
      where: {
        emailVerificationCode: code,
      },
    });

    if (!user) {
      return res.status(400).json({
        message: "Invalid token",
      });
    }

    if (
      user.dataValues.emailVerificationExpires &&
      user.dataValues.emailVerificationExpires < new Date()
    ) {
      return res.status(400).json({
        message: "Token expired",
      });
    }

    await user.update({
      isEmailVerified: true,
      emailVerificationCode: null,
      emailVerificationExpires: null,
    });

    logger.info(
      `Email verified successfully for user: ${user.dataValues.email}`,
    );
    res.status(200).json({
      message: `${user.dataValues.email} email is verified successfully`,
    });
  } catch (error) {
    logger.error("Error in verifying email address", { error });
    res.status(500).json({
      error: "Error in verifying email address",
      details: error,
    });
  }
};

const resendVerificationCode = async (req: Request, res: Response) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        message: "Missing required information",
      });
    }

    const user = await User.findOne({ where: { email } });

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    if (user.dataValues.isEmailVerified) {
      return res.status(400).json({
        message: "Email is already verified",
      });
    }

    const verificationCode = generateVerificationCode();

    await user.update({
      emailVerificationCode: verificationCode,
      emailVerificationExpires: new Date(Date.now() + 1000 * 60 * 15),
    });

    await sendEmail({ email: user.dataValues.email, otp: verificationCode });

    res.status(200).json({
      message: "Verification code is sent successfully",
    });
  } catch (error) {
    logger.error("Error in resending verification code", { error });
    res.status(500).json({
      error: "Error in resending verification code",
      details: error,
    });
  }
};

const loginUser = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    const validationResult = loginSchema.safeParse({
      email,
      password,
    });

    if (!validationResult.success) {
      return res.status(400).json({
        error: "Login data validation failed",
        details: validationResult.error,
      });
    }

    const user = await User.findOne({
      where: { email },
    });

    if (!user) {
      logger.warn(`Failed login attempt for non-existent email: ${email}`);
      return res.status(401).json({
        error: "Invalid credentials",
      });
    }

    const isPasswordMatching = await bcrypt.compare(
      validationResult.data.password,
      user.dataValues.password,
    );

    if (!isPasswordMatching) {
      logger.warn(`Failed login attempt - invalid password for: ${email}`);
      return res.status(401).json({
        error: "Invalid credentials",
      });
    }

    const newAccessToken = generateAccessToken(user.dataValues.id);
    const newRefreshToken = generateRefreshToken(user.dataValues.id);

    let newRefreshTokenArray = !req.cookies?.refreshToken
      ? user.dataValues?.refreshToken
      : user.dataValues.refreshToken?.filter(
          (rt) => rt !== req.cookies.refreshToken,
        );

    if (req.cookies?.refreshToken) {
      const refreshToken = req.cookies.refreshToken;
      const foundToken = await User.findOne({
        where: {
          refreshToken: {
            [Op.contains]: [refreshToken],
          },
        },
      });

      if (!foundToken) {
        logger.warn("Attempted refresh token reuse at login!");
        newRefreshTokenArray = [];
      }

      res.clearCookie("refreshToken", {
        httpOnly: true,
        secure: true,
        sameSite: "none",
      });
    }

    await user.update({
      refreshToken: [...(newRefreshTokenArray ?? []), newRefreshToken],
    });

    res.cookie("refreshToken", newRefreshToken, {
      httpOnly: true,
      secure: true,
      maxAge: 24 * 60 * 60 * 1000,
      sameSite: "none",
    });

    logger.info(`User logged in successfully: ${user.dataValues.id}`);

    res.status(200).json({
      message: "Login successful",
      user: {
        id: user.dataValues.id,
        fullName: user.dataValues.fullName,
        email: user.dataValues.email,
      },
      accessToken: newAccessToken,
    });
  } catch (error) {
    logger.error("Error occurred while logging in", { error });
    res.status(500).json({
      error: "Error occurred while login in!",
      details: error,
    });
  }
};

const refreshToken = async (req: Request, res: Response) => {
  try {
    const refreshToken = req.cookies?.refreshToken;

    if (!refreshToken) {
      return res.status(401).json({
        error: "Unauthorized request!",
      });
    }

    res.clearCookie("refreshToken", {
      httpOnly: true,
      sameSite: "none",
      secure: true,
    });

    const user = await User.findOne({
      where: {
        refreshToken: {
          [Op.contains]: [refreshToken],
        },
      },
    });

    if (!user) {
      jwt.verify(
        refreshToken,
        process.env.JWT_REFRESH_SECRET as string,
        async (err: any, decoded: any) => {
          if (err) {
            return res.status(403).json({
              message: "Forbidden request",
            });
          }

          logger.warn("Attempted refresh token reuse!", refreshToken);
          const triedUser = await User.findOne({
            where: { id: decoded?.userID },
          });

          if (!triedUser) {
            return res.status(404).json({
              message: "User not found",
            });
          }

          await triedUser.update({
            refreshToken: [] as string[],
          });
        },
      );
      return res.status(403).json({
        message: "Forbidden request!",
      });
    }

    const newRefreshTokenArray = user.dataValues.refreshToken?.filter(
      (rt) => rt !== refreshToken,
    );

    jwt.verify(
      refreshToken,
      process.env.JWT_REFRESH_SECRET as string,
      async (err: any, decoded: any) => {
        if (err) {
          await user.update({
            refreshToken: newRefreshTokenArray,
          });
        }

        if (err || user.dataValues.id !== decoded.userID) {
          return res.status(403).json({
            message: "Forbidden request",
          });
        }

        const newAccessToken = generateAccessToken(decoded.userID);
        const newRefreshToken = generateRefreshToken(user.dataValues.id);

        await user.update({
          refreshToken: [...(newRefreshTokenArray ?? []), newRefreshToken],
        });

        res.cookie("refreshToken", newRefreshToken, {
          httpOnly: true,
          secure: true,
          sameSite: "none",
          maxAge: 24 * 60 * 60 * 1000,
        });

        res.status(200).json({
          accessToken: newAccessToken,
        });
      },
    );
  } catch (error) {
    logger.error("Error occurred while refreshing token", { error });
    res.status(500).json({
      error: "Error occurred while refreshing token!",
      details: error,
    });
  }
};

const self = async (req: Request, res: Response) => {
  try {
    const userID = (req as AuthRequest).userID;

    if (!userID) {
      return res.status(400).json({
        error: "No user ID found!",
      });
    }

    const user = await User.findByPk(userID);

    if (!user) {
      return res.status(404).json({
        message: "Invalid user id",
      });
    }

    res.status(200).json({
      user,
    });
  } catch (error) {
    const err = error as Error;
    res.status(500).json({
      message: "Error getting user info",
      error: err.message,
    });
  }
};

export {
  createUser,
  confirmVerificationCode,
  resendVerificationCode,
  loginUser,
  refreshToken,
  self,
};
