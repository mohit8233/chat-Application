
import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
const onlineUsers = new Map();

const initializeSocket = (server) => {
  const io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL,
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  // SOCKET AUTHENTICATION
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;

      if (!token) {
        return next(new Error("Authentication required"));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      if (decoded.type !== "access") {
        return next(new Error("Invalid access token"));
      }

      const user = await User.findById(decoded.id).select("_id");

      if (!user) {
        return next(new Error("User not found"));
      }

      socket.userId = user._id.toString();

      next();
    } catch (error) {
      next(new Error("Invalid or expired token"));
    }
  });

  // NOTIFY CONVERSATION CONTACTS
  const notifyContacts = async (userId, event, data) => {
    const conversations = await Conversation.find({
      participants: userId,
    }).select("participants");

    const contactIds = new Set();

    conversations.forEach((conversation) => {
      conversation.participants.forEach((participant) => {
        const id = participant.toString();

        if (id !== userId) {
          contactIds.add(id);
        }
      });
    });

    contactIds.forEach((contactId) => {
      io.to(`user:${contactId}`).emit(event, data);
    });
  };

  // SOCKET CONNECTION
  io.on("connection", async (socket) => {
    const userId = socket.userId;

    console.log(`User connected: ${userId}`);

    socket.join(`user:${userId}`);

    // JOIN CONVERSATION ROOM
    socket.on("conversation:join", async (conversationId) => {
      try {
        if (!conversationId) return;

        const conversation = await Conversation.findOne({
          _id: conversationId,
          participants: userId,
        }).select("_id");

        if (!conversation) {
          socket.emit("conversation:error", {
            message: "Conversation not found or access denied",
          });
          return;
        }

        socket.join(`conversation:${conversationId}`);

        socket.emit("conversation:joined", {
          conversationId,
          message: "Conversation joined successfully",
        });
      } catch (error) {
        socket.emit("conversation:error", {
          message: "Unable to join conversation",
        });
      }
    });

    // LEAVE CONVERSATION ROOM
    socket.on("conversation:leave", (conversationId) => {
      if (!conversationId) return;

      socket.leave(`conversation:${conversationId}`);

      socket.emit("conversation:left", {
        conversationId,
      });
    });

    const currentCount = onlineUsers.get(userId) || 0;
    onlineUsers.set(userId, currentCount + 1);

    if (currentCount === 0) {
      await User.findByIdAndUpdate(userId, {
        isOnline: true,
      });

      await notifyContacts(userId, "user:online", {
        userId,
        isOnline: true,
      });
    }
     // TYPING START
socket.on("typing:start", async (conversationId) => {
  try {
    if (!conversationId) return;

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: userId,
    }).select("_id");

    if (!conversation) return;

    socket.to(`conversation:${conversationId}`).emit("typing:start", {
      conversationId,
      userId,
    });
  } catch (error) {
    console.error("Typing Start Error:", error);
  }
});

// TYPING STOP
socket.on("typing:stop", async (conversationId) => {
  try {
    if (!conversationId) return;

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: userId,
    }).select("_id");

    if (!conversation) return;

    socket.to(`conversation:${conversationId}`).emit("typing:stop", {
      conversationId,
      userId,
    });
  } catch (error) {
    console.error("Typing Stop Error:", error);
  }
});

// MESSAGE DELIVERED
socket.on("message:delivered", async ({ messageId }) => {
  try {
    if (!messageId) return;

    const message = await Message.findById(messageId);

    if (!message) return;

    const conversation = await Conversation.findOne({
      _id: message.conversation,
      participants: userId,
    }).select("_id");

    if (!conversation) return;

    if (message.sender.toString() === userId) return;

    await Message.updateOne(
      { _id: messageId },
      { $addToSet: { deliveredTo: userId } }
    );

    io.to(`conversation:${message.conversation}`).emit(
      "message:delivered",
      {
        messageId,
        userId,
      }
    );
  } catch (error) {
    console.error("Message Delivered Error:", error);
  }
});

// MESSAGE SEEN
socket.on("message:seen", async ({ messageId }) => {
  try {
    if (!messageId) return;

    const message = await Message.findById(messageId);

    if (!message) return;

    const conversation = await Conversation.findOne({
      _id: message.conversation,
      participants: userId,
    }).select("_id");

    if (!conversation) return;

    if (message.sender.toString() === userId) return;

    await Message.updateOne(
      { _id: messageId },
      { $addToSet: { seenBy: userId } }
    );

    io.to(`conversation:${message.conversation}`).emit(
      "message:seen",
      {
        messageId,
        userId,
      }
    );
  } catch (error) {
    console.error("Message Seen Error:", error);
  }
});

    // SOCKET DISCONNECTION
    socket.on("disconnect", async () => {
      const count = onlineUsers.get(userId) || 0;

      if (count <= 1) {
        onlineUsers.delete(userId);

        await User.findByIdAndUpdate(userId, {
          isOnline: false,
          lastSeen: new Date(),
        });

        await notifyContacts(userId, "user:offline", {
          userId,
          isOnline: false,
          lastSeen: new Date(),
        });

        console.log(`User disconnected: ${userId}`);
      } else {
        onlineUsers.set(userId, count - 1);
      }
    });
  });

  return io;
};

export default initializeSocket;
