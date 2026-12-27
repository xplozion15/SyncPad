import "dotenv/config";
import express from "express";
import cors from "cors";
import { createServer } from "node:http";
import { WebSocketServer } from "ws";
import { authRouter } from "./features/auth/routes.js";
import { roomsRouter } from "./features/rooms/routes.js";
import { hocuspocus } from "./features/rooms/collaboration.js";

const app = express();
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
    credentials: true,
  }),
);
app.use(express.json());
app.use("/api/auth", authRouter);
app.use("/api/rooms", roomsRouter);
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

const httpServer = createServer(app);
const webSocketServer = new WebSocketServer({ noServer: true });

httpServer.on("upgrade", (request, socket, head) => {
  const url = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);
  if (url.pathname !== "/collaboration") {
    socket.destroy();
    return;
  }
  webSocketServer.handleUpgrade(request, socket, head, (websocket) => {
    const connection = hocuspocus.handleConnection(websocket, request as unknown as Request);
    websocket.on("message", (data) => {
      const bytes = Array.isArray(data) ? Buffer.concat(data) : data instanceof ArrayBuffer ? new Uint8Array(data) : data;
      connection.handleMessage(bytes);
    });
    websocket.on("close", (code, reason) => connection.handleClose({ code, reason: reason.toString() }));
    websocket.on("pong", () => connection.touch());
    websocket.on("error", (error) => console.error("Collaboration WebSocket error:", error));
  });
});

const port = Number(process.env.PORT) || 3000;
httpServer.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});
