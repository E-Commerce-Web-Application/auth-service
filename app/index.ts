import express, { Request, Response } from "express";
import { connectDB } from "./configs/database.js";
import authRoutes from "./routes/auth.route.js";
import swaggerUI from "swagger-ui-express";
import swaggerJSDoc from "swagger-jsdoc";
import swaggerSpecs from "./configs/swaggerSpecs.js";
import cookieParser from "cookie-parser";
import { errorHandler } from "./middlewares/error.middleware.js";
import cors from "cors";

const swaggerSpec = swaggerJSDoc(swaggerSpecs);
const PORT = process.env.PORT ?? 5005;
const app = express();

app.use(
  cors({
    origin: process.env.FRONTEND_PREFIX,
    credentials: true,
  }),
);

app.use(express.json());
app.use(cookieParser());

app.get("/health", async (req: Request, res: Response) => {
  res.status(200).json({
    message: "API is active...",
  });
});

app.use("/auth", authRoutes);
app.use("/api-docs", swaggerUI.serve, swaggerUI.setup(swaggerSpec));

app.use(errorHandler);

await connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.info(`Server is running on port ${PORT}...`);
    });
  })
  .catch((error) => {
    console.error("Error in connecting with the database! : ", error);
  });
