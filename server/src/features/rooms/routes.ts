import {
  createRoomSchema,
  roomIdSchema,
  tokenSchema,
  unlockRoomSchema,
  validationMessage,
} from "../../validation/index.js";
import { validateBody } from "../../validation/middleware.js";
import { limitError, limits, networkGuard, roomGuard } from "../../limits.js";
import { Router } from "express";
import { summarizeRoom } from "./summary.js";
import {
  createCollaborationAccessToken,
  createRoom,
  getRoom,
  unlockRoom,
} from "./controller.js";

const roomsRouter = Router();

roomsRouter.use(networkGuard);
roomsRouter.param("roomId", (req, res, next, value) => {
  const result = roomIdSchema.safeParse(value);
  if (!result.success) {
    res.status(400).json({ message: validationMessage(result.error) });
    return;
  }
  req.params.roomId = result.data;
  next();
});
roomsRouter.post(
  "/",
  roomGuard(limits.create),
  validateBody(createRoomSchema),
  createRoom,
);
roomsRouter.get("/:roomId", roomGuard(limits.lookup), getRoom);
roomsRouter.post(
  "/:roomId/access",
  roomGuard(limits.access),
  validateBody(unlockRoomSchema),
  unlockRoom,
);
roomsRouter.post("/:roomId/summarize", summarizeRoom);
roomsRouter.post(
  "/:roomId/collaboration-token",
  roomGuard(limits.token),
  validateBody(tokenSchema),
  createCollaborationAccessToken,
);
roomsRouter.use(limitError);

export { roomsRouter };
