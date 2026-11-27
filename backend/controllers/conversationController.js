
import Message from "../models/Message.js";
import mongoose from "mongoose";
import Conversation from "../models/Conversation.js";
import User from "../models/User.js";

// CREATE OR GET ONE-TO-ONE CONVERSATION
export const createConversation = async (req, res) => {
  try {
    const { receiverId } = req.body;
    const senderId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(receiverId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid receiver ID",
      });
    }

    if (senderId.toString() === receiverId) {
      return res.status(400).json({
        success: false,
        message: "You cannot chat with yourself",
      });
    }

    const receiver = await User.findById(receiverId);

    if (!receiver) {
      return res.status(404).json({
        success: false,
        message: "Receiver not found",
      });
    }

    const participants = [
      senderId.toString(),
      receiverId,
    ].sort();

    const conversationKey = participants.join("_");

    let conversation = await Conversation.findOne({
      conversationKey,
      isGroup: false,
    });

    if (conversation) {
      // Unhide conversation for current user
      await Conversation.updateOne(
        { _id: conversation._id },
        {
          $pull: {
            hiddenFor: { user: senderId },
          },
        }
      );

      conversation = await Conversation.findById(conversation._id)
        .populate(
          "participants",
          "name username email avatar isOnline lastSeen"
        );

      return res.status(200).json({
        success: true,
        message: "Conversation already exists",
        conversation,
      });
    }

    conversation = await Conversation.create({
      participants,
      conversationKey,
      isGroup: false,
      createdBy: senderId,
    });

    conversation = await Conversation.findById(conversation._id)
      .populate(
        "participants",
        "name username email avatar isOnline lastSeen"
      );

    return res.status(201).json({
      success: true,
      message: "Conversation created successfully",
      conversation,
    });
  } catch (error) {
    console.error("Create Conversation Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create conversation",
    });
  }
};

// GET MY CONVERSATIONS
export const getMyConversations = async (req, res) => {
  try {
    const userId = req.user._id;

    const conversations = await Conversation.find({
      participants: userId,
      "hiddenFor.user": { $ne: userId },
    })
      .populate(
        "participants",
        "name username email avatar isOnline lastSeen"
      )
      .sort({ updatedAt: -1 });

    return res.status(200).json({
      success: true,
      count: conversations.length,
      conversations,
    });
  } catch (error) {
    console.error("Get Conversations Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch conversations",
    });
  }
};

// DELETE / HIDE CHAT FOR CURRENT USER ONLY
export const deleteChat = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID",
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: userId,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    const alreadyHidden = conversation.hiddenFor.some(
      (item) => item.user.toString() === userId.toString()
    );

    if (!alreadyHidden) {
      conversation.hiddenFor.push({
        user: userId,
        hiddenAt: new Date(),
      });

      await conversation.save();
    }

    return res.status(200).json({
      success: true,
      message: "Chat deleted from your chat list successfully",
      conversationId,
    });
  } catch (error) {
    console.error("Delete Chat Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete chat",
    });
  }
};

// GET SINGLE CONVERSATION
export const getConversationById = async (req, res) => {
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
    }).populate(
      "participants",
      "name username email avatar isOnline lastSeen"
    );

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    return res.status(200).json({
      success: true,
      conversation,
    });
  } catch (error) {
    console.error("Get Single Conversation Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch conversation",
    });
  }
};

// CREATE GROUP CONVERSATION
export const createGroupConversation = async (req, res) => {
  try {
    const { groupName, participantIds } = req.body;
    const adminId = req.user._id;

    if (!groupName || !groupName.trim()) {
      return res.status(400).json({
        success: false,
        message: "Group name is required",
      });
    }

    if (!Array.isArray(participantIds) || participantIds.length < 1) {
      return res.status(400).json({
        success: false,
        message: "Add at least one member",
      });
    }

    if (groupName.trim().length > 50) {
      return res.status(400).json({
        success: false,
        message: "Group name cannot exceed 50 characters",
      });
    }

    const uniqueIds = [
      ...new Set([
        adminId.toString(),
        ...participantIds.map((id) => id.toString()),
      ]),
    ];

    const invalidIds = uniqueIds.some(
      (id) => !mongoose.Types.ObjectId.isValid(id)
    );

    if (invalidIds) {
      return res.status(400).json({
        success: false,
        message: "Invalid member ID",
      });
    }

    const users = await User.find({
      _id: { $in: uniqueIds },
    }).select("_id");

    if (users.length !== uniqueIds.length) {
      return res.status(404).json({
        success: false,
        message: "One or more users not found",
      });
    }

    let conversation = await Conversation.create({
      participants: uniqueIds,
      isGroup: true,
      groupName: groupName.trim(),
      groupAdmin: adminId,
      createdBy: adminId,
    });

    conversation = await Conversation.findById(conversation._id)
      .populate(
        "participants",
        "name username email avatar isOnline lastSeen"
      )
      .populate("groupAdmin", "name username avatar");

    // GROUP CREATED SOCKET EVENT
    const io = req.app.get("io");

    if (io) {
      conversation.participants.forEach((participant) => {
        io.to(`user:${participant._id}`).emit("group:created", {
          conversation,
          message: "You were added to a new group",
        });
      });
    }

    return res.status(201).json({
      success: true,
      message: "Group created successfully",
      conversation,
    });
  } catch (error) {
    console.error("Create Group Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create group",
    });
  }
};

