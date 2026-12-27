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
    socket.on('join-room', (roomCode) => socket.join(roomCode));

    socket.on('sync-video', ({ roomCode, youtubeUrl }) => {
      socket.to(roomCode).emit('receive-video', youtubeUrl);
    });

    socket.on('sync-play', ({ roomCode, isPlaying, currentTime }) => {
      socket.to(roomCode).emit('receive-play', { isPlaying, currentTime });
    });

    socket.on('webrtc-offer', ({ roomCode, offer }) => {
      socket.to(roomCode).emit('webrtc-offer', offer);
    });

    socket.on('webrtc-answer', ({ roomCode, answer }) => {
      socket.to(roomCode).emit('webrtc-answer', answer);
    });

    socket.on('webrtc-ice', ({ roomCode, candidate }) => {
      socket.to(roomCode).emit('webrtc-ice', candidate);
    });

    socket.on('webrtc-stop', (roomCode) => {
      socket.to(roomCode).emit('webrtc-stop');
    });
  });
}

module.exports = setupSocket;