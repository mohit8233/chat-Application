
import Notification from "../models/Notification.js";
import mongoose from "mongoose";
import Message from "../models/Message.js";
import Conversation from "../models/Conversation.js";
import cloudinary from "../config/cloudinary.js";
import { Readable } from "node:stream";

// SEND TEXT MESSAGE
export const sendMessage = async (req, res) => {
  try {
    const { conversationId, text, replyTo } = req.body;
    const senderId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID",
      });
    }

    if (!text || !text.trim()) {
      return res.status(400).json({
        success: false,
        message: "Message cannot be empty",
      });
    }

    if (text.trim().length > 5000) {
      return res.status(400).json({
        success: false,
        message: "Message cannot exceed 5000 characters",
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: senderId,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    let validReply = null;

    if (replyTo) {
      if (!mongoose.Types.ObjectId.isValid(replyTo)) {
        return res.status(400).json({
          success: false,
          message: "Invalid reply message ID",
        });
      }

      validReply = await Message.findOne({
        _id: replyTo,
        conversation: conversationId,
      });

      if (!validReply) {
        return res.status(404).json({
          success: false,
          message: "Reply message not found",
        });
      }
    }

    const message = await Message.create({
      conversation: conversationId,
      sender: senderId,
      messageType: "text",
      text: text.trim(),
      replyTo: validReply?._id || null,
    });

    // Restore hidden chats when a new message arrives
    const hiddenUserIds = (conversation.hiddenFor || []).map(
      (item) => item.user.toString()
    );

    conversation.hiddenFor = [];
    conversation.lastMessage = message._id;

    await conversation.save();

    const populatedMessage = await Message.findById(message._id)
      .populate("sender", "name username avatar")
      .populate({
        path: "replyTo",
        populate: {
          path: "sender",
          select: "name username avatar",
        },
      });

    const io = req.app.get("io");

    // REAL-TIME MESSAGE
    if (io) {
      io.to(`conversation:${conversationId}`).emit(
        "message:receive",
        populatedMessage
      );

      // Notify users whose hidden chat has been restored
      hiddenUserIds.forEach((hiddenUserId) => {
        io.to(`user:${hiddenUserId}`).emit(
          "conversation:unhidden",
          {
            conversationId: conversationId.toString(),
            message: populatedMessage,
          }
        );
      });
    }

    // CREATE NOTIFICATIONS
    const recipients = conversation.participants.filter(
      (participant) => participant.toString() !== senderId.toString()
    );

    for (const recipientId of recipients) {
      const notification = await Notification.create({
        recipient: recipientId,
        sender: senderId,
        conversation: conversationId,
        message: populatedMessage._id,
        type: conversation.isGroup ? "group" : "message",
        text: conversation.isGroup
          ? `New message in ${conversation.groupName}`
          : "You received a new message",
      });

      if (io) {
        io.to(`user:${recipientId}`).emit(
          "notification:new",
          notification
        );
      }
    }

    return res.status(201).json({
      success: true,
      message: "Message sent successfully",
      data: populatedMessage,
    });
  } catch (error) {
    console.error("Send Message Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to send message",
    });
  }
};

// GET CONVERSATION MESSAGES
export const getMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID",
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: req.user._id,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    const page = Math.max(1, Number(req.query.page) || 1);

    const limit = Math.min(
      100,
      Math.max(1, Number(req.query.limit) || 30)
    );

    const messageFilter = {
      conversation: conversationId,
      deletedFor: { $ne: req.user._id },
    };

    const messages = await Message.find(messageFilter)
      .populate("sender", "name username avatar")
      .populate({
        path: "replyTo",
        select: "text messageType sender isDeleted deletedForEveryone",
        populate: {
          path: "sender",
          select: "name username avatar",
        },
      })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    const totalMessages = await Message.countDocuments(
      messageFilter
    );

    return res.status(200).json({
      success: true,
      page,
      limit,
      totalMessages,
      totalPages: Math.ceil(totalMessages / limit),
      messages: messages.reverse(),
    });
  } catch (error) {
    console.error("Get Messages Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch messages",
    });
  }
};

