import "dotenv/config";
import express from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./features/auth/auth.js";
import { createRoom, getRoom, unlockRoom, updateDocument } from "./features/rooms/rooms.js";

const app = express();
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
    credentials: true,
  }),
);
app.all("/api/auth/*splat", toNodeHandler(auth));
app.use(express.json());
app.post("/api/rooms", createRoom);
app.get("/api/rooms/:roomId", getRoom);
app.post("/api/rooms/:roomId/access", unlockRoom);
app.patch("/api/rooms/:roomId/document", updateDocument);
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});
