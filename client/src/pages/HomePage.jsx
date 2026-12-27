import { useContext, useState } from "react";
import { AuthContext } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";
import { API_URL } from "../config";
import WakeUpNotice from "../components/WakeUpNotice";

export default function HomePage() {
  const { user , token , logout } = useContext(AuthContext);
  const [roomName , setRoomName] = useState("");
  const [code , setCode] = useState("")
  const [error , setError] = useState("");
  const [loading , setLoading] = useState(false)
  const navigate = useNavigate()

  // Shared by create and join: calls the API, then opens the room
  const openRoom = async (path, options = {}) => {
    setLoading(true)
    setError("")
    try {
      const res = await fetch(`${API_URL}/api/rooms/${path}`, {
        ...options,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (!res.ok) return setError(data.message || "Room not found")
      navigate(`/room/${data.roomCode}`)
    } catch {
      setError("Could not reach the server. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  const handleCreateRoom = (e) => {
    e.preventDefault()
    if (!roomName.trim()) return setError("Please enter a room name")
    openRoom("create", { method: "POST", body: JSON.stringify({ name: roomName }) })
  }

  const handleJoinRoom = (e) => {
    e.preventDefault()
    const cleanCode = code.trim().toUpperCase()
    if (!cleanCode) return setError("Please enter a room code")
    openRoom(cleanCode)
  }

  return (
    <>
   <header className="w-full bg-white shadow-sm border-b border-slate-200">

      <div className="flex items-center justify-between px-4 sm:px-8 py-4">

        <span className="text-xl font-bold text-slate-800 capitalize">
          Hi, {user?.name} 👋
        </span>

        <button onClick={logout} className="px-6 py-2.5 rounded-lg bg-indigo-600
          text-white font-medium hover:bg-indigo-700
          transition-all duration-200 cursor-pointer">
          Logout
        </button>
      </div>
    </header>

    <div className="max-w-4xl mx-auto px-4 py-10">

  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

    {/* Create Room */}
    <form
      onSubmit={handleCreateRoom}
      className="bg-white rounded-2xl border border-slate-200
        shadow-sm p-6 sm:p-8"
    >
      <h2 className="text-2xl font-bold text-slate-800 mb-2">
        Create Room
      </h2>

      <p className="text-sm text-slate-500 mb-6">
        Create a new room and invite your friends.
      </p>

      <label className="block text-sm font-medium text-slate-700 mb-2">
        Room name
      </label>

      <input
        type="text"
        value={roomName}
        onChange={(e) => setRoomName(e.target.value)}
        placeholder="Enter room name"
        className="w-full px-4 py-3 rounded-xl border
          border-slate-200 bg-slate-50 text-slate-800
          outline-none focus:border-indigo-500
          focus:ring-4 focus:ring-indigo-500/10
          transition-all duration-200"
      />

      <button
        type="submit"
        disabled={loading}
        className="disabled:opacity-60 w-full mt-5 py-3 rounded-xl
          bg-indigo-600 text-white font-semibold
          hover:bg-indigo-700 active:scale-[0.98]
          transition-all duration-200 cursor-pointer"
      >
        Create Room
      </button>

      {error &&  <p className="text-red-600">{error}</p>}

    </form>


     {/* Join Room */}
    <form
      onSubmit={handleJoinRoom}
      className="bg-white rounded-2xl border border-slate-200
        shadow-sm p-6 sm:p-8"
    >
      <h2 className="text-2xl font-bold text-slate-800 mb-2">
        Join Room
      </h2>

      <p className="text-sm text-slate-500 mb-6">
        Enter a room code to join an existing room.
      </p>

      <label className="block text-sm font-medium text-slate-700 mb-2">
        Room code
      </label>

      <input
        type="text"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder="Enter room code"
        className="w-full px-4 py-3 rounded-xl border
          border-slate-200 bg-slate-50 text-slate-800
          outline-none focus:border-indigo-500
          focus:ring-4 focus:ring-indigo-500/10
          transition-all duration-200"
      />

      <button
        type="submit"
        disabled={loading}
        className="disabled:opacity-60 w-full mt-5 py-3 rounded-xl border
          border-indigo-600 text-indigo-600 font-semibold
          hover:bg-indigo-600 hover:text-white
          active:scale-[0.98] transition-all
          duration-200 cursor-pointer"
      >
        Join Room
      </button>
        {error &&  <p className="text-red-600">{error}</p>}
    </form>

    </div>

  {loading && <div className="mt-6"><WakeUpNotice text="Opening room..." /></div>}
    </div>

    </>
  );
}