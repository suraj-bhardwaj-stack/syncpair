const jwt = require('jsonwebtoken');

function setupSocket(io) {
  // Bina valid JWT token ke koi Socket connect nahi kar payega
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) {
      return next(new Error('Unauthorized: No token'));
    }
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = decoded.id;
      next();
    } catch {
      return next(new Error('Unauthorized: Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    // Only a member of the room can send events to it
    const sendToRoom = (roomCode, event, data) => {
      if (socket.rooms.has(roomCode)) socket.to(roomCode).emit(event, data);
    };

    socket.on('join-room', (roomCode) => {
      socket.join(roomCode);
      sendToRoom(roomCode, 'request-state', socket.id);
    });

    socket.on('send-state', ({ roomCode, memberId, videoId, isPlaying, currentTime }) => {
      const sameRoom = io.sockets.adapter.rooms.get(roomCode)?.has(memberId);
      if (socket.rooms.has(roomCode) && sameRoom) {
        io.to(memberId).emit('receive-state', { videoId, isPlaying, currentTime });
      }
    });

    socket.on('sync-video', ({ roomCode, youtubeUrl }) => {
      sendToRoom(roomCode, 'receive-video', youtubeUrl);
    });

    socket.on('sync-queue', ({ roomCode, queue }) => {
      sendToRoom(roomCode, 'receive-queue', queue);
    });

    socket.on('sync-play', ({ roomCode, isPlaying, currentTime }) => {
      sendToRoom(roomCode, 'receive-play', { isPlaying, currentTime });
    });

    socket.on('webrtc-offer', ({ roomCode, offer }) => {
      sendToRoom(roomCode, 'webrtc-offer', offer);
    });

    socket.on('webrtc-answer', ({ roomCode, answer }) => {
      sendToRoom(roomCode, 'webrtc-answer', answer);
    });

    socket.on('webrtc-ice', ({ roomCode, candidate }) => {
      sendToRoom(roomCode, 'webrtc-ice', candidate);
    });

    socket.on('webrtc-stop', (roomCode) => {
      sendToRoom(roomCode, 'webrtc-stop');
    });
  });
}

module.exports = setupSocket;
