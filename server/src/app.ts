import { Busy, network, setting } from "./limits.js";
import { admit, messageBudget } from "./socketLimits.js";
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
const webSocketServer = new WebSocketServer({
  noServer: true,
  maxPayload: setting("SOCKET_MAX_BYTES", 8 * 1024 * 1024),
});

httpServer.on("upgrade", async (request, socket, head) => {
  if (request.url?.split("?")[0] !== "/collaboration") {
    socket.destroy();
    return;
  }
  const onError = () => socket.destroy();
  socket.on("error", onError);
  let lease: Awaited<ReturnType<typeof admit>>;
  try {
    lease = await admit(network(request));
  } catch (error) {
    if (socket.destroyed) return;
    // Browsers hide the response body and headers on a rejected upgrade.
    // Close immediately with a retry delay, without attaching Hocuspocus.
    webSocketServer.handleUpgrade(request, socket, head, (ws) => {
      ws.on("error", onError);
      ws.close(
        error instanceof Busy && !error.unavailable ? 4429 : 1013,
        String(error instanceof Busy ? error.seconds : 5),
      );
    });
    return;
  }
  if (socket.destroyed) return lease.release();
  socket.once("close", lease.release);
  webSocketServer.handleUpgrade(request, socket, head, (websocket) => {
    socket.off("error", onError);
    lease.maintain?.(websocket);
    const allow = messageBudget();
    const connection = hocuspocus.handleConnection(
      websocket,
      request as unknown as Request,
    );
    websocket.on("message", (data) => {
      if (websocket.readyState !== websocket.OPEN) return;
      if (!allow()) {
        websocket.close(4429, "10");
        return;
      }
      const bytes = Array.isArray(data)
        ? Buffer.concat(data)
        : data instanceof ArrayBuffer
          ? new Uint8Array(data)
          : data;
      connection.handleMessage(bytes);
    });
    websocket.on("close", (code, reason) =>
      connection.handleClose({ code, reason: reason.toString() }),
    );
    websocket.on("pong", () => connection.touch());
    websocket.on("error", (error) =>
      console.error("Collaboration WebSocket error:", error),
    );
  });
});

const port = Number(process.env.PORT) || 3000;
httpServer.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});