// UPDATE GROUP NAME
export const updateGroupName = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { groupName } = req.body;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID",
      });
    }

    if (!groupName || !groupName.trim()) {
      return res.status(400).json({
        success: false,
        message: "Group name is required",
      });
    }

    if (groupName.trim().length > 50) {
      return res.status(400).json({
        success: false,
        message: "Group name cannot exceed 50 characters",
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      isGroup: true,
      participants: userId,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Group not found",
      });
    }

    if (conversation.groupAdmin.toString() !== userId.toString()) {
      return res.status(403).json({
        success: false,
        message: "Only group admin can update group name",
      });
    }

    conversation.groupName = groupName.trim();
    await conversation.save();

    const io = req.app.get("io");

    if (io) {
      io.to(`conversation:${conversationId}`).emit("group:updated", {
        conversationId,
        groupName: conversation.groupName,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Group name updated successfully",
      conversation,
    });
  } catch (error) {
    console.error("Update Group Name Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update group name",
    });
  }
};

// ADD MEMBER TO GROUP
export const addGroupMember = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { memberId } = req.body;
    const userId = req.user._id;

    if (
      !mongoose.Types.ObjectId.isValid(conversationId) ||
      !mongoose.Types.ObjectId.isValid(memberId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid ID",
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      isGroup: true,
      participants: userId,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Group not found",
      });
    }

    if (conversation.groupAdmin.toString() !== userId.toString()) {
      return res.status(403).json({
        success: false,
        message: "Only group admin can add members",
      });
    }

    const memberExists = await User.findById(memberId);

    if (!memberExists) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (
      conversation.participants.some(
        (id) => id.toString() === memberId
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "User is already in this group",
      });
    }

    conversation.participants.push(memberId);
    await conversation.save();

    const updatedConversation = await Conversation.findById(conversationId)
      .populate(
        "participants",
        "name username email avatar isOnline lastSeen"
      )
      .populate("groupAdmin", "name username avatar");

    return res.status(200).json({
      success: true,
      message: "Member added successfully",
      conversation: updatedConversation,
    });
  } catch (error) {
    console.error("Add Group Member Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to add member",
    });
  }
};

// REMOVE MEMBER FROM GROUP
export const removeGroupMember = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { memberId } = req.body;
    const userId = req.user._id;

    if (
      !mongoose.Types.ObjectId.isValid(conversationId) ||
      !mongoose.Types.ObjectId.isValid(memberId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid ID",
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      isGroup: true,
      participants: userId,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Group not found",
      });
    }

    if (conversation.groupAdmin.toString() !== userId.toString()) {
      return res.status(403).json({
        success: false,
        message: "Only group admin can remove members",
      });
    }

    if (memberId === userId.toString()) {
      return res.status(400).json({
        success: false,
        message: "Admin cannot remove themselves",
      });
    }

    const isMember = conversation.participants.some(
      (id) => id.toString() === memberId
    );

    if (!isMember) {
      return res.status(404).json({
        success: false,
        message: "Member not found in group",
      });
    }

    conversation.participants = conversation.participants.filter(
      (id) => id.toString() !== memberId
    );

    await conversation.save();

    const updatedConversation = await Conversation.findById(conversationId)
      .populate(
        "participants",
        "name username email avatar isOnline lastSeen"
      )
      .populate("groupAdmin", "name username avatar");

    return res.status(200).json({
      success: true,
      message: "Member removed successfully",
      conversation: updatedConversation,
    });
  } catch (error) {
    console.error("Remove Group Member Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to remove member",
    });
  }
};

// GET UNREAD MESSAGE COUNTS
export const getUnreadCounts = async (req, res) => {
  try {
    const userId = req.user._id;

    const conversations = await Conversation.find({
      participants: userId,
      "hiddenFor.user": { $ne: userId },
    }).select("_id");

    const unreadCounts = await Promise.all(
      conversations.map(async (conversation) => {
        const count = await Message.countDocuments({
          conversation: conversation._id,
          sender: { $ne: userId },
          seenBy: { $ne: userId },
          isDeleted: false,
        });

        return {
          conversationId: conversation._id,
          unreadCount: count,
        };
      })
    );

    return res.status(200).json({
      success: true,
      unreadCounts,
    });
  } catch (error) {
    console.error("Unread Count Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to get unread counts",
    });
  }
};
