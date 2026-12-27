import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { io } from "socket.io-client";
import { API_URL } from "../config";
import { AuthContext } from "../context/AuthContext";
import { useWebRTCAudio } from "../hooks/useWebRTCAudio";
import WakeUpNotice from "../components/WakeUpNotice";

const socket = io(API_URL, { autoConnect: false });

function connectSocket(token) {
  socket.auth = { token };
  socket.connect();
}

function extractYouTubeId(url) {
  const match = url.match(/(?:v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : null;
}

function loadYouTubeApi(onLoad) {
  if (window.YT?.Player) return onLoad();
  if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    document.body.appendChild(tag);
  }
  window.onYouTubeIframeAPIReady = onLoad;
}

export default function RoomPage() {
  const [room, setRoom] = useState(null);
  const [songTitle, setSongTitle] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [isPlaying, setIsPlaying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [currentVideo, setCurrentVideo] = useState("");

  const { token } = useContext(AuthContext);
  const roomCode = useParams().roomCode.toUpperCase();
  const { isSharing, isReceiving, audioError, audioRef, startSharing, stopSharing } =
    useWebRTCAudio(socket, roomCode);

  const playerRef = useRef(null);
  const playerContainerRef = useRef(null);
  const latestVideoRef = useRef("");
  // Same value as isPlaying, but readable inside player and socket callbacks
  const isPlayingRef = useRef(false);
  // Position to start from when joining a room that is already playing
  const startAtRef = useRef(0);

  const updatePlaying = useCallback((value) => {
    isPlayingRef.current = value;
    setIsPlaying(value);
  }, []);

  const playFromStart = useCallback((id) => {
    startAtRef.current = 0;
    setCurrentVideo(id);
    updatePlaying(true);
  }, [updatePlaying]);

  // Load & sync YouTube IFrame Player API (no restart on pause/play!)
  useEffect(() => {
    if (!currentVideo) return;
    latestVideoRef.current = currentVideo;

    // Show the latest video at the right time, playing or paused like the room
    const showLatestVideo = (player) => {
      const startAt = startAtRef.current;
      startAtRef.current = 0;
      if (isPlayingRef.current) {
        player.loadVideoById(latestVideoRef.current, startAt);
      } else {
        player.cueVideoById(latestVideoRef.current, startAt);
      }
    };

    const initPlayer = () => {
      if (playerRef.current) {
        // Still loading? Then onReady below picks up the latest video
        if (playerRef.current.loadVideoById) showLatestVideo(playerRef.current);
        return;
      }
      playerRef.current = new window.YT.Player(playerContainerRef.current, {
        videoId: currentVideo,
        events: {
          onReady: (e) => showLatestVideo(e.target),
          // Keep the room in sync when someone uses YouTube's own play/pause button
          onStateChange: (e) => {
            const { PLAYING, PAUSED } = window.YT.PlayerState;
            if (e.data !== PLAYING && e.data !== PAUSED) return;
            const playing = e.data === PLAYING;
            if (playing === isPlayingRef.current) return;
            updatePlaying(playing);
            socket.emit("sync-play", {
              roomCode,
              isPlaying: playing,
              currentTime: e.target.getCurrentTime(),
            });
          },
        },
      });
    };

    loadYouTubeApi(initPlayer);
  }, [currentVideo, roomCode, updatePlaying]);

  const handleAddSong = async (e) => {
    e.preventDefault();
    if (!songTitle.trim() || !youtubeUrl.trim()) {
      return setError("Please enter both song title and YouTube URL");
    }
    setError("");
    const res = await fetch(`${API_URL}/api/rooms/${roomCode}/queue`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ title: songTitle, youtubeUrl }),
    });
    const updatedQueue = await res.json();
    if (!res.ok) return setError(updatedQueue.message || "Failed to add song");

    setRoom((prev) => ({ ...prev, queue: updatedQueue }));
    socket.emit("sync-queue", { roomCode, queue: updatedQueue });
    socket.emit("sync-video", { roomCode, youtubeUrl });
    const id = extractYouTubeId(youtubeUrl);
    if (id) {
      playFromStart(id);
    }
    setSongTitle("");
    setYoutubeUrl("");
  };

  const handleTogglePlay = () => {
    const next = !isPlaying;
    const currentTime = playerRef.current?.getCurrentTime?.() || 0;
    updatePlaying(next);
    if (next) {
      playerRef.current?.playVideo?.();
    } else {
      playerRef.current?.pauseVideo?.();
    }
    socket.emit("sync-play", { roomCode, isPlaying: next, currentTime });
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePlayFromQueue = (url) => {
    const id = extractYouTubeId(url);
    if (id) {
      playFromStart(id);
      socket.emit("sync-video", { roomCode, youtubeUrl: url });
    }
  };

  useEffect(() => {
    const loadRoom = async () => {
      try {
        const res = await fetch(`${API_URL}/api/rooms/${roomCode}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (!res.ok) return setError(data.message);
        setRoom(data);
        // Do not replace the video if the room already told us what is playing
        if (data.queue?.length > 0 && !latestVideoRef.current) {
          setCurrentVideo(extractYouTubeId(data.queue[0].youtubeUrl) || "");
        }
      } catch {
        setError("Could not reach the server. Please try again.");
      }
    };
    loadRoom();

    // "connect" also fires after every reconnect, so the room is joined again
    const joinRoom = () => socket.emit("join-room", roomCode);
    const showSocketError = (err) => setError(err.message);
    socket.on("connect", joinRoom);
    socket.on("connect_error", showSocketError);
    connectSocket(token);

    socket.on("receive-video", (url) => {
      const id = extractYouTubeId(url);
      if (id) {
        playFromStart(id);
      }
    });

    socket.on("receive-queue", (queue) => setRoom((prev) => prev && { ...prev, queue }));

    // A new member joined: tell them what is playing right now
    socket.on("request-state", (memberId) => {
      if (!latestVideoRef.current) return;
      socket.emit("send-state", {
        roomCode,
        memberId,
        videoId: latestVideoRef.current,
        isPlaying: isPlayingRef.current,
        currentTime: playerRef.current?.getCurrentTime?.() || 0,
      });
    });

    // Match the play state and time of another member
    const followRoom = (remotePlaying, currentTime) => {
      updatePlaying(remotePlaying);
      const player = playerRef.current;
      if (!player?.seekTo) {
        startAtRef.current = currentTime; // used once the player is ready
        return;
      }
      if (Math.abs(player.getCurrentTime() - currentTime) > 1.5) {
        player.seekTo(currentTime, true);
      }
      if (remotePlaying) {
        player.playVideo();
      } else {
        player.pauseVideo();
      }
    };

    socket.on("receive-state", ({ videoId, isPlaying: remotePlaying, currentTime }) => {
      if (videoId === latestVideoRef.current) {
        followRoom(remotePlaying, currentTime);
        return;
      }
      updatePlaying(remotePlaying);
      startAtRef.current = currentTime;
      latestVideoRef.current = videoId;
      setCurrentVideo(videoId);
    });

    socket.on("receive-play", ({ isPlaying: remotePlaying, currentTime }) => {
      followRoom(remotePlaying, currentTime);
    });

    return () => {
      socket.off("connect", joinRoom);
      socket.off("connect_error", showSocketError);
      socket.off("receive-video");
      socket.off("receive-queue");
      socket.off("receive-play");
      socket.off("request-state");
      socket.off("receive-state");
      socket.disconnect();
    };
  }, [roomCode, token, playFromStart, updatePlaying]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold capitalize">{room?.name || (error ? "Music Room" : "Loading room...")}</h1>
          <span className="px-3 py-1 rounded-full bg-indigo-600/20 text-indigo-400 text-xs font-mono">
            Code: {roomCode}
          </span>
        </div>
        <button
          onClick={handleCopyLink}
          className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-medium cursor-pointer"
        >
          {copied ? "Copied! ✅" : "Copy Invite Link"}
        </button>
      </header>

      <main className="max-w-6xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Player */}
        <div className="lg:col-span-2 space-y-4">
          {currentVideo ? (
            <div className="w-full aspect-video rounded-2xl border border-slate-800 overflow-hidden bg-black">
              <div ref={playerContainerRef} className="w-full h-full" />
            </div>
          ) : (
            <div className="aspect-video rounded-2xl border border-slate-800 bg-slate-900 flex items-center justify-center text-slate-400">
              {room || error ? (
                "Paste a YouTube link on the right to start listening together!"
              ) : (
                <WakeUpNotice text="Loading room..." color="text-slate-300" />
              )}
            </div>
          )}

          <button
            onClick={handleTogglePlay}
            className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-semibold cursor-pointer"
          >
            {isPlaying ? "Pause Sync ⏸️" : "Play Sync ▶️"}
          </button>
        </div>

        {/* Add Song + Queue */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-5">
          <form onSubmit={handleAddSong} className="space-y-3">
            <h2 className="font-bold text-lg">Add to Queue</h2>
            <input
              type="text"
              value={songTitle}
              onChange={(e) => setSongTitle(e.target.value)}
              placeholder="Song title"
              className="w-full px-3 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm outline-none"
            />
            <input
              type="text"
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              placeholder="Paste YouTube URL"
              className="w-full px-3 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm outline-none"
            />
            {error && <p className="text-red-400 text-xs">{error}</p>}
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold cursor-pointer"
            >
              Add & Play
            </button>
          </form>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-400">Shared Queue</h3>
            <ul className="space-y-2">
              {room?.queue?.map((s, idx) => (
                <li
                  key={s._id || idx}
                  onClick={() => handlePlayFromQueue(s.youtubeUrl)}
                  className="p-3 rounded-xl bg-slate-800/70 hover:bg-slate-800 cursor-pointer text-sm flex justify-between items-center"
                >
                  <span>{s.title}</span>
                  <span className="text-xs text-indigo-400">Play ▶</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </main>

      <div className="max-w-6xl mx-auto px-6 pb-8">
        <div className="bg-indigo-950/50 border border-indigo-500/30 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-semibold text-indigo-300">
              {isSharing ? "Broadcasting Audio Live 🔊" : isReceiving ? "Listening to Friend's Audio 🎧" : "Virtual Bluetooth Mode"}
            </p>
            <p className="text-xs text-slate-400">
              Share any YouTube, Spotify, or browser tab audio — no video call!
            </p>
            {audioError && <p className="text-xs text-red-400 mt-1">{audioError}</p>}
          </div>
          <button
            onClick={isSharing ? stopSharing : startSharing}
            className={`px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer ${
              isSharing ? "bg-red-600 hover:bg-red-500" : "bg-indigo-600 hover:bg-indigo-500"
            }`}
          >
            {isSharing ? "Stop Sharing" : "Start Virtual Bluetooth 🎧"}
          </button>
          <audio ref={audioRef} autoPlay controls className={isReceiving ? "h-9" : "hidden"} />
        </div>
      </div>
    </div>
  );
}