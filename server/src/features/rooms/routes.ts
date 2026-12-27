import { Router } from "express";
import { summarizeRoom } from "./summary.js";
import {
  createCollaborationAccessToken,
  createRoom,
  getRoom,
  unlockRoom,
} from "./controller.js";

const roomsRouter = Router();

roomsRouter.post("/", createRoom);
roomsRouter.get("/:roomId", getRoom);
roomsRouter.post("/:roomId/access", unlockRoom);
roomsRouter.post("/:roomId/summarize", summarizeRoom);
roomsRouter.post(
  "/:roomId/collaboration-token",
  createCollaborationAccessToken,
);

export { roomsRouter };
