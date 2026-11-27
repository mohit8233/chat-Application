
import mongoose from "mongoose";

const conversationSchema = new mongoose.Schema(
  {
    // Conversation members
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
    ],

    // Users who have hidden this conversation from their chat list
    hiddenFor: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        hiddenAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    // False = One-to-One, True = Group
    isGroup: {
      type: Boolean,
      default: false,
    },

    // Prevent duplicate one-to-one conversations
    conversationKey: {
      type: String,
      unique: true,
      sparse: true,
    },

    // Group details
    groupName: {
      type: String,
      trim: true,
      maxlength: 50,
      default: "",
    },

    groupAvatar: {
      public_id: {
        type: String,
        default: "",
      },
      url: {
        type: String,
        default: "",
      },
    },

    groupAdmin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    // Last message reference
    lastMessage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Message",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Conversation validation
conversationSchema.pre("validate", function () {
  if (!this.participants || this.participants.length < 2) {
    this.invalidate(
      "participants",
      "A conversation must have at least 2 participants"
    );
  }

  if (!this.isGroup && this.participants?.length !== 2) {
    this.invalidate(
      "participants",
      "One-to-one conversation must have exactly 2 participants"
    );
  }

  if (this.isGroup && !this.groupName?.trim()) {
    this.invalidate("groupName", "Group name is required");
  }
});

// Indexes
conversationSchema.index({ participants: 1 });
conversationSchema.index({ updatedAt: -1 });
conversationSchema.index({ "hiddenFor.user": 1 });

const Conversation = mongoose.model(
  "Conversation",
  conversationSchema
);

export default Conversation;
