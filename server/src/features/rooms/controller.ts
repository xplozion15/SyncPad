import argon2 from "argon2";
import { v7 as uuidv7 } from "uuid";
import type { NextFunction, Request, Response } from "express";
import { prisma } from "../../database/client.js";
import { canAccessProtectedRoom, getSession } from "./middleware.js";
import { createCollaborationToken } from "./collaboration.js";

const emptyDocument = { type: "doc", content: [{ type: "paragraph" }] };

function getRoomId(request: Request) {
  return Array.isArray(request.params.roomId) ? request.params.roomId[0] : request.params.roomId;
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

    const room = await prisma.room.create({
      data: {
        id: uuidv7(),
        title,
        passwordHash: password ? await argon2.hash(password, { type: argon2.argon2id }) : null,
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
    const room = await prisma.room.findUnique({ where: { id: getRoomId(request) } });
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
    const room = await prisma.room.findUnique({ where: { id: getRoomId(request) } });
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

function collaboratorIdentity(value: unknown) {
  if (typeof value !== "object" || value === null) return null;
  const { name, color } = value as Record<string, unknown>;
  if (typeof name !== "string" || typeof color !== "string") return null;
  const trimmedName = name.trim().slice(0, 40);
  if (!trimmedName || !/^#[0-9a-fA-F]{6}$/.test(color)) return null;
  return { name: trimmedName, color };
}

async function createCollaborationAccessToken(request: Request, response: Response, next: NextFunction) {
  try {
    const room = await prisma.room.findUnique({ where: { id: getRoomId(request) } });
    if (!room) {
      response.status(404).json({ message: "Room not found." });
      return;
    }
    const identity = collaboratorIdentity(request.body.identity);
    if (!identity) {
      response.status(400).json({ message: "A collaborator name and color are required." });
      return;
    }
    if (room.passwordHash && !(await canAccessProtectedRoom(request, request.body.password, room.passwordHash))) {
      response.status(403).json({ message: "Room access was not authorized." });
      return;
    }
    const session = await getSession(request);
    response.json({
      token: createCollaborationToken({
        roomId: room.id,
        name: session?.user.name || identity.name,
        color: identity.color,
      }),
    });
  } catch (error) {
    next(error);
  }
}

export { createCollaborationAccessToken, createRoom, getRoom, unlockRoom };
