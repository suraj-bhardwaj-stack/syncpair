import { useContext, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { io } from "socket.io-client";
import { API_URL } from "../config";
import { AuthContext } from "../context/AuthContext";
import { useWebRTCAudio } from "../hooks/useWebRTCAudio";

const socket = io(API_URL, { autoConnect: false });

function extractYouTubeId(url) {
  const match = url.match(/(?:v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : null;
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
  const { roomCode } = useParams();
  const { isSharing, isReceiving, audioError, audioRef, startSharing, stopSharing } =
    useWebRTCAudio(socket, roomCode);

  const playerRef = useRef(null);
  const playerContainerRef = useRef(null);

  const callRoom = async () => {
    const res = await fetch(`${API_URL}/api/rooms/${roomCode}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) return setError(data.message);
    setRoom(data);
    if (data.queue?.length > 0) {
      setCurrentVideo(extractYouTubeId(data.queue[0].youtubeUrl) || "");
    }
  };

  // Load & sync YouTube IFrame Player API (no restart on pause/play!)
  useEffect(() => {
    if (!currentVideo) return;

    const initPlayer = () => {
      if (playerRef.current) {
        playerRef.current.loadVideoById(currentVideo);
        return;
      }
      playerRef.current = new window.YT.Player(playerContainerRef.current, {
        videoId: currentVideo,
        playerVars: { autoplay: isPlaying ? 1 : 0 },
      });
    };

    if (window.YT && window.YT.Player) {
      initPlayer();
    } else {
      if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
        const tag = document.createElement("script");
        tag.src = "https://www.youtube.com/iframe_api";
        document.body.appendChild(tag);
      }
      window.onYouTubeIframeAPIReady = initPlayer;
    }
  }, [currentVideo]);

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
    socket.emit("sync-video", { roomCode, youtubeUrl });
    const id = extractYouTubeId(youtubeUrl);
    if (id) {
      setCurrentVideo(id);
      setIsPlaying(true);
    }
    setSongTitle("");
    setYoutubeUrl("");
  };

  const handleTogglePlay = () => {
    const next = !isPlaying;
    const currentTime = playerRef.current?.getCurrentTime?.() || 0;
    if (next) {
      playerRef.current?.playVideo?.();
    } else {
      playerRef.current?.pauseVideo?.();
    }
    setIsPlaying(next);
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
      setCurrentVideo(id);
      setIsPlaying(true);
      socket.emit("sync-video", { roomCode, youtubeUrl: url });
    }
  };

  useEffect(() => {
    callRoom();
    socket.auth = { token };
    socket.connect();
    socket.emit("join-room", roomCode);

    socket.on("receive-video", (url) => {
      const id = extractYouTubeId(url);
      if (id) {
        setCurrentVideo(id);
        setIsPlaying(true);
      }
    });

    socket.on("receive-play", ({ isPlaying: remotePlaying, currentTime }) => {
      setIsPlaying(remotePlaying);
      if (playerRef.current) {
        const localTime = playerRef.current.getCurrentTime?.() || 0;
        if (Math.abs(localTime - currentTime) > 1.5) {
          playerRef.current.seekTo?.(currentTime, true);
        }
        if (remotePlaying) {
          playerRef.current.playVideo?.();
        } else {
          playerRef.current.pauseVideo?.();
        }
      }
    });

    return () => {
      socket.off("receive-video");
      socket.off("receive-play");
      socket.disconnect();
    };
  }, [roomCode, token]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold capitalize">{room?.name || "Music Room"}</h1>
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
              Paste a YouTube link on the right to start listening together!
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