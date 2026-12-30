import { Busy, checked, limits } from "../../limits.js";
import argon2 from "argon2";
import type { z } from "zod";
import type {
  createRoomSchema,
  unlockRoomSchema,
  tokenSchema,
} from "../../validation/index.js";
import { v7 as uuidv7 } from "uuid";
import type { NextFunction, Request, Response } from "express";
import { prisma as database } from "../../database/client.js";
import { getSession } from "./middleware.js";
import { createCollaborationToken } from "./collaboration.js";

const emptyDocument = { type: "doc", content: [{ type: "paragraph" }] };

type RoomRequest<Body = unknown> = Request<{ roomId: string }, unknown, Body>;

async function canAccessProtectedRoom(
  request: RoomRequest,
  password: string | undefined,
  hash: string,
) {
  const session = await getSession(request);
  if (!session || typeof password !== "string") return false;
  // Both unlock and token issuance verify the same room password.
  const key = JSON.stringify([session.user.id, request.params.roomId]);
  const bucket = limits.password;
  const previous = await checked(bucket.get(key));
  if (previous && previous.remainingPoints === 0)
    throw new Busy(Math.max(1, Math.ceil(previous.msBeforeNext / 1000)));
  if (await argon2.verify(hash, password)) return true;
  const result = await checked(bucket.consume(key));
  if (!result.remainingPoints) {
    await checked(bucket.block(key, 300));
    throw new Busy(300);
  }
  return false;
}

async function createRoom(
  request: Request<
    Record<string, string>,
    unknown,
    z.infer<typeof createRoomSchema>
  >,
  response: Response,
  next: NextFunction,
) {
  try {
    const title = request.body.title || null;
    const password = request.body.password;
    const session = password ? await getSession(request) : null;

    if (password && !session) {
      response
        .status(401)
        .json({ message: "Sign in to create a password-protected room." });
      return;
    }

    const room = await database.room.create({
      data: {
        id: uuidv7(),
        title,
        passwordHash: password
          ? await argon2.hash(password, { type: argon2.argon2id })
          : null,
        document: emptyDocument,
        creatorId: session?.user.id ?? null,
      },
      select: { id: true },
    });
    response.status(201).json({ id: room.id, path: `/room/${room.id}` });
  } catch (error) {
    next(error);
  }
}

async function getRoom(
  request: RoomRequest,
  response: Response,
  next: NextFunction,
) {
  try {
    const room = await database.room.findUnique({
      where: { id: request.params.roomId },
      select: { id: true, title: true, document: true, passwordHash: true },
    });
    if (!room) {
      response.status(404).json({ message: "Room not found." });
      return;
    }
    response.json({
      id: room.id,
      title: room.title,
      protected: Boolean(room.passwordHash),
      document: room.passwordHash ? undefined : room.document,
    });
  } catch (error) {
    next(error);
  }
}

async function unlockRoom(
  request: RoomRequest<z.infer<typeof unlockRoomSchema>>,
  response: Response,
  next: NextFunction,
) {
  try {
    const room = await database.room.findUnique({
      where: { id: request.params.roomId },
      select: { document: true, passwordHash: true },
    });
    if (!room) {
      response.status(404).json({ message: "Room not found." });
      return;
    }
    if (!room.passwordHash) {
      response.json({ document: room.document });
      return;
    }
    if (
      !(await canAccessProtectedRoom(
        request,
        request.body.password,
        room.passwordHash,
      ))
    ) {
      response
        .status(403)
        .json({ message: "Sign in and enter the correct room password." });
      return;
    }
    response.json({ document: room.document });
  } catch (error) {
    next(error);
  }
}

async function createCollaborationAccessToken(
  request: RoomRequest<z.infer<typeof tokenSchema>>,
  response: Response,
  next: NextFunction,
) {
  try {
    const room = await database.room.findUnique({
      where: { id: request.params.roomId },
      select: { id: true, passwordHash: true },
    });
    if (!room) {
      response.status(404).json({ message: "Room not found." });
      return;
    }
    const { identity } = request.body;
    if (
      room.passwordHash &&
      !(await canAccessProtectedRoom(
        request,
        request.body.password,
        room.passwordHash,
      ))
    ) {
      response.status(403).json({ message: "Room access was not authorized." });
      return;
    }
    const session = await getSession(request);
    response.json({
      token: createCollaborationToken({
        roomId: room.id,
        name: (session?.user.name || identity.name).slice(0, 40),
        color: identity.color,
      }),
    });
  } catch (error) {
    next(error);
  }
}

export { createCollaborationAccessToken, createRoom, getRoom, unlockRoom };
