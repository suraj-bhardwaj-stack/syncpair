# SyncPair

Listen together in real time. Create a room, share the 6-character code, and everyone hears the same YouTube video at the same moment. You can also stream the audio of any browser tab to a friend, without a video call.

**Live demo:** https://syncpair-yvhq.vercel.app

> The backend runs on a free Render instance, so the first request can take up to a minute.

![SyncPair room](docs/room.png)

## Features

- **Rooms:** create a room and invite others with a code or link
- **Synced playback:** play, pause and position stay in sync, including YouTube's own controls
- **Join any time:** new members start from the current position
- **Shared queue:** songs are saved in MongoDB and appear for everyone instantly
- **Virtual Bluetooth:** peer-to-peer tab audio over WebRTC
- **Secure access:** JWT login for both the REST API and the socket connection
- **Recovers by itself:** members rejoin the room after a dropped connection

## Tech stack

| Part | Tools |
|---|---|
| Frontend | React 19, Vite, React Router, Tailwind CSS |
| Backend | Node.js, Express 5, Socket.IO |
| Database | MongoDB with Mongoose |
| Real-time | Socket.IO, WebRTC, YouTube IFrame Player API |
| Auth | JWT, bcryptjs |
| Hosting | Vercel (client), Render (server) |

## How it works

1. **Playback:** the member who plays or pauses sends the state and current time over Socket.IO. Others seek only if they are more than 1.5 seconds apart, which avoids constant jumps.
2. **Joining late:** the server asks the members already in the room for their state and passes it to the new member.
3. **Tab audio:** Socket.IO carries only the WebRTC offer, answer and ICE candidates. The audio itself goes directly between the two browsers.

## Run it locally

You need Node.js 22 or later and a MongoDB connection string.

```bash
git clone https://github.com/suraj-bhardwaj-stack/syncpair.git
cd syncpair
```

**Server:** create `server/.env`

```env
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=any_long_random_string
CLIENT_URL=http://localhost:5173
```

```bash
cd server
npm install
npm start
```

**Client:** in a second terminal

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173. The client uses `http://localhost:5000` by default. Set `VITE_API_URL` to use another server.

## Project structure

```
client/src
  pages/      AuthPage, HomePage, RoomPage
  hooks/      useWebRTCAudio (peer connection and tab audio)
  context/    AuthContext
server
  routes/     auth and room REST APIs
  socket/     socket login, playback sync, WebRTC signaling
  model/      User, Room
  middleware/ JWT check
```

## Known limitations

- Tab audio works between two people at a time, because each member keeps one peer connection.
- There is no TURN server yet, so tab audio may not connect on some restricted networks.
- Sharing tab audio needs a desktop browser that supports it, such as Chrome or Edge.
- Browsers can block autoplay. A new member may need to click play once.
