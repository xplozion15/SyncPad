import { Hocuspocus } from "@hocuspocus/server";
import jwt from "jsonwebtoken";
import { Buffer } from "node:buffer";
import * as Y from "yjs";
import { prisma } from "../../database/client.js";

type CollaborationToken = {
  roomId: string;
  name: string;
  color: string;
};

const tokenLifetime = "10m";

function collaborationSecret() {
  const secret = process.env.COLLABORATION_TOKEN_SECRET || process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("COLLABORATION_TOKEN_SECRET or BETTER_AUTH_SECRET must be configured.");
  return secret;
}

function createCollaborationToken(claims: CollaborationToken) {
  return jwt.sign(claims, collaborationSecret(), { expiresIn: tokenLifetime });
}

function verifyCollaborationToken(token: string) {
  const claims = jwt.verify(token, collaborationSecret());
  if (
    typeof claims !== "object" ||
    claims === null ||
    typeof claims.roomId !== "string" ||
    typeof claims.name !== "string" ||
    typeof claims.color !== "string"
  ) {
    throw new Error("Invalid collaboration token.");
  }
  return claims as CollaborationToken;
}

const hocuspocus = new Hocuspocus<CollaborationToken>({
  debounce: 1_000,
  maxDebounce: 5_000,
  async onAuthenticate({ documentName, token }) {
    const claims = verifyCollaborationToken(token);
    if (claims.roomId !== documentName) throw new Error("Room access was not authorized.");

    const room = await prisma.room.findUnique({ where: { id: documentName }, select: { id: true } });
    if (!room) throw new Error("Room not found.");
    return claims;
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
    if (room.collaborationState) Y.applyUpdate(document, room.collaborationState);
    return document;
  },
  async onStoreDocument({ documentName, document }) {
    await prisma.room.update({
      where: { id: documentName },
      data: { collaborationState: Buffer.from(Y.encodeStateAsUpdate(document)) },
    });
  },
});

export { createCollaborationToken, hocuspocus };
