import { z } from "zod";
import { env } from "../../env.js";
import { roomIdSchema, tokenSchema } from "../../validation/index.js";
import { Hocuspocus } from "@hocuspocus/server";
import jwt from "jsonwebtoken";
import { Buffer } from "node:buffer";
import * as Y from "yjs";
import { prisma } from "../../database/client.js";

const claimsSchema = tokenSchema.shape.identity.extend({
  roomId: roomIdSchema,
});
type CollaborationToken = z.infer<typeof claimsSchema>;
const secret = env.COLLABORATION_TOKEN_SECRET ?? env.BETTER_AUTH_SECRET;

const tokenLifetime = "10m";
const maxCollaborators = 10;
const collaboratorColors = [
  "#e11d48",
  "#c026d3",
  "#7c3aed",
  "#2563eb",
  "#0891b2",
  "#059669",
  "#65a30d",
  "#d97706",
  "#ea580c",
  "#dc2626",
];

// Keep a small, in-memory presence registry. The document itself remains
// persisted in Postgres; this only controls live connections on this server.
const activeCollaborators = new Map<string, Map<string, string>>();

function createCollaborationToken(claims: CollaborationToken) {
  return jwt.sign(claimsSchema.parse(claims), secret, {
    expiresIn: tokenLifetime,
  });
}

function verifyCollaborationToken(token: string) {
  return claimsSchema.parse(
    jwt.verify(token, secret, { algorithms: ["HS256"] }),
  );
}

const hocuspocus = new Hocuspocus<CollaborationToken>({
  debounce: 1_000,
  maxDebounce: 5_000,
  async onAuthenticate({ documentName, socketId, token }) {
    const claims = verifyCollaborationToken(token);
    if (claims.roomId !== documentName)
      throw new Error("Room access was not authorized.");

    const room = await prisma.room.findUnique({
      where: { id: documentName },
      select: { id: true },
    });
    if (!room) throw new Error("Room not found.");

    const roomCollaborators =
      activeCollaborators.get(documentName) || new Map<string, string>();
    const reservedColor = roomCollaborators.get(socketId);
    if (!reservedColor && roomCollaborators.size >= maxCollaborators) {
      throw new Error("This room already has 10 active collaborators.");
    }

    const color =
      reservedColor ||
      collaboratorColors.find(
        (candidate) => ![...roomCollaborators.values()].includes(candidate),
      );
    if (!color) throw new Error("No collaborator colors are available.");
    roomCollaborators.set(socketId, color);
    activeCollaborators.set(documentName, roomCollaborators);
    return { ...claims, color };
  },
  async beforeHandleAwareness({ context, states }) {
    if (!context) return;
    for (const state of states.values()) {
      state.user = { name: context.name, color: context.color };
    }
  },
  async onLoadDocument({ documentName, document }) {
    const room = await prisma.room.findUnique({
      where: { id: documentName },
      select: { collaborationState: true },
    });
    if (!room) throw new Error("Room not found.");
    if (room.collaborationState)
      Y.applyUpdate(document, room.collaborationState);
    return document;
  },
  async onStoreDocument({ documentName, document }) {
    await prisma.room.update({
      where: { id: documentName },
      data: {
        collaborationState: Buffer.from(Y.encodeStateAsUpdate(document)),
      },
    });
  },
  async onDisconnect({ documentName, socketId }) {
    const roomCollaborators = activeCollaborators.get(documentName);
    if (!roomCollaborators) return;
    roomCollaborators.delete(socketId);
    if (roomCollaborators.size === 0) activeCollaborators.delete(documentName);
  },
});

export { createCollaborationToken, hocuspocus, verifyCollaborationToken };