// EDIT MESSAGE
export const editMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { text } = req.body;

    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid message ID",
      });
    }

    if (!text || !text.trim() || text.trim().length > 5000) {
      return res.status(400).json({
        success: false,
        message: "Message must be between 1 and 5000 characters",
      });
    }

    const message = await Message.findOne({
      _id: messageId,
      sender: req.user._id,
      messageType: "text",
      isDeleted: false,
      deletedForEveryone: false,
    });

    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Message not found or cannot be edited",
      });
    }

    message.text = text.trim();
    message.isEdited = true;

    await message.save();

    return res.status(200).json({
      success: true,
      message: "Message updated successfully",
      data: message,
    });
  } catch (error) {
    console.error("Edit Message Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to edit message",
    });
  }
};

// DELETE MESSAGE FOR EVERYONE
export const deleteMessage = async (req, res) => {
  try {
    const { messageId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid message ID",
      });
    }

    const message = await Message.findOne({
      _id: messageId,
      sender: req.user._id,
      isDeleted: false,
      deletedForEveryone: false,
    });

    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Message not found",
      });
    }

    message.text = "";
    message.media = {
      public_id: "",
      url: "",
      fileName: "",
      fileSize: 0,
      duration: 0,
    };

    message.isDeleted = true;
    message.deletedForEveryone = true;

    await message.save();

    const io = req.app.get("io");

    if (io) {
      io.to(`conversation:${message.conversation}`).emit(
        "message:deleted",
        {
          messageId: message._id.toString(),
          conversationId: message.conversation.toString(),
        }
      );
    }

    return res.status(200).json({
      success: true,
      message: "Message deleted for everyone",
      data: message,
    });
  } catch (error) {
    console.error("Delete Message Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete message",
    });
  }
};

// DELETE MESSAGE FOR ME
export const deleteMessageForMe = async (req, res) => {
  try {
    const { messageId } = req.params;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid message ID",
      });
    }

    const message = await Message.findById(messageId);

    if (!message || message.deletedForEveryone || message.isDeleted) {
      return res.status(404).json({
        success: false,
        message: "Message not found",
      });
    }

    const conversation = await Conversation.findOne({
      _id: message.conversation,
      participants: userId,
    });

    if (!conversation) {
      return res.status(403).json({
        success: false,
        message: "Not authorized",
      });
    }

    const alreadyDeleted = message.deletedFor.some(
      (id) => id.toString() === userId.toString()
    );

    if (!alreadyDeleted) {
      message.deletedFor.push(userId);
      await message.save();
    }

    return res.status(200).json({
      success: true,
      message: "Message deleted for you",
      messageId: message._id,
    });
  } catch (error) {
    console.error("Delete For Me Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete message",
    });
  }
};

// TOGGLE MESSAGE REACTION
export const toggleMessageReaction = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { emoji } = req.body;

    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid message ID",
      });
    }

    if (
      typeof emoji !== "string" ||
      !emoji.trim() ||
      emoji.length > 16
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid emoji",
      });
    }

    const message = await Message.findById(messageId);

    if (!message || message.isDeleted) {
      return res.status(404).json({
        success: false,
        message: "Message not found",
      });
    }

    const conversation = await Conversation.findOne({
      _id: message.conversation,
      participants: req.user._id,
    });

    if (!conversation) {
      return res.status(403).json({
        success: false,
        message: "You are not a participant in this conversation",
      });
    }

    const existingReactionIndex = message.reactions.findIndex(
      (reaction) =>
        reaction.user.toString() === req.user._id.toString()
    );

    if (existingReactionIndex !== -1) {
      const existingReaction =
        message.reactions[existingReactionIndex];

      if (existingReaction.emoji === emoji.trim()) {
        message.reactions.splice(existingReactionIndex, 1);
      } else {
        existingReaction.emoji = emoji.trim();
      }
    } else {
      message.reactions.push({
        user: req.user._id,
        emoji: emoji.trim(),
      });
    }

    await message.save();

    return res.status(200).json({
      success: true,
      message: "Reaction updated successfully",
      reactions: message.reactions,
    });
  } catch (error) {
    console.error("Message Reaction Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update reaction",
    });
  }
};

