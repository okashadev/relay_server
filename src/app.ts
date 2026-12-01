import express, {
  ErrorRequestHandler,
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import cors from "cors";
import helmet from "helmet";
import authRouter from "./routes/authRoutes.js";
import cookieParser from "cookie-parser";
import friendRouter from "./routes/friendRoutes.js";
import notificationRouter from "./routes/notificationRoutes.js";
import conversationRouter from "./routes/ConversationRoutes.js";
import uploadRouter from "./routes/uploadRoutes.js";
import blockRouter from "./routes/blockRoutes.js";
import presenceRouter from "./routes/presenceRoutes.js";
import groupRouter from "./routes/groupRoutes.js";
import storyRouter from "./routes/storyRoutes.js";
import profileRouter from "./routes/profileRoutes.js";
import mediaRouter from "./routes/mediaRoutes.js";
import e2eeRouter from "./routes/e2eeRoutes.js";
import { db } from "./config/db.js";

const app: Express = express();

if (process.env.TRUST_PROXY) {
  app.set("trust proxy", Number(process.env.TRUST_PROXY));
}

app.use((req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  console.log(`--> ${req.method} ${req.originalUrl}`);

  res.on("finish", () =>
    console.log(
      `<-- ${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`,
    ),
  );
  res.on("close", () => {
    if (!res.writableFinished) {
      console.log(`xx- ${req.method} ${req.originalUrl} connection lost`);
    }
  });

  next();
});

app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    credentials: true,
  }),
);
app.use(express.json({ limit: "256kb" }));
app.use(cookieParser());

app.get("/api/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.get("/api/hello-express", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.get("/api/keep-alive/db", async (_req, res) => {
  try {
    await db.$queryRaw`SELECT 1`;
    res.status(200).json({ status: "ok" });
  } catch (error) {
    console.error("DB keep-alive failed:", error);
    res.status(503).json({ status: "error" });
  }
});

app.use("/api/auth", authRouter);
app.use("/api/friends", friendRouter);
app.use("/api/notifications", notificationRouter);
app.use("/api/conversation", conversationRouter);
app.use("/api/uploads", uploadRouter);
app.use("/api/blocks", blockRouter);
app.use("/api/presence", presenceRouter);
app.use("/api/group", groupRouter);
app.use("/api/stories", storyRouter);
app.use("/api/profile", profileRouter);
app.use("/api/media", mediaRouter);
app.use("/api/e2ee", e2eeRouter);

app.use((_req, res) => {
  res.status(404).json({ success: false, error: "Route not found." });
});

const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);

  if (err.type === "entity.parse.failed") {
    return res
      .status(400)
      .json({ success: false, error: "Invalid JSON body." });
  }

  if (err.type === "entity.too.large") {
    return res
      .status(413)
      .json({ success: false, error: "Request body too large." });
  }

  console.error("Unhandled error:", err);
  return res
    .status(500)
    .json({ success: false, error: "Something went wrong." });
};

app.use(errorHandler);

export default app;
