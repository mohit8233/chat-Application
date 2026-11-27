import cloudinary from "../config/cloudinary.js";
import { Readable } from "node:stream";
import User from "../models/User.js";

// ==========================================
// GET MY PROFILE
// ==========================================

export const getMyProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      user: {
        _id: user._id,
        name: user.name,
        username: user.username,
        email: user.email,
        avatar: user.avatar,
        bio: user.bio,
        isOnline: user.isOnline,
        lastSeen: user.lastSeen,
        isVerified: user.isVerified,
      },
    });
  } catch (error) {
    console.error("Get Profile Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to get profile",
    });
  }
};

// ==========================================
// UPDATE MY PROFILE
// ==========================================

export const updateMyProfile = async (req, res) => {
  try {
    const { name, username, bio } = req.body;

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (name !== undefined) {
      if (!String(name).trim() || String(name).trim().length > 50) {
        return res.status(400).json({
          success: false,
          message: "Name must be between 1 and 50 characters",
        });
      }

      user.name = String(name).trim();
    }

    if (username !== undefined) {
      const normalizedUsername = String(username).trim().toLowerCase();

      if (!/^[a-z0-9_]{3,30}$/.test(normalizedUsername)) {
        return res.status(400).json({
          success: false,
          message: "Username must be 3-30 characters and contain only letters, numbers or underscores",
        });
      }

      const existingUser = await User.findOne({
        username: normalizedUsername,
        _id: { $ne: user._id },
      });

      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: "Username is already taken",
        });
      }

      user.username = normalizedUsername;
    }

    if (bio !== undefined) {
      if (String(bio).length > 150) {
        return res.status(400).json({
          success: false,
          message: "Bio cannot exceed 150 characters",
        });
      }

      user.bio = String(bio).trim();
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user: {
        _id: user._id,
        name: user.name,
        username: user.username,
        email: user.email,
        avatar: user.avatar,
        bio: user.bio,
      },
    });
  } catch (error) {
    console.error("Update Profile Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update profile",
    });
  }
};

export const updateAvatar = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select an image",
      });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const uploadToCloudinary = () =>
      new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder: "chatify/avatars",
            resource_type: "image",
          },
          (error, result) => {
            if (error) return reject(error);
            resolve(result);
          }
        );

        Readable.from(req.file.buffer).pipe(stream);
      });

    const result = await uploadToCloudinary();

    const oldPublicId = user.avatar?.public_id;

    user.avatar = {
      public_id: result.public_id,
      url: result.secure_url,
    };

    await user.save();

    if (oldPublicId) {
      try {
        await cloudinary.uploader.destroy(oldPublicId);
      } catch (deleteError) {
        console.error("Old Avatar Delete Error:", deleteError);
      }
    }

    return res.status(200).json({
      success: true,
      message: "Avatar updated successfully",
      avatar: user.avatar,
    });
  } catch (error) {
    console.error("Avatar Upload Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to upload avatar",
    });
  }
};


export const searchUsers = async (req, res) => {
  try {
    const query = String(req.query.q || "").trim();

    if (!query) {
      return res.status(200).json({
        success: true,
        users: [],
      });
    }

    const safeQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const users = await User.find({
      _id: { $ne: req.user._id },
      $or: [
        { name: { $regex: safeQuery, $options: "i" } },
        { username: { $regex: safeQuery, $options: "i" } },
      ],
    })
      .select("name username avatar isOnline lastSeen")
      .limit(20);

    return res.status(200).json({
      success: true,
      count: users.length,
      users,
    });
  } catch (error) {
    console.error("Search Users Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to search users",
    });
  }
};
