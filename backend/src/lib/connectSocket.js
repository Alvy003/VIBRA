// lib/connectSocket.js
import { verifyToken } from "@clerk/express";

const COMMAND_TIMEOUT_MS = 5000;

/**
 * Dedicated `/connect` Socket.IO namespace for same-account remote playback control.
 * Keeps player presence in memory and authorizes every connection and command
 * using the verified Clerk session token (`socket.data.userId`).
 */
export const initializeConnectSocket = (io) => {
  const connectNs = io.of("/connect");

  // Map<userId, Map<deviceId, PlayerRecord>>
  const playersByUser = new Map();

  const getDeviceList = (userId) => {
    const userMap = playersByUser.get(userId);
    if (!userMap) return [];
    return Array.from(userMap.values()).map(({ socketId: _sid, ...rest }) => rest);
  };

  const broadcastDevices = (userId) => {
    connectNs.to(`user:${userId}`).emit("connect:devices", getDeviceList(userId));
  };

  // Authenticate every /connect socket via Clerk JWT
  connectNs.use(async (socket, next) => {
    try {
      const authToken =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace(/^Bearer\s+/i, "");

      if (!authToken) {
        // console.log("[/connect] Rejected: missing session token");
        return next(new Error("Unauthorized: missing session token"));
      }

      const payload = await verifyToken(authToken, {
        secretKey: process.env.CLERK_SECRET_KEY,
      });

      if (!payload?.sub) {
        // console.log("[/connect] Rejected: invalid session token");
        return next(new Error("Unauthorized: invalid session token"));
      }

      socket.data.userId = payload.sub;
      return next();
    } catch (err) {
      // console.log("[/connect] Rejected:", err?.message || "token verification failed");
      return next(new Error("Unauthorized: token verification failed"));
    }
  });

  connectNs.on("connection", (socket) => {
    const userId = socket.data.userId;
    // console.log(`[/connect] Connected: userId=${userId} socketId=${socket.id}`);
    socket.join(`user:${userId}`);

    // Send current device list immediately on connect
    socket.emit("connect:devices", getDeviceList(userId));

    socket.on("connect:get_devices", (ack) => {
      const devices = getDeviceList(userId);
      if (typeof ack === "function") ack({ ok: true, devices });
      else socket.emit("connect:devices", devices);
    });

    socket.on("connect:register", (payload = {}) => {
      const {
        deviceId,
        name,
        type,
        isPlaying = false,
        track = null,
        position = 0,
        duration = 0,
      } = payload;
      if (!deviceId || typeof deviceId !== "string") return;
      const normalizedType = type === "mobile" ? "mobile" : "web";
      // console.log(`[/connect] Registered: userId=${userId} deviceId=${deviceId} type=${normalizedType} name=${name} isPlaying=${isPlaying}`);

      socket.data.deviceId = deviceId;

      if (!playersByUser.has(userId)) {
        playersByUser.set(userId, new Map());
      }

      playersByUser.get(userId).set(deviceId, {
        deviceId,
        name: typeof name === "string" && name.trim() ? name.trim() : (normalizedType === "mobile" ? "Android Phone" : "Web Player"),
        type: normalizedType,
        socketId: socket.id,
        isPlaying: Boolean(isPlaying),
        track: track || null,
        position: Number.isFinite(position) ? position : 0,
        duration: Number.isFinite(duration) ? duration : 0,
        updatedAt: Date.now(),
      });

      broadcastDevices(userId);
    });

    socket.on("connect:unregister", () => {
      const deviceId = socket.data.deviceId;
      if (!deviceId) return;
      const userMap = playersByUser.get(userId);
      if (userMap) {
        userMap.delete(deviceId);
        if (userMap.size === 0) playersByUser.delete(userId);
      }
      socket.data.deviceId = undefined;
      broadcastDevices(userId);
    });

    socket.on("connect:state", (payload = {}) => {
      const deviceId = payload.deviceId || socket.data.deviceId;
      if (!deviceId) return;

      const userMap = playersByUser.get(userId);
      const existing = userMap?.get(deviceId);
      if (!existing || existing.socketId !== socket.id) return;

      existing.isPlaying = Boolean(payload.isPlaying);
      if (payload.track !== undefined) {
        existing.track = payload.track;
      }
      if (typeof payload.position === "number" && Number.isFinite(payload.position)) {
        existing.position = payload.position;
      }
      if (typeof payload.duration === "number" && Number.isFinite(payload.duration)) {
        existing.duration = payload.duration;
      }
      existing.updatedAt = Date.now();

      connectNs.to(`user:${userId}`).emit("connect:state_update", {
        deviceId,
        isPlaying: existing.isPlaying,
        track: existing.track,
        position: existing.position,
        duration: existing.duration,
        updatedAt: existing.updatedAt,
      });
      broadcastDevices(userId);
    });

    socket.on("connect:command", (payload = {}, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      const { commandId, targetDeviceId, action, issuedAt, position, expectedTrackId } = payload;

      const allowedActions = ["play", "pause", "next", "previous", "seek"];
      if (!commandId || !targetDeviceId || !allowedActions.includes(action)) {
        return reply({
          ok: false,
          commandId,
          error: "INVALID_COMMAND",
          message: "Invalid command payload",
        });
      }

      // Authorize strictly within the verified user's own devices
      const userMap = playersByUser.get(userId);
      const target = userMap?.get(targetDeviceId);
      if (!target) {
        return reply({
          ok: false,
          commandId,
          error: "TARGET_UNAVAILABLE",
          message: "Target browser player is offline",
        });
      }

      const targetSocket = connectNs.sockets.get(target.socketId);
      if (!targetSocket) {
        userMap.delete(targetDeviceId);
        broadcastDevices(userId);
        return reply({
          ok: false,
          commandId,
          error: "TARGET_UNAVAILABLE",
          message: "Target browser player disconnected",
        });
      }

      targetSocket
        .timeout(COMMAND_TIMEOUT_MS)
        .emit(
          "connect:command",
          { commandId, targetDeviceId, action, issuedAt, position, expectedTrackId },
          (err, response) => {
            if (err) {
              return reply({
                ok: false,
                commandId,
                error: "COMMAND_TIMEOUT",
                message: "Browser did not confirm playback state in time",
              });
            }
            return reply(response || { ok: true, commandId });
          }
        );
    });

    socket.on("disconnect", () => {
      const deviceId = socket.data.deviceId;
      if (!deviceId) return;
      const userMap = playersByUser.get(userId);
      if (userMap && userMap.get(deviceId)?.socketId === socket.id) {
        userMap.delete(deviceId);
        if (userMap.size === 0) playersByUser.delete(userId);
        broadcastDevices(userId);
      }
    });
  });

  return connectNs;
};
