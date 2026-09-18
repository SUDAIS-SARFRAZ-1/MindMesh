import { io } from 'socket.io-client';

// Socket.io connects directly to the backend origin (not through the Vite proxy).
// Matches the backend reference: io("http://localhost:5000", { auth: { token } })
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

let socket = null;

export function connectSocket(token) {
  if (socket) return socket;
  socket = io(SOCKET_URL, {
    auth: { token },
    withCredentials: true,
    transports: ['websocket', 'polling'],
  });
  return socket;
}

export function getSocket() {
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }
}

// Convenience helpers for project rooms
export function joinProjectRoom(projectId) {
  socket?.emit('join_project', projectId);
}

export function leaveProjectRoom(projectId) {
  socket?.emit('leave_project', projectId);
}
