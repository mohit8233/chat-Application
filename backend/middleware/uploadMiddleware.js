
import multer from "multer";

const storage = multer.memoryStorage();

const upload = multer({
  storage,

  limits: {
    fileSize: 15 * 1024 * 1024,
  },

  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
      "audio/mpeg",
      "audio/mp3",
      "audio/wav",
      "audio/ogg",
      "audio/webm",
      "audio/mp4",
      "audio/aac",
      "audio/m4a",
      "audio/x-m4a",
    ];

    if (!allowedTypes.includes(file.mimetype)) {
      return cb(
        new Error("Only supported image and audio files are allowed")
      );
    }

    cb(null, true);
  },
});

export default upload;
