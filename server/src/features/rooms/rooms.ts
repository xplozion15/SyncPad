import argon2 from "argon2";
import { Prisma } from "@prisma/client";
import { v7 as uuidv7 } from "uuid";
import type { NextFunction, Request, Response } from "express";
import { auth } from "../auth/auth.js";
import { database } from "../../database/client.js";

const emptyDocument = { type: "doc", content: [{ type: "paragraph" }] };

function requestHeaders(request: Request) {
  const headers = new Headers();
  for (const [key, value] of Object.entries(request.headers)) {
    if (typeof value === "string") headers.set(key, value);
    else if (Array.isArray(value)) headers.set(key, value.join(", "));
  }
  return headers;
}

async function getSession(request: Request) {
  return auth.api.getSession({ headers: requestHeaders(request) });
}

function hasDocument(value: unknown): value is Prisma.InputJsonValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function canAccessProtectedRoom(request: Request, password: unknown, hash: string) {
  const session = await getSession(request);
  if (!session || typeof password !== "string") return false;
  return argon2.verify(hash, password);
}

async function createRoom(request: Request, response: Response, next: NextFunction) {
  try {
    const title = typeof request.body.title === "string" ? request.body.title.trim() || null : null;
    const password = typeof request.body.password === "string" ? request.body.password : null;
    const session = password ? await getSession(request) : null;

    if (password && !session) {
      response.status(401).json({ message: "Sign in to create a password-protected room." });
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

async function getRoom(request: Request, response: Response, next: NextFunction) {
  try {
    const roomId = Array.isArray(request.params.roomId) ? request.params.roomId[0] : request.params.roomId;
    const room = await database.room.findUnique({ where: { id: roomId } });
    if (!room) {
      response.status(404).json({ message: "Room not found." });
      return;
    }
    response.json({ id: room.id, title: room.title, protected: Boolean(room.passwordHash), document: room.passwordHash ? undefined : room.document });
  } catch (error) {
    next(error);
  }
}

async function unlockRoom(request: Request, response: Response, next: NextFunction) {
  try {
    const roomId = Array.isArray(request.params.roomId) ? request.params.roomId[0] : request.params.roomId;
    const room = await database.room.findUnique({ where: { id: roomId } });
    if (!room) {
      response.status(404).json({ message: "Room not found." });
      return;
    }
    if (!room.passwordHash) {
      response.json({ document: room.document });
      return;
    }
    if (!(await canAccessProtectedRoom(request, request.body.password, room.passwordHash))) {
      response.status(403).json({ message: "Sign in and enter the correct room password." });
      return;
    }
    response.json({ document: room.document });
  } catch (error) {
    next(error);
  }
}

async function updateDocument(request: Request, response: Response, next: NextFunction) {
  try {
    if (!hasDocument(request.body.document)) {
      response.status(400).json({ message: "A valid editor document is required." });
      return;
    }
    const roomId = Array.isArray(request.params.roomId) ? request.params.roomId[0] : request.params.roomId;
    const room = await database.room.findUnique({ where: { id: roomId } });
    if (!room) {
      response.status(404).json({ message: "Room not found." });
      return;
    }
    if (room.passwordHash && !(await canAccessProtectedRoom(request, request.body.password, room.passwordHash))) {
      response.status(403).json({ message: "Room access was not authorized." });
      return;
    }
    await database.room.update({ where: { id: room.id }, data: { document: request.body.document } });
    response.status(204).end();
  } catch (error) {
    next(error);
  }
}

export { createRoom, getRoom, unlockRoom, updateDocument };
