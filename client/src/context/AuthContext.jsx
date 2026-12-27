import {createContext , useState} from 'react'

// eslint-disable-next-line react-refresh/only-export-components -- context and provider stay together
export const AuthContext = createContext(null)

export  function AuthProvider({children}){
    const [token , setToken] = useState(localStorage.getItem('syncpair_token') || null)
    const [user , setUser] = useState(()=>{
        const saved = localStorage.getItem('syncpair_user') ; return saved ? JSON.parse(saved) : null
    })

    const login = (newToken , newUser) =>{
        localStorage.setItem('syncpair_token', newToken)
        localStorage.setItem('syncpair_user', JSON.stringify(newUser))
        setToken(newToken) 
        setUser(newUser)
    }

    const logout = () =>{
        localStorage.removeItem('syncpair_token')
        localStorage.removeItem('syncpair_user')
        setToken(null) 
         setUser(null)
    }

    return (<AuthContext.Provider value={{user, token, login, logout}}>{children}</AuthContext.Provider>)
}