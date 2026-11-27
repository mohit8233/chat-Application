
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import {
  MessageCircle, Search, Plus, MoreVertical, Phone, Video, Send,
  Paperclip, Smile, Image as ImageIcon, Mic, ArrowLeft, Users,
  CheckCheck, LogOut, X, Trash2, Square, Reply, Bell,
} from "lucide-react";

import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { getSocket } from "../services/socket";

const Chat = () => {
  const { user, logout } = useAuth();

  const [conversations, setConversations] = useState([]);
  const [selectedChat, setSelectedChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [search, setSearch] = useState("");
  const [messageText, setMessageText] = useState("");

  const [loading, setLoading] = useState(true);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);

  // NEW CHAT
  const [showNewChat, setShowNewChat] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [creatingChat, setCreatingChat] = useState(false);

  // MESSAGE MENU
  const [deletingMessage, setDeletingMessage] = useState(null);
  const [openMessageMenu, setOpenMessageMenu] = useState(null);
  const [messageMenuPosition, setMessageMenuPosition] = useState(null);

  // CONVERSATION MENU
  const [openConversationMenu, setOpenConversationMenu] = useState(null);
  const [deletingConversation, setDeletingConversation] = useState(null);

  // REPLY
  const [replyingTo, setReplyingTo] = useState(null);

  // NOTIFICATIONS
  const [notifications, setNotifications] = useState([]);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [loadingNotifications, setLoadingNotifications] = useState(false);

  // TYPING INDICATOR
  const [typingUsers, setTypingUsers] = useState([]);

  // VOICE
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [voiceUploading, setVoiceUploading] = useState(false);

  // REFS
  const messagesEndRef = useRef(null);
  const activeConversationRef = useRef(null);
  const searchRequestRef = useRef(0);
  const fileInputRef = useRef(null);
  const messageRefs = useRef({});

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordingStreamRef = useRef(null);
  const recordingTimerRef = useRef(null);
  const recordingStartTimeRef = useRef(null);
  const voiceConversationIdRef = useRef(null);

  const typingTimeoutRef = useRef(null);
  const typingConversationRef = useRef(null);

  const socket = getSocket();
  const currentUserId = user?._id?.toString();

  // CLOSE MESSAGE MENU
  const closeMessageMenu = () => {
    setOpenMessageMenu(null);
    setMessageMenuPosition(null);
  };

  // OPEN MESSAGE MENU - VIEWPORT POSITIONING
  const handleOpenMessageMenu = (event, messageId, isMine) => {
    event.stopPropagation();

    if (openMessageMenu === messageId) {
      closeMessageMenu();
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();

    const menuWidth = 208;
    const menuHeight = isMine ? 156 : 104;
    const gap = 8;
    const padding = 8;

    let left = rect.right - menuWidth;

    left = Math.max(
      padding,
      Math.min(left, window.innerWidth - menuWidth - padding)
    );

    let top = rect.bottom + gap;

    if (top + menuHeight > window.innerHeight - padding) {
      top = rect.top - menuHeight - gap;
    }

    top = Math.max(
      padding,
      Math.min(top, window.innerHeight - menuHeight - padding)
    );

    setMessageMenuPosition({ top, left });
    setOpenMessageMenu(messageId);
  };

  // STOP TYPING
  const stopTyping = (conversationId = activeConversationRef.current) => {
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }

    if (conversationId && socket?.connected) {
      socket.emit("typing:stop", conversationId);
    }

    if (typingConversationRef.current === conversationId) {
      typingConversationRef.current = null;
    }
  };

  // HANDLE MESSAGE INPUT
  const handleMessageInputChange = (value) => {
    setMessageText(value);

    const conversationId = activeConversationRef.current;

    if (!conversationId || !socket?.connected) return;

    if (!value.trim()) {
      stopTyping(conversationId);
      return;
    }

    if (typingConversationRef.current !== conversationId) {
      typingConversationRef.current = conversationId;
      socket.emit("typing:start", conversationId);
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      socket.emit("typing:stop", conversationId);
      typingTimeoutRef.current = null;
      typingConversationRef.current = null;
    }, 1500);
  };

  // FILTER CONVERSATIONS
  const filteredConversations = useMemo(() => {
    return conversations.filter((conversation) => {
      const otherUser = conversation.participants?.find(
        (participant) =>
          participant._id?.toString() !== currentUserId
      );

      const name = conversation.isGroup
        ? conversation.groupName
        : otherUser?.name;

      return (name || "").toLowerCase().includes(search.toLowerCase());
    });
  }, [conversations, search, currentUserId]);

  // CHAT DETAILS
  const getChatDetails = (conversation) => {
    if (!conversation) return {};

    if (conversation.isGroup) {
      return {
        name: conversation.groupName || "Group Chat",
        avatar: conversation.groupAvatar?.url,
        online: false,
        subtitle: `${conversation.participants?.length || 0} members`,
      };
    }

    const otherUser = conversation.participants?.find(
      (participant) =>
        participant._id?.toString() !== currentUserId
    );

    return {
      name: otherUser?.name || "Unknown User",
      avatar: otherUser?.avatar?.url || otherUser?.avatar,
      online: otherUser?.isOnline || false,
      subtitle: otherUser?.isOnline ? "Online" : "Offline",
    };
  };

  // AVATAR
  const getAvatar = (name) =>
    name?.trim()?.charAt(0)?.toUpperCase() || "U";

  // FORMAT TIME
  const formatTime = (date) => {
    if (!date) return "";

    return new Date(date).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // FORMAT RECORDING TIME
  const formatDuration = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;

    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  // REPLY PREVIEW TEXT
  const getReplyPreview = (message) => {
    if (!message) return "Message unavailable";

    if (message.isDeleted || message.deletedForEveryone) {
      return "This message was deleted";
    }

    if (message.messageType === "image") return "📷 Image";
    if (message.messageType === "voice") return "🎤 Voice message";

    return message.text || "Message";
  };

  // SCROLL TO ORIGINAL MESSAGE
  const scrollToMessage = (messageId) => {
    if (!messageId) return;

    const element = messageRefs.current[messageId];

    if (element) {
      element.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  };

  // UPDATE LAST MESSAGE
  const updateLastMessage = (conversationId, message) => {
    setConversations((previous) =>
      previous.map((conversation) =>
        conversation._id === conversationId
          ? {
              ...conversation,
              lastMessage: message,
              updatedAt: message.createdAt || new Date(),
            }
          : conversation
      )
    );
  };

  // FETCH CONVERSATIONS
  const fetchConversations = async () => {
    try {
      const { data } = await api.get("/conversations");
      setConversations(data.conversations || []);
    } catch (error) {
      console.error("Conversation Error:", error);
    } finally {
      setLoading(false);
    }
  };

  // FETCH NOTIFICATIONS
  const fetchNotifications = async () => {
    try {
      setLoadingNotifications(true);

      const [notificationsResponse, countResponse] = await Promise.all([
        api.get("/notifications"),
        api.get("/notifications/unread-count"),
      ]);

      setNotifications(notificationsResponse.data.notifications || []);
      setUnreadNotificationCount(countResponse.data.unreadCount || 0);
    } catch (error) {
      console.error("Fetch Notifications Error:", error);
    } finally {
      setLoadingNotifications(false);
    }
  };

  // MARK ONE NOTIFICATION AS READ
  const markNotificationRead = async (notificationId) => {
    try {
      await api.put(`/notifications/${notificationId}/read`);

      setNotifications((previous) =>
        previous.map((item) =>
          item._id === notificationId
            ? { ...item, isRead: true }
            : item
        )
      );

      setUnreadNotificationCount((previous) => Math.max(0, previous - 1));
    } catch (error) {
      console.error("Mark Notification Read Error:", error);
    }
  };

  // MARK ALL NOTIFICATIONS AS READ
  const markAllNotificationsRead = async () => {
    try {
      await api.put("/notifications/read-all");

      setNotifications((previous) =>
        previous.map((item) => ({ ...item, isRead: true }))
      );

      setUnreadNotificationCount(0);
    } catch (error) {
      console.error("Mark All Notifications Read Error:", error);
    }
  };

  // OPEN CHAT FROM NOTIFICATION
  const handleNotificationClick = async (notification) => {
    if (!notification.isRead) {
      await markNotificationRead(notification._id);
    }

    setShowNotifications(false);

    const conversationId =
      notification.conversation?._id || notification.conversation;

    const conversation = conversations.find(
      (item) => item._id === conversationId
    );

    if (conversation) await openConversation(conversation);
  };

  // FETCH MESSAGES
  const fetchMessages = async (conversationId) => {
    try {
      const { data } = await api.get(
        `/messages/${conversationId}?page=1&limit=50`
      );

      if (activeConversationRef.current === conversationId) {
        setMessages(data.messages || []);
      }
    } catch (error) {
      console.error("Messages Error:", error);

      if (activeConversationRef.current === conversationId) {
        setMessages([]);
      }
    }
  };

  // OPEN CHAT
  const openConversation = async (conversation) => {
    const previousConversationId = activeConversationRef.current;

    if (previousConversationId) {
      stopTyping(previousConversationId);

      if (
        previousConversationId !== conversation._id &&
        socket?.connected
      ) {
        socket.emit("conversation:leave", previousConversationId);
      }
    }

    activeConversationRef.current = conversation._id;

    setSelectedChat(conversation);
    setMobileChatOpen(true);
    setMessages([]);
    setTypingUsers([]);
    setMessageText("");
    closeMessageMenu();
    setOpenConversationMenu(null);
    setReplyingTo(null);

    if (socket?.connected) {
      socket.emit("conversation:join", conversation._id);
    }

    await fetchMessages(conversation._id);
  };

  // DELETE CHAT FOR CURRENT USER
  const handleDeleteChat = async (conversationId) => {
    if (!conversationId || deletingConversation) return;

    const confirmed = window.confirm(
      "Delete this chat from your chat list? The other person will still have this conversation."
    );

    if (!confirmed) return;

    try {
      setDeletingConversation(conversationId);

      await api.delete(`/conversations/${conversationId}`);

      setConversations((previous) =>
        previous.filter((item) => item._id !== conversationId)
      );

      if (activeConversationRef.current === conversationId) {
        stopTyping(conversationId);

        if (socket?.connected) {
          socket.emit("conversation:leave", conversationId);
        }

        activeConversationRef.current = null;
        setSelectedChat(null);
        setMessages([]);
        setReplyingTo(null);
        setTypingUsers([]);
        setMobileChatOpen(false);
      }

      setOpenConversationMenu(null);
    } catch (error) {
      console.error("Delete Chat Error:", error);

      alert(
        error.response?.data?.message ||
        "Unable to delete chat"
      );
    } finally {
      setDeletingConversation(null);
    }
  };

  // SEARCH USERS
  const searchUsers = async (value) => {
    setUserSearch(value);

    const query = value.trim();
    const requestId = ++searchRequestRef.current;

    if (query.length < 2) {
      setSearchResults([]);
      setSearchingUsers(false);
      return;
    }

    try {
      setSearchingUsers(true);

      const { data } = await api.get(
        `/users/search?q=${encodeURIComponent(query)}`
      );

      if (requestId !== searchRequestRef.current) return;

      setSearchResults(data.users || []);
    } catch (error) {
      if (requestId !== searchRequestRef.current) return;

      console.error("User Search Error:", error);
      setSearchResults([]);
    } finally {
      if (requestId === searchRequestRef.current) {
        setSearchingUsers(false);
      }
    }
  };

  // CLOSE NEW CHAT
  const closeNewChat = () => {
    searchRequestRef.current += 1;
    setShowNewChat(false);
    setUserSearch("");
    setSearchResults([]);
    setSearchingUsers(false);
  };

  // START NEW CHAT
  const startNewChat = async (receiverId) => {
    if (creatingChat) return;

    try {
      setCreatingChat(true);

      const { data } = await api.post("/conversations", {
        receiverId,
      });

      const conversation = data.conversation;

      if (!conversation?._id) {
        throw new Error("Conversation was not returned by server");
      }

      setConversations((previous) => {
        const exists = previous.some(
          (item) => item._id === conversation._id
        );

        if (exists) {
          return [
            conversation,
            ...previous.filter(
              (item) => item._id !== conversation._id
            ),
          ];
        }

        return [conversation, ...previous];
      });

      closeNewChat();
      await openConversation(conversation);
    } catch (error) {
      console.error("Create Conversation Error:", error);

      alert(
        error.response?.data?.message ||
        error.message ||
        "Unable to start conversation"
      );
    } finally {
      setCreatingChat(false);
    }
  };

  // SEND TEXT MESSAGE WITH REPLY
  const handleSendMessage = async (e) => {
    e.preventDefault();

    if (!messageText.trim() || !selectedChat || sending) return;

    const text = messageText.trim();
    const replyMessageId = replyingTo?._id || null;
    const conversationId = selectedChat._id;

    stopTyping(conversationId);

    try {
      setSending(true);
      setMessageText("");

      const { data } = await api.post("/messages", {
        conversationId,
        text,
        replyTo: replyMessageId,
      });

      const newMessage = data.data;

      if (activeConversationRef.current === conversationId) {
        setMessages((previous) => {
          const exists = previous.some(
            (message) => message._id === newMessage._id
          );

          return exists ? previous : [...previous, newMessage];
        });

        setReplyingTo(null);
      }

      updateLastMessage(conversationId, newMessage);
    } catch (error) {
      console.error("Send Message Error:", error);

      if (activeConversationRef.current === conversationId) {
        setMessageText(text);
      }

      alert(
        error.response?.data?.message ||
        "Unable to send message"
      );
    } finally {
      setSending(false);
    }
  };

  // IMAGE UPLOAD
  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];

    if (!file || !selectedChat || uploading) return;

    if (!file.type.startsWith("image/")) {
      alert("Please select a valid image");
      e.target.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      alert("Image size must be less than 10 MB");
      e.target.value = "";
      return;
    }

    try {
      setUploading(true);

      const conversationId = selectedChat._id;
      const formData = new FormData();

      formData.append("media", file);
      formData.append("conversationId", conversationId);

      const { data } = await api.post("/messages/upload", formData);
      const newMessage = data.data;

      if (activeConversationRef.current === conversationId) {
        setMessages((previous) => {
          const exists = previous.some(
            (message) => message._id === newMessage._id
          );

          return exists ? previous : [...previous, newMessage];
        });
      }

      updateLastMessage(conversationId, newMessage);
    } catch (error) {
      console.error("Image Upload Error:", error);

      alert(
        error.response?.data?.message ||
        "Unable to upload image"
      );
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  // DELETE MESSAGE FOR EVERYONE
  const handleDeleteMessage = async (messageId) => {
    if (!messageId || deletingMessage) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this message for everyone?"
    );

    if (!confirmed) return;

    try {
      setDeletingMessage(messageId);

      const { data } = await api.delete(`/messages/${messageId}`);

      const conversationId = activeConversationRef.current;

      const deletedMessage = {
        ...(data.data || {}),
        _id: messageId,
        isDeleted: true,
        deletedForEveryone: true,
        text: "",
        media: null,
      };

      setMessages((previous) =>
        previous.map((message) =>
          message._id === messageId
            ? { ...message, ...deletedMessage }
            : message
        )
      );

      setConversations((previous) =>
        previous.map((conversation) =>
          conversation._id === conversationId &&
          conversation.lastMessage?._id === messageId
            ? { ...conversation, lastMessage: deletedMessage }
            : conversation
        )
      );

      closeMessageMenu();
    } catch (error) {
      console.error("Delete Message Error:", error);

      alert(
        error.response?.data?.message ||
        "Unable to delete message"
      );
    } finally {
      setDeletingMessage(null);
    }
  };

  // DELETE MESSAGE FOR ME
  const handleDeleteMessageForMe = async (messageId) => {
    if (!messageId || deletingMessage) return;

    const confirmed = window.confirm(
      "Delete this message only from your chat?"
    );

    if (!confirmed) return;

    try {
      setDeletingMessage(messageId);

      await api.delete(`/messages/${messageId}/for-me`);

      setMessages((previous) =>
        previous.filter((message) => message._id !== messageId)
      );

      const conversationId = activeConversationRef.current;

      setConversations((previous) =>
        previous.map((conversation) =>
          conversation._id === conversationId &&
          conversation.lastMessage?._id === messageId
            ? {
                ...conversation,
                lastMessage: {
                  ...conversation.lastMessage,
                  text: "Message deleted for you",
                  messageType: "text",
                  media: null,
                  isDeleted: false,
                },
              }
            : conversation
        )
      );

      closeMessageMenu();
    } catch (error) {
      console.error("Delete For Me Error:", error);

      alert(
        error.response?.data?.message ||
        "Unable to delete message"
      );
    } finally {
      setDeletingMessage(null);
    }
  };

  // UPLOAD VOICE MESSAGE
  const uploadVoiceMessage = async (audioBlob, duration, conversationId) => {
    if (!audioBlob || !conversationId) return;

    try {
      setVoiceUploading(true);

      const mimeType = audioBlob.type || "audio/webm";

      const extension = mimeType.includes("mp4")
        ? "m4a"
        : mimeType.includes("ogg")
        ? "ogg"
        : mimeType.includes("mpeg")
        ? "mp3"
        : "webm";

      const audioFile = new File(
        [audioBlob],
        `voice-message-${Date.now()}.${extension}`,
        { type: mimeType }
      );

      const formData = new FormData();

      formData.append("media", audioFile);
      formData.append("conversationId", conversationId);
      formData.append("duration", String(duration));

      const { data } = await api.post("/messages/upload", formData);
      const newMessage = data.data;

      if (activeConversationRef.current === conversationId) {
        setMessages((previous) => {
          const exists = previous.some(
            (message) => message._id === newMessage._id
          );

          return exists ? previous : [...previous, newMessage];
        });
      }

      updateLastMessage(conversationId, newMessage);
    } catch (error) {
      console.error("Voice Upload Error:", error);

      alert(
        error.response?.data?.message ||
        "Unable to send voice message"
      );
    } finally {
      setVoiceUploading(false);
    }
  };

  // START VOICE RECORDING
  const startRecording = async () => {
    if (isRecording || voiceUploading || !selectedChat) return;

    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      alert(
        "Voice recording is not supported in this browser. Please use a supported browser and secure connection."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });

      recordingStreamRef.current = stream;
      audioChunksRef.current = [];
      voiceConversationIdRef.current = selectedChat._id;

      let options = {};

      const supportedTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
        "audio/ogg;codecs=opus",
      ];

      const supportedType = supportedTypes.find((type) =>
        MediaRecorder.isTypeSupported(type)
      );

      if (supportedType) options.mimeType = supportedType;

      const recorder = new MediaRecorder(stream, options);

      mediaRecorderRef.current = recorder;
      recordingStartTimeRef.current = Date.now();

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onerror = (event) => {
        console.error("Recorder Error:", event.error);
        alert("Recording failed. Please try again.");
      };

      recorder.onstop = async () => {
        const mimeType = recorder.mimeType || "audio/webm";

        const audioBlob = new Blob(audioChunksRef.current, {
          type: mimeType,
        });

        const duration = Math.max(
          1,
          Math.round(
            (Date.now() - recordingStartTimeRef.current) / 1000
          )
        );

        const conversationId = voiceConversationIdRef.current;

        if (audioBlob.size > 0 && conversationId) {
          await uploadVoiceMessage(
            audioBlob,
            duration,
            conversationId
          );
        }

        audioChunksRef.current = [];

        stream.getTracks().forEach((track) => track.stop());

        recordingStreamRef.current = null;
        mediaRecorderRef.current = null;
        voiceConversationIdRef.current = null;
      };

      recorder.start();

      setIsRecording(true);
      setRecordingTime(0);

      recordingTimerRef.current = window.setInterval(() => {
        setRecordingTime((previous) => previous + 1);
      }, 1000);
    } catch (error) {
      console.error("Microphone Error:", error);

      recordingStreamRef.current
        ?.getTracks()
        .forEach((track) => track.stop());

      recordingStreamRef.current = null;

      if (error.name === "NotAllowedError") {
        alert("Please allow microphone permission to record voice.");
      } else {
        alert("Unable to access microphone. Please check your device.");
      }
    }
  };

  // STOP VOICE RECORDING
  const stopRecording = () => {
    const recorder = mediaRecorderRef.current;

    if (!recorder || recorder.state === "inactive") return;

    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }

    setIsRecording(false);
    recorder.stop();
  };

  // SOCKET.IO EVENTS
  useEffect(() => {
    if (!socket) return;

    const joinSelectedConversation = () => {
      const conversationId = activeConversationRef.current;

      if (conversationId) {
        socket.emit("conversation:join", conversationId);
      }
    };

    const handleIncomingMessage = (message) => {
      const conversationId =
        message.conversation?._id || message.conversation;

      if (!conversationId) return;

      setConversations((previous) => {
        const updated = previous.map((conversation) =>
          conversation._id === conversationId
            ? {
                ...conversation,
                lastMessage: message,
                updatedAt: message.createdAt,
              }
            : conversation
        );

        return updated.sort(
          (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)
        );
      });

      if (activeConversationRef.current === conversationId) {
        setMessages((previous) => {
          const exists = previous.some(
            (item) => item._id === message._id
          );

          return exists ? previous : [...previous, message];
        });
      }
    };

    const handleMessageDeleted = ({
      messageId,
      conversationId,
    } = {}) => {
      if (!messageId) return;

      setMessages((previous) =>
        previous.map((message) =>
          message._id === messageId
            ? {
                ...message,
                isDeleted: true,
                deletedForEveryone: true,
                text: "",
                media: null,
              }
            : message
        )
      );

      setConversations((previous) =>
        previous.map((conversation) =>
          conversation._id === conversationId &&
          conversation.lastMessage?._id === messageId
            ? {
                ...conversation,
                lastMessage: {
                  ...conversation.lastMessage,
                  isDeleted: true,
                  text: "",
                  media: null,
                },
              }
            : conversation
        )
      );
    };

    const handleGroupCreated = ({ conversation }) => {
      if (!conversation) return;

      setConversations((previous) => {
        const exists = previous.some(
          (item) => item._id === conversation._id
        );

        return exists ? previous : [conversation, ...previous];
      });
    };

    const handleConversationError = (error) => {
      console.error("Socket Conversation Error:", error?.message);
    };

    const handleUserOnline = ({ userId } = {}) => {
      if (!userId) return;

      const updateParticipant = (participant) => {
        if (participant._id?.toString() !== userId.toString()) {
          return participant;
        }

        return { ...participant, isOnline: true };
      };

      setConversations((previous) =>
        previous.map((conversation) => ({
          ...conversation,
          participants: conversation.participants?.map(updateParticipant),
        }))
      );

      setSelectedChat((previous) => {
        if (!previous) return previous;

        return {
          ...previous,
          participants: previous.participants?.map(updateParticipant),
        };
      });
    };

    const handleUserOffline = ({ userId, lastSeen } = {}) => {
      if (!userId) return;

      const updateParticipant = (participant) => {
        if (participant._id?.toString() !== userId.toString()) {
          return participant;
        }

        return {
          ...participant,
          isOnline: false,
          lastSeen: lastSeen || new Date(),
        };
      };

      setConversations((previous) =>
        previous.map((conversation) => ({
          ...conversation,
          participants: conversation.participants?.map(updateParticipant),
        }))
      );

      setSelectedChat((previous) => {
        if (!previous) return previous;

        return {
          ...previous,
          participants: previous.participants?.map(updateParticipant),
        };
      });
    };

    // TYPING START
    const handleTypingStart = ({ conversationId, userId } = {}) => {
      if (!conversationId || !userId) return;

      if (activeConversationRef.current !== conversationId) return;

      if (userId.toString() === currentUserId) return;

      setTypingUsers((previous) =>
        previous.includes(userId.toString())
          ? previous
          : [...previous, userId.toString()]
      );
    };

    // TYPING STOP
    const handleTypingStop = ({ conversationId, userId } = {}) => {
      if (!conversationId || !userId) return;

      if (activeConversationRef.current !== conversationId) return;

      setTypingUsers((previous) =>
        previous.filter((id) => id !== userId.toString())
      );
    };

    const handleNewNotification = (notification) => {
      if (!notification?._id) {
        fetchNotifications();
        return;
      }

      setNotifications((previous) => {
        if (previous.some((item) => item._id === notification._id)) {
          return previous;
        }

        return [notification, ...previous].slice(0, 50);
      });

      if (!notification.isRead) {
        setUnreadNotificationCount((previous) => previous + 1);
      }
    };

    // RESTORE HIDDEN CONVERSATION
    const handleConversationUnhidden = ({ conversationId } = {}) => {
      if (!conversationId) return;

      fetchConversations();
    };

    socket.on("notification:new", handleNewNotification);
    socket.on("connect", joinSelectedConversation);
    socket.on("message:receive", handleIncomingMessage);
    socket.on("message:deleted", handleMessageDeleted);
    socket.on("group:created", handleGroupCreated);
    socket.on("conversation:error", handleConversationError);
    socket.on("user:online", handleUserOnline);
    socket.on("user:offline", handleUserOffline);
    socket.on("typing:start", handleTypingStart);
    socket.on("typing:stop", handleTypingStop);
    socket.on("conversation:unhidden", handleConversationUnhidden);

    if (socket.connected) joinSelectedConversation();

    return () => {
      socket.off("notification:new", handleNewNotification);
      socket.off("connect", joinSelectedConversation);
      socket.off("message:receive", handleIncomingMessage);
      socket.off("message:deleted", handleMessageDeleted);
      socket.off("group:created", handleGroupCreated);
      socket.off("conversation:error", handleConversationError);
      socket.off("user:online", handleUserOnline);
      socket.off("user:offline", handleUserOffline);
      socket.off("typing:start", handleTypingStart);
      socket.off("typing:stop", handleTypingStop);
      socket.off("conversation:unhidden", handleConversationUnhidden);
    };
  }, [socket, currentUserId]);

  // INITIAL LOAD
  useEffect(() => {
    fetchConversations();
    fetchNotifications();
  }, []);

  // CLEANUP
  useEffect(() => {
    return () => {
      const conversationId = activeConversationRef.current;

      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }

      if (conversationId && socket?.connected) {
        socket.emit("typing:stop", conversationId);
        socket.emit("conversation:leave", conversationId);
      }

      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
      }

      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stop();
      }

      recordingStreamRef.current
        ?.getTracks()
        .forEach((track) => track.stop());

      activeConversationRef.current = null;
    };
  }, [socket]);

  // AUTO SCROLL
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages]);

  // LOGOUT
  const handleLogout = async () => {
    await logout();
  };

  const selectedDetails = getChatDetails(selectedChat);

  return (
    <div className="h-screen min-h-[550px] overflow-hidden bg-[#f3f8f4] p-0 sm:p-3 lg:p-5">
      <div className="mx-auto flex h-full max-w-[1600px] overflow-hidden rounded-none border border-[#e5eee7] bg-white shadow-xl shadow-green-900/5 sm:rounded-2xl">

        {/* SIDEBAR */}
        <aside
          className={`${
            mobileChatOpen ? "hidden" : "flex"
          } w-full flex-col border-r border-gray-100 bg-white md:flex md:w-[300px] lg:w-[340px] xl:w-[370px]`}
        >
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-green-600 text-white shadow-md shadow-green-600/20">
                <MessageCircle size={23} />
              </div>

              <div>
                <h1 className="text-xl font-bold tracking-tight text-gray-900">
                  Chatify
                </h1>
                <p className="text-[11px] text-gray-400">
                  Stay connected
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <div className="relative">
                <button
                  onClick={() => setShowNotifications((previous) => !previous)}
                  title="Notifications"
                  className="relative rounded-lg p-2 text-gray-500 transition hover:bg-green-50 hover:text-green-700"
                >
                  <Bell size={21} />
                  {unreadNotificationCount > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                      {unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}
                    </span>
                  )}
                </button>

                {showNotifications && (
                  <>
                    <button
                      aria-label="Close notifications"
                      className="fixed inset-0 z-30 cursor-default"
                      onClick={() => setShowNotifications(false)}
                    />

                    <div className="absolute right-0 top-12 z-40 w-[min(360px,calc(100vw-32px))] overflow-hidden rounded-xl border border-gray-100 bg-white shadow-xl">
                      <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
                        <div>
                          <h3 className="text-sm font-bold text-gray-900">
                            Notifications
                          </h3>
                          <p className="text-xs text-gray-400">
                            {unreadNotificationCount} unread
                          </p>
                        </div>

                        <button
                          onClick={markAllNotificationsRead}
                          disabled={unreadNotificationCount === 0}
                          className="text-xs font-semibold text-green-600 hover:text-green-700 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Mark all read
                        </button>
                      </div>

                      <div className="max-h-[360px] overflow-y-auto">
                        {loadingNotifications ? (
                          <p className="px-4 py-8 text-center text-sm text-gray-400">
                            Loading notifications...
                          </p>
                        ) : notifications.length === 0 ? (
                          <div className="px-4 py-10 text-center">
                            <Bell className="mx-auto mb-2 text-gray-300" size={25} />
                            <p className="text-sm font-medium text-gray-600">
                              No notifications yet
                            </p>
                            <p className="mt-1 text-xs text-gray-400">
                              New messages will appear here
                            </p>
                          </div>
                        ) : (
                          notifications.map((notification) => (
                            <button
                              key={notification._id}
                              onClick={() => handleNotificationClick(notification)}
                              className={`flex w-full items-start gap-3 border-b border-gray-50 px-4 py-3 text-left transition hover:bg-green-50 ${
                                notification.isRead
                                  ? "bg-white"
                                  : "bg-green-50/70"
                              }`}
                            >
                              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
                                <MessageCircle size={17} />
                              </span>

                              <span className="min-w-0 flex-1">
                                <span className="block text-sm font-semibold text-gray-800">
                                  {notification.sender?.name || "Chatify"}
                                </span>

                                <span className="mt-0.5 block break-words text-xs text-gray-500">
                                  {notification.text}
                                </span>

                                <span className="mt-1 block text-[10px] text-gray-400">
                                  {notification.createdAt
                                    ? new Date(notification.createdAt).toLocaleString()
                                    : "Just now"}
                                </span>
                              </span>

                              {!notification.isRead && (
                                <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-green-600" />
                              )}
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>

              <button
                onClick={() => setShowNewChat(true)}
                title="New Chat"
                className="rounded-lg p-2 text-gray-500 transition hover:bg-green-50 hover:text-green-700"
              >
                <Plus size={21} />
              </button>
            </div>
          </div>

          {/* PROFILE */}
          <div className="flex items-center justify-between px-5 py-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-green-100 font-bold text-green-700">
                {getAvatar(user?.name)}
              </div>

              <div className="min-w-0">
                <h3 className="truncate text-sm font-semibold text-gray-900">
                  {user?.name || "My Account"}
                </h3>
                <p className="text-xs text-green-600">My profile</p>
              </div>
            </div>

            <button
              onClick={handleLogout}
              title="Logout"
              className="rounded-lg p-2 text-gray-400 transition hover:bg-red-50 hover:text-red-500"
            >
              <LogOut size={19} />
            </button>
          </div>

          {/* CONVERSATION SEARCH */}
          <div className="px-5 pb-4">
            <div className="flex h-11 items-center gap-3 rounded-xl bg-[#f4f8f5] px-4 transition focus-within:ring-2 focus-within:ring-green-100">
              <Search size={18} className="text-gray-400" />

              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search conversations..."
                className="w-full bg-transparent text-sm text-gray-700 outline-none placeholder:text-gray-400"
              />

              {search && (
                <button onClick={() => setSearch("")}>
                  <X size={16} className="text-gray-400" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between px-5 pb-3">
            <h2 className="text-sm font-bold text-gray-800">Messages</h2>

            <span className="rounded-full bg-green-50 px-2.5 py-1 text-[11px] font-semibold text-green-700">
              {conversations.length}
            </span>
          </div>

          {/* CONVERSATION LIST */}
          <div className="flex-1 overflow-y-auto px-3 pb-3">
            {loading ? (
              <div className="space-y-3 p-2">
                {[1, 2, 3, 4].map((item) => (
                  <div
                    key={item}
                    className="flex animate-pulse items-center gap-3 rounded-xl p-3"
                  >
                    <div className="h-12 w-12 rounded-full bg-gray-100" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 w-1/2 rounded bg-gray-100" />
                      <div className="h-2 w-3/4 rounded bg-gray-100" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="flex flex-col items-center px-5 py-12 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-green-50 text-green-600">
                  <MessageCircle size={25} />
                </div>

                <p className="mt-4 text-sm font-semibold text-gray-700">
                  No conversations found
                </p>

                <p className="mt-1 text-xs text-gray-400">
                  Start a conversation to see it here.
                </p>

                <button
                  onClick={() => setShowNewChat(true)}
                  className="mt-4 rounded-lg bg-green-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-green-700"
                >
                  Start New Chat
                </button>
              </div>
            ) : (
              filteredConversations.map((conversation) => {
                const details = getChatDetails(conversation);
                const active = selectedChat?._id === conversation._id;
                const lastMessage = conversation.lastMessage;

                return (
                  <motion.div
                    key={conversation._id}
                    whileTap={{ scale: 0.98 }}
                    className={`group relative mb-1 flex w-full items-center rounded-xl transition ${
                      active ? "bg-green-50" : "hover:bg-gray-50"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => openConversation(conversation)}
                      className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-3 text-left"
                    >
                      <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-green-100 font-bold text-green-700">
                        {details.avatar ? (
                          <img
                            src={details.avatar}
                            alt={details.name}
                            className="h-full w-full object-cover"
                          />
                        ) : conversation.isGroup ? (
                          <Users size={20} />
                        ) : (
                          getAvatar(details.name)
                        )}

                        {details.online && (
                          <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-green-500" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="truncate text-sm font-semibold text-gray-800">
                            {details.name}
                          </h3>

                          <span className="shrink-0 text-[10px] text-gray-400">
                            {formatTime(
                              lastMessage?.createdAt || conversation.updatedAt
                            )}
                          </span>
                        </div>

                        <p className="mt-1 truncate text-xs text-gray-500">
                          {lastMessage?.isDeleted
                            ? "Message deleted"
                            : lastMessage?.text ||
                              (lastMessage?.messageType === "image"
                                ? "📷 Image"
                                : lastMessage?.messageType === "voice"
                                ? "🎤 Voice message"
                                : "Start a conversation")}
                        </p>
                      </div>
                    </button>

                    {/* CONVERSATION THREE DOTS */}
                    <div className="relative mr-2 shrink-0">
                      <button
                        type="button"
                        title="Chat options"
                        onClick={() =>
                          setOpenConversationMenu(
                            openConversationMenu === conversation._id
                              ? null
                              : conversation._id
                          )
                        }
                        className={`flex h-8 w-8 items-center justify-center rounded-full text-gray-400 transition hover:bg-white hover:text-gray-700 ${
                          openConversationMenu === conversation._id
                            ? "bg-white opacity-100"
                            : "opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto focus:opacity-100"
                        }`}
                      >
                        <MoreVertical size={18} />
                      </button>

                      {openConversationMenu === conversation._id && (
                        <div className="absolute right-0 top-10 z-[100] w-48 overflow-hidden rounded-xl border border-gray-100 bg-white py-1 shadow-xl">
                          <button
                            type="button"
                            disabled={deletingConversation === conversation._id}
                            onClick={() => handleDeleteChat(conversation._id)}
                            className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                          >
                            <Trash2 size={16} />
                            {deletingConversation === conversation._id
                              ? "Deleting..."
                              : "Delete Chat"}
                          </button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })
            )}
          </div>

          <div className="border-t border-gray-100 px-5 py-3">
            <p className="text-center text-[10px] text-gray-400">
              Chatify · Private conversations
            </p>
          </div>
        </aside>

        {/* CHAT AREA */}
        <main
          className={`${
            mobileChatOpen ? "flex" : "hidden"
          } min-w-0 flex-1 flex-col bg-[#f8fbf8] md:flex`}
        >
          {selectedChat ? (
            <>
              {/* CHAT HEADER */}
              <header className="flex h-[76px] shrink-0 items-center justify-between border-b border-gray-100 bg-white px-4 sm:px-6">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    onClick={() => {
                      const conversationId = activeConversationRef.current;

                      stopTyping(conversationId);
                      setTypingUsers([]);

                      if (conversationId && socket?.connected) {
                        socket.emit("conversation:leave", conversationId);
                      }

                      activeConversationRef.current = null;
                      setMobileChatOpen(false);
                      closeMessageMenu();
                      setReplyingTo(null);
                    }}
                    className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 md:hidden"
                  >
                    <ArrowLeft size={20} />
                  </button>

                  <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-green-100 font-bold text-green-700">
                    {selectedDetails.avatar ? (
                      <img
                        src={selectedDetails.avatar}
                        alt={selectedDetails.name}
                        className="h-full w-full object-cover"
                      />
                    ) : selectedChat.isGroup ? (
                      <Users size={20} />
                    ) : (
                      getAvatar(selectedDetails.name)
                    )}

                    {selectedDetails.online && (
                      <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-green-500" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-bold text-gray-900">
                      {selectedDetails.name}
                    </h2>

                    <p className="mt-0.5 truncate text-[11px] text-green-600">
                      {typingUsers.length > 0
                        ? selectedChat.isGroup
                          ? (() => {
                              const names = typingUsers.map((typingUserId) => {
                                const participant = selectedChat.participants?.find(
                                  (item) => item._id?.toString() === typingUserId
                                );

                                return participant?.name || "Someone";
                              });

                              if (names.length === 1) {
                                return `${names[0]} is typing...`;
                              }

                              if (names.length === 2) {
                                return `${names[0]} and ${names[1]} are typing...`;
                              }

                              return `${names[0]} and ${names.length - 1} others are typing...`;
                            })()
                          : "Typing..."
                        : selectedDetails.subtitle}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 sm:gap-2">
                  <button className="rounded-xl p-2.5 text-gray-500 transition hover:bg-green-50 hover:text-green-700">
                    <Search size={19} />
                  </button>

                  <button className="hidden rounded-xl p-2.5 text-gray-500 transition hover:bg-green-50 hover:text-green-700 sm:block">
                    <Phone size={19} />
                  </button>

                  <button className="hidden rounded-xl p-2.5 text-gray-500 transition hover:bg-green-50 hover:text-green-700 sm:block">
                    <Video size={20} />
                  </button>

                  <button className="rounded-xl p-2.5 text-gray-500 transition hover:bg-green-50 hover:text-green-700">
                    <MoreVertical size={20} />
                  </button>
                </div>
              </header>

              {/* MESSAGES */}
              <section
                className="flex-1 overflow-y-auto px-4 py-5 sm:px-7"
                onClick={(e) => {
                  if (!e.target.closest("[data-message-menu]")) {
                    closeMessageMenu();
                  }
                }}
              >
                <div className="mx-auto flex min-h-full max-w-[900px] flex-col justify-end gap-4">
                  {messages.length === 0 ? (
                    <div className="my-auto flex flex-col items-center justify-center py-16 text-center">
                      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-green-100 text-green-700">
                        <MessageCircle size={30} />
                      </div>

                      <h3 className="mt-5 text-base font-bold text-gray-800">
                        Start a conversation
                      </h3>

                      <p className="mt-2 max-w-[250px] text-xs leading-5 text-gray-400">
                        Send your first message and stay connected.
                      </p>
                    </div>
                  ) : (
                    messages.map((message) => {
                      const senderId =
                        message.sender?._id?.toString() ||
                        message.sender?.toString();

                      const isMine = senderId === currentUserId;

                      return (
                        <div
                          key={message._id}
                          ref={(element) => {
                            if (element) {
                              messageRefs.current[message._id] = element;
                            } else {
                              delete messageRefs.current[message._id];
                            }
                          }}
                          className={`flex ${
                            isMine ? "justify-end" : "justify-start"
                          }`}
                        >
                          <div
                            className={`group relative max-w-[85%] rounded-2xl px-4 py-3 shadow-sm sm:max-w-[70%] ${
                              isMine
                                ? "rounded-br-md bg-green-600 text-white"
                                : "rounded-bl-md border border-gray-100 bg-white text-gray-800"
                            }`}
                          >
                            {!isMine && selectedChat.isGroup && (
                              <p className="mb-1 text-[10px] font-bold text-green-700">
                                {message.sender?.name || "Member"}
                              </p>
                            )}

                            {/* REPLIED MESSAGE PREVIEW */}
                            {message.replyTo && (
                              <button
                                type="button"
                                onClick={() => {
                                  const originalMessageId =
                                    typeof message.replyTo === "object"
                                      ? message.replyTo._id
                                      : message.replyTo;

                                  scrollToMessage(originalMessageId);
                                }}
                                className={`mb-2 block w-full rounded-lg border-l-4 p-2 text-left transition ${
                                  isMine
                                    ? "border-green-200 bg-green-700/70 hover:bg-green-700"
                                    : "border-green-500 bg-gray-50 hover:bg-green-100"
                                }`}
                              >
                                <p
                                  className={`text-[11px] font-bold ${
                                    isMine ? "text-green-100" : "text-green-700"
                                  }`}
                                >
                                  {typeof message.replyTo === "object"
                                    ? message.replyTo?.sender?.name ||
                                      "Original message"
                                    : "Original message"}
                                </p>

                                <p
                                  className={`mt-1 truncate text-xs ${
                                    isMine ? "text-white/80" : "text-gray-600"
                                  }`}
                                >
                                  {typeof message.replyTo === "object"
                                    ? getReplyPreview(message.replyTo)
                                    : "Original message"}
                                </p>
                              </button>
                            )}

                            {message.isDeleted ? (
                              <p className="text-xs italic opacity-70">
                                This message was deleted
                              </p>
                            ) : message.messageType === "image" ? (
                              <img
                                src={message.media?.url}
                                alt="Shared image"
                                className="max-h-64 max-w-full rounded-lg object-contain"
                              />
                            ) : message.messageType === "voice" ? (
                              <div className="flex min-w-[180px] items-center gap-2">
                                <Mic size={18} />
                                <audio
                                  controls
                                  src={message.media?.url}
                                  className="h-9 max-w-full"
                                />
                              </div>
                            ) : (
                              <p className="whitespace-pre-wrap break-words text-sm leading-6">
                                {message.text}
                              </p>
                            )}

                            <div
                              className={`mt-1 flex items-center justify-end gap-2 text-[10px] ${
                                isMine ? "text-green-100" : "text-gray-400"
                              }`}
                            >
                              {message.isEdited && <span>Edited</span>}
                              {formatTime(message.createdAt)}

                              {isMine && <CheckCheck size={13} />}
                            </div>

                            {/* MESSAGE OPTIONS TRIGGER */}
                            {!message.isDeleted && (
                              <div
                                data-message-menu
                                className={`absolute -top-3 z-30 transition-opacity duration-150 ${
                                  isMine ? "right-1" : "left-1"
                                } ${
                                  openMessageMenu === message._id
                                    ? "pointer-events-auto opacity-100"
                                    : "pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100"
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={(event) =>
                                    handleOpenMessageMenu(
                                      event,
                                      message._id,
                                      isMine
                                    )
                                  }
                                  title="Message options"
                                  className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-600 shadow-md transition hover:bg-gray-100"
                                >
                                  <MoreVertical size={16} />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}

                  <div ref={messagesEndRef} />
                </div>
              </section>

              {/* MESSAGE INPUT */}
              <footer className="shrink-0 border-t border-gray-100 bg-white px-3 py-3 sm:px-6 sm:py-4">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleImageUpload}
                />

                {/* REPLY COMPOSER */}
                {replyingTo && (
                  <div className="mx-auto mb-3 flex max-w-[900px] items-center justify-between rounded-xl border-l-4 border-green-600 bg-green-50 px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-green-700">
                        Replying to {replyingTo.sender?.name || "message"}
                      </p>

                      <p className="mt-1 truncate text-xs text-gray-600">
                        {getReplyPreview(replyingTo)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setReplyingTo(null)}
                      className="ml-3 shrink-0 rounded-lg p-2 text-gray-500 transition hover:bg-green-100 hover:text-red-500"
                      title="Cancel reply"
                    >
                      <X size={18} />
                    </button>
                  </div>
                )}

                <form
                  onSubmit={handleSendMessage}
                  className="mx-auto flex max-w-[900px] items-center gap-2"
                >
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading || voiceUploading || isRecording}
                    title="Send Image"
                    className="hidden rounded-xl p-2.5 text-gray-400 transition hover:bg-green-50 hover:text-green-700 disabled:opacity-50 sm:block"
                  >
                    <Paperclip size={20} />
                  </button>

                  <div className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-xl bg-[#f4f8f5] px-3 sm:px-4">
                    <button
                      type="button"
                      className="hidden text-gray-400 hover:text-green-600 sm:block"
                    >
                      <Smile size={20} />
                    </button>

                    {isRecording ? (
                      <div className="flex w-full items-center gap-2 text-sm font-medium text-red-500">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                        Recording {formatDuration(recordingTime)}
                      </div>
                    ) : voiceUploading ? (
                      <div className="w-full text-sm text-green-600">
                        Sending voice message...
                      </div>
                    ) : (
                      <input
                        type="text"
                        value={messageText}
                        onChange={(e) =>
                          handleMessageInputChange(e.target.value)
                        }
                        onBlur={() => stopTyping()}
                        placeholder="Type your message..."
                        maxLength={5000}
                        className="w-full min-w-0 bg-transparent text-sm text-gray-700 outline-none placeholder:text-gray-400"
                      />
                    )}

                    <button
                      type="button"
                      disabled={uploading || isRecording || voiceUploading}
                      onClick={() => fileInputRef.current?.click()}
                      title="Send Image"
                      className="text-gray-400 transition hover:text-green-600 disabled:opacity-50"
                    >
                      {uploading ? (
                        <span className="text-xs">...</span>
                      ) : (
                        <ImageIcon size={19} />
                      )}
                    </button>
                  </div>

                  {messageText.trim() && !isRecording ? (
                    <button
                      type="submit"
                      disabled={sending || voiceUploading}
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-green-600 text-white shadow-lg shadow-green-600/20 transition hover:bg-green-700 disabled:opacity-60"
                    >
                      <Send size={19} />
                    </button>
                  ) : isRecording ? (
                    <button
                      type="button"
                      onClick={stopRecording}
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-red-500 text-white shadow-lg shadow-red-500/20 transition hover:bg-red-600"
                      title="Stop and send voice message"
                    >
                      <Square size={18} fill="currentColor" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={startRecording}
                      disabled={uploading || voiceUploading}
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-green-50 text-green-700 transition hover:bg-green-100 disabled:opacity-50"
                      title="Record voice message"
                    >
                      <Mic size={20} />
                    </button>
                  )}
                </form>

                {uploading && (
                  <p className="mt-2 text-center text-xs text-green-600">
                    Uploading image...
                  </p>
                )}

                {isRecording && (
                  <p className="mt-2 text-center text-xs text-red-500">
                    Recording in progress · Tap stop to send
                  </p>
                )}
              </footer>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center px-5 text-center">
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex h-24 w-24 items-center justify-center rounded-[28px] bg-green-100 text-green-700 shadow-lg shadow-green-900/5"
              >
                <MessageCircle size={44} />
              </motion.div>

              <h2 className="mt-7 text-2xl font-bold tracking-tight text-gray-900">
                Welcome to Chatify
              </h2>

              <p className="mt-3 max-w-[320px] text-sm leading-6 text-gray-400">
                Select a conversation from the sidebar to start messaging.
                Your conversations will appear here.
              </p>

              <button
                onClick={() => setShowNewChat(true)}
                className="mt-6 flex items-center gap-2 rounded-xl bg-green-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-green-600/20 transition hover:bg-green-700"
              >
                <Plus size={18} />
                Start New Chat
              </button>
            </div>
          )}
        </main>
      </div>

      {/* MESSAGE MENU PORTAL - FIXED POSITION */}
      {openMessageMenu &&
        messageMenuPosition &&
        createPortal(
          <>
            {/* OUTSIDE CLICK */}
            <div
              className="fixed inset-0 z-[9998]"
              onClick={closeMessageMenu}
            />

            {/* DROPDOWN */}
            <div
              className="fixed z-[9999] w-52 overflow-hidden rounded-xl border border-gray-200 bg-white py-1 text-gray-700 shadow-2xl"
              style={{
                top: messageMenuPosition.top,
                left: messageMenuPosition.left,
              }}
              onClick={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => {
                  const message = messages.find(
                    (item) => item._id === openMessageMenu
                  );

                  if (message) {
                    setReplyingTo(message);
                  }

                  closeMessageMenu();
                }}
                className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-gray-700 transition hover:bg-green-50 hover:text-green-700"
              >
                <Reply size={16} />
                Reply
              </button>

              <button
                type="button"
                disabled={deletingMessage === openMessageMenu}
                onClick={() => {
                  const messageId = openMessageMenu;
                  closeMessageMenu();
                  handleDeleteMessageForMe(messageId);
                }}
                className="flex w-full items-center gap-3 border-t border-gray-100 px-4 py-3 text-left text-sm text-gray-700 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
              >
                <Trash2 size={16} />
                Delete for Me
              </button>

              {(() => {
                const message = messages.find(
                  (item) => item._id === openMessageMenu
                );

                const senderId =
                  message?.sender?._id?.toString() ||
                  message?.sender?.toString();

                const isMine = senderId === currentUserId;

                return isMine ? (
                  <button
                    type="button"
                    disabled={deletingMessage === openMessageMenu}
                    onClick={() => {
                      const messageId = openMessageMenu;
                      closeMessageMenu();
                      handleDeleteMessage(messageId);
                    }}
                    className="flex w-full items-center gap-3 border-t border-gray-100 px-4 py-3 text-left text-sm text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                  >
                    <Trash2 size={16} />
                    Delete for Everyone
                  </button>
                ) : null;
              })()}
            </div>
          </>,
          document.body
        )}

      {/* NEW CHAT MODAL */}
      {showNewChat && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !creatingChat) {
              closeNewChat();
            }
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-gray-100 p-5">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  New Chat
                </h2>
                <p className="mt-1 text-xs text-gray-400">
                  Search users and start a conversation
                </p>
              </div>

              <button
                disabled={creatingChat}
                onClick={closeNewChat}
                className="rounded-lg p-2 text-gray-400 transition hover:bg-gray-100 disabled:opacity-50"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-5">
              <div className="flex items-center gap-3 rounded-xl bg-gray-50 px-4 py-3 focus-within:ring-2 focus-within:ring-green-100">
                <Search size={19} className="shrink-0 text-gray-400" />

                <input
                  type="text"
                  autoFocus
                  value={userSearch}
                  disabled={creatingChat}
                  onChange={(e) => searchUsers(e.target.value)}
                  placeholder="Search name or username..."
                  className="w-full bg-transparent text-sm text-gray-700 outline-none placeholder:text-gray-400"
                />

                {userSearch && (
                  <button
                    type="button"
                    onClick={() => searchUsers("")}
                    className="text-gray-400 hover:text-gray-700"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              <div className="mt-4 max-h-[320px] min-h-[120px] overflow-y-auto">
                {searchingUsers ? (
                  <div className="py-8 text-center">
                    <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-green-600 border-t-transparent" />
                    <p className="mt-3 text-sm text-gray-400">
                      Searching users...
                    </p>
                  </div>
                ) : userSearch.trim().length < 2 ? (
                  <div className="flex flex-col items-center py-8 text-center">
                    <Search size={25} className="text-gray-300" />
                    <p className="mt-3 text-sm text-gray-500">
                      Search for people
                    </p>
                    <p className="mt-1 text-xs text-gray-400">
                      Enter at least 2 characters
                    </p>
                  </div>
                ) : searchResults.length === 0 ? (
                  <div className="py-8 text-center">
                    <Users size={25} className="mx-auto text-gray-300" />
                    <p className="mt-3 text-sm text-gray-500">
                      No users found
                    </p>
                    <p className="mt-1 text-xs text-gray-400">
                      Try another name or username
                    </p>
                  </div>
                ) : (
                  searchResults.map((result) => (
                    <button
                      key={result._id}
                      disabled={creatingChat}
                      onClick={() => startNewChat(result._id)}
                      className="flex w-full items-center gap-3 rounded-xl p-3 text-left transition hover:bg-green-50 disabled:opacity-50"
                    >
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-green-100 font-bold text-green-700">
                        {result.avatar?.url ? (
                          <img
                            src={result.avatar.url}
                            alt={result.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          getAvatar(result.name)
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-sm font-semibold text-gray-800">
                          {result.name}
                        </h3>

                        <p className="truncate text-xs text-gray-400">
                          @{result.username}
                        </p>
                      </div>

                      <span className="shrink-0 text-xs font-semibold text-green-600">
                        {creatingChat ? "Opening..." : "Chat"}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default Chat;