// UPLOAD IMAGE / VOICE MESSAGE
export const uploadMessageMedia = async (req, res) => {
  try {
    const { conversationId, duration } = req.body;
    const senderId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select a file",
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: senderId,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    const isImage = req.file.mimetype.startsWith("image/");
    const isAudio = req.file.mimetype.startsWith("audio/");

    if (!isImage && !isAudio) {
      return res.status(400).json({
        success: false,
        message: "Invalid media type",
      });
    }

    const messageType = isImage ? "image" : "voice";

    const uploadResult = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: "chatify/messages",
          resource_type: isImage ? "image" : "video",
        },
        (error, result) => {
          if (error) return reject(error);
          resolve(result);
        }
      );

      Readable.from(req.file.buffer).pipe(stream);
    });

    const message = await Message.create({
      conversation: conversationId,
      sender: senderId,
      messageType,
      text: "",
      media: {
        public_id: uploadResult.public_id,
        url: uploadResult.secure_url,
        fileName: req.file.originalname,
        fileSize: req.file.size,
        duration: isAudio ? Number(duration) || 0 : 0,
      },
    });

    // Restore hidden chats when media message arrives
    const hiddenUserIds = (conversation.hiddenFor || []).map(
      (item) => item.user.toString()
    );

    conversation.hiddenFor = [];
    conversation.lastMessage = message._id;

    await conversation.save();

    const populatedMessage = await Message.findById(message._id)
      .populate("sender", "name username avatar");

    const io = req.app.get("io");

    // REAL-TIME MEDIA MESSAGE
    if (io) {
      io.to(`conversation:${conversationId}`).emit(
        "message:receive",
        populatedMessage
      );

      // Notify users whose hidden chat has been restored
      hiddenUserIds.forEach((hiddenUserId) => {
        io.to(`user:${hiddenUserId}`).emit(
          "conversation:unhidden",
          {
            conversationId: conversationId.toString(),
            message: populatedMessage,
          }
        );
      });
    }

    // CREATE MEDIA NOTIFICATIONS
    const recipients = conversation.participants.filter(
      (participant) => participant.toString() !== senderId.toString()
    );

    for (const recipientId of recipients) {
      const notification = await Notification.create({
        recipient: recipientId,
        sender: senderId,
        conversation: conversationId,
        message: populatedMessage._id,
        type: conversation.isGroup ? "group" : "message",
        text: isImage
          ? "You received a new image"
          : "You received a voice message",
      });

      if (io) {
        io.to(`user:${recipientId}`).emit(
          "notification:new",
          notification
        );
      }
    }

    return res.status(201).json({
      success: true,
      message: "Media uploaded successfully",
      data: populatedMessage,
    });
  } catch (error) {
    console.error("Media Upload Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to upload media",
    });
  }
};

// SEARCH MESSAGES
export const searchMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { q } = req.query;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID",
      });
    }

    if (!q || !q.trim()) {
      return res.status(400).json({
        success: false,
        message: "Search keyword is required",
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: req.user._id,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    const messages = await Message.find({
      conversation: conversationId,
      messageType: "text",
      isDeleted: false,
      deletedFor: { $ne: req.user._id },
      text: { $regex: q.trim(), $options: "i" },
    })
      .populate("sender", "name username avatar")
      .sort({ createdAt: -1 })
      .limit(50);

    return res.status(200).json({
      success: true,
      count: messages.length,
      messages,
    });
  } catch (error) {
    console.error("Search Messages Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to search messages",
    });
  }
};
