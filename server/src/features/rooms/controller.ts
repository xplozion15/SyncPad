import { Busy, checked, limits } from "../../limits.js";
import argon2 from "argon2";
import { Prisma } from "@prisma/client";
import { v7 as uuidv7 } from "uuid";
import type { NextFunction, Request, Response } from "express";
import { prisma as database } from "../../database/client.js";
import { getSession } from "./middleware.js";
import { createCollaborationToken } from "./collaboration.js";

const emptyDocument = { type: "doc", content: [{ type: "paragraph" }] };

function hasDocument(value: unknown): value is Prisma.InputJsonValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getRoomId(request: Request) {
  return Array.isArray(request.params.roomId)
    ? request.params.roomId[0]
    : request.params.roomId;
}

async function canAccessProtectedRoom(
  request: Request,
  password: unknown,
  hash: string,
) {
  const session = await getSession(request);
  if (!session || typeof password !== "string") return false;
  // Both unlock and token issuance verify the same room password.
  const key = JSON.stringify([session.user.id, getRoomId(request)]);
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
  request: Request,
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
        creatorId: session?.user.id,
      },
      select: { id: true },
    });
    response.status(201).json({ id: room.id, path: `/room/${room.id}` });
  } catch (error) {
    next(error);
  }
}

async function getRoom(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const room = await database.room.findUnique({
      where: { id: getRoomId(request) },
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
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const room = await database.room.findUnique({
      where: { id: getRoomId(request) },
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

async function updateDocument(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    if (!hasDocument(request.body.document)) {
      response
        .status(400)
        .json({ message: "A valid editor document is required." });
      return;
    }
    const room = await database.room.findUnique({
      where: { id: getRoomId(request) },
    });
    if (!room) {
      response.status(404).json({ message: "Room not found." });
      return;
    }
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
    await database.room.update({
      where: { id: room.id },
      data: { document: request.body.document },
    });
    response.status(204).end();
  } catch (error) {
    next(error);
  }
}

async function createCollaborationAccessToken(request: Request, response: Response, next: NextFunction) {
  try {
    const room = await database.room.findUnique({ where: { id: getRoomId(request) } });
    if (!room) {
      response.status(404).json({ message: "Room not found." });
      return;
    }
    const { identity } = request.body;
    if (room.passwordHash && !(await canAccessProtectedRoom(request, request.body.password, room.passwordHash))) {
      response.status(403).json({ message: "Room access was not authorized." });
      return;
    }
    const session = await getSession(request);
    response.json({ token: createCollaborationToken({ roomId: room.id, name: (session?.user.name || identity.name).slice(0, 40), color: identity.color }) });
  } catch (error) {
    next(error);
  }
}

export { createCollaborationAccessToken, createRoom, getRoom, unlockRoom, updateDocument };
