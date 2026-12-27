import { useContext, useState } from "react";
import { API_URL } from "../config";
import {
  Mail,
  Lock,
  User,
  LockKeyhole,
  ArrowRight,
} from "lucide-react";
import { AuthContext } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";
import WakeUpNotice from "../components/WakeUpNotice";

function AuthPage() {
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error , setError] = useState("")
  const [loading , setLoading] = useState(false)
  const {login} = useContext(AuthContext)
  const navigate = useNavigate()

//   console.log(login)

  const handleSubmit = async(e) =>{
    e.preventDefault()
    if(!email.trim() || !password.trim() || (!isLogin && !name)){
        setError("All Field are required")
        return
    }
    setLoading(true);
    setError("");
    try{
        const res = await fetch(`${API_URL}/api/auth/${isLogin ? "login" : "register"}`, {method : "POST" , headers : {"Content-type" :"application/json"}, body : JSON.stringify(isLogin ? {email , password} : {name , email , password})})
        const data = await res.json()
        if(!res.ok){
            setError(data.message || "Something went wrong");
            return
        }
        login(data.token, data.user)
        navigate("/");
    }catch(err){
        setError(err.message)
    }
    finally { setLoading(false); }
  }

  const inputStyle = `
    w-full h-12 rounded-xl border border-slate-200
    bg-slate-50 pl-11 pr-4 text-sm text-slate-800
    placeholder:text-slate-400 outline-none
    focus:border-indigo-500 focus:ring-4
    focus:ring-indigo-500/10 transition-all duration-200
  `;

  return (
    <div className="min-h-screen flex items-center justify-center
      bg-gradient-to-br from-slate-100 via-indigo-50 to-violet-100
      px-4 py-10">

      <div className="w-full max-w-[440px] bg-white/95
        rounded-3xl border border-white p-6 sm:p-10
        shadow-[0_20px_70px_-15px_rgba(79,70,229,0.15)]">

        {/* Header */}
        <div className="text-center mb-8">

          <div className="w-14 h-14 mx-auto mb-5
            flex items-center justify-center
            rounded-2xl bg-indigo-600 text-white
            shadow-lg shadow-indigo-200">

            <LockKeyhole size={26} />
          </div>

          <h1 className="text-3xl font-bold tracking-tight
            text-slate-900">
            {isLogin ? "Welcome back" : "Create account"}
          </h1>

          <p className="text-sm text-slate-500 mt-2">
            {isLogin
              ? "Enter your credentials to access your account"
              : "Get started by creating your account"}
          </p>
        </div>

        {/* Form Fields */}
        <form onSubmit={handleSubmit}  className="space-y-5">

          {!isLogin && (
            <div>
              <label className="block text-sm font-medium
                text-slate-700 mb-2">
                Full name
              </label>

              <div className="relative">
                <User
                  size={18}
                  className="absolute left-4 top-1/2
                    -translate-y-1/2 text-slate-400"
                />

                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  className={inputStyle}
                />
              </div>
            </div>
          )}

          {/* Email */}
          <div>
            <label className="block text-sm font-medium
              text-slate-700 mb-2">
              Email address
            </label>

            <div className="relative">
              <Mail
                size={18}
                className="absolute left-4 top-1/2
                  -translate-y-1/2 text-slate-400"
              />

              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className={inputStyle}
              />
            </div>
          </div>

          {/* Password */}
          <div>
            <label className="block text-sm font-medium
              text-slate-700 mb-2">
              Password
            </label>

            <div className="relative">
              <Lock
                size={18}
                className="absolute left-4 top-1/2
                  -translate-y-1/2 text-slate-400"
              />

              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className={inputStyle}
              />
            </div>
          </div>

          {/* Remember & Forgot Password */}
          {isLogin && (
            <div className="flex items-center
              justify-between gap-2 text-sm">

              <label className="flex items-center gap-2
                text-slate-500 cursor-pointer">

                <input
                  type="checkbox"
                  className="w-4 h-4 accent-indigo-600"
                />

                Remember me
              </label>

              <button
                type="button"
                className="text-indigo-600 font-medium
                  hover:text-indigo-800 cursor-pointer">
                Forgot password?
              </button>

            </div>
          )}
            {error && <p className="text-sm text-red-600">{error}</p>}
            {loading && <WakeUpNotice text="Connecting..." />}
          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 flex items-center disabled:opacity-60
              justify-center gap-2 rounded-xl
              bg-indigo-600 text-white font-semibold
              hover:bg-indigo-700 active:scale-[0.98]
              shadow-lg shadow-indigo-200
              transition-all duration-200 cursor-pointer">

            {loading ? "Please wait..." : isLogin ? "Sign in" : "Create account"}

            <ArrowRight size={18} />
          </button>

        </form >

        {/* Footer */}
        <div className="mt-8 pt-6 border-t border-slate-100
          text-center text-sm text-slate-500">

          {isLogin
            ? "Don't have an account?"
            : "Already have an account?"}

          <button
            type="button"
            onClick={() => setIsLogin(!isLogin)}
            className="ml-2 font-semibold text-indigo-600
              hover:text-indigo-800 cursor-pointer">

            {isLogin ? "Sign up" : "Sign in"}

          </button>
        </div>

      </div>
    </div>
  );
}

export default AuthPage;