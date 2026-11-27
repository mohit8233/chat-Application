
import { createContext, useContext, useEffect, useState } from "react";
import api from "../services/api";
import { connectSocket, disconnectSocket } from "../services/socket";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState(
    localStorage.getItem("chatifyToken")
  );

  useEffect(() => {
    const loadUser = async () => {
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const { data } = await api.get("/users/me");
        const currentUser = data.user || data;
        setUser(currentUser);
        connectSocket(token);
      } catch (error) {
        console.error("User session error:", error);
        localStorage.removeItem("chatifyToken");
        setToken(null);
        setUser(null);
        disconnectSocket();
      } finally {
        setLoading(false);
      }
    };

    loadUser();
  }, [token]);

  const login = (userData, accessToken) => {
    localStorage.setItem("chatifyToken", accessToken);
    setToken(accessToken);
    setUser(userData);
    connectSocket(accessToken);
  };

  const logout = async () => {
    localStorage.removeItem("chatifyToken");
    setToken(null);
    setUser(null);
    disconnectSocket();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        logout,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
