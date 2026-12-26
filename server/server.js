const dotenv = require('dotenv').config()
    const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";
    const setupSocket = require('./socket/socketHandler.js');
    const connectDB = require('./config/db.js')
    const cors = require('cors')
    const express = require('express');
    const http = require('http')
    const {Server} = require('socket.io')
    const app = express();
    app.use(express.json())
    app.use(cors({ origin: [CLIENT_URL, "http://localhost:5173"] }))
    const server = http.createServer(app)
    const io = new Server(server, { cors: { origin: [CLIENT_URL, "http://localhost:5173"] } });
    setupSocket(io)

    const authRouter = require('./routes/authRoutes.js')
    const router = require('./routes/roomRoutes.js');

    app.use('/api/auth' , authRouter)
    app.use('/api/rooms' , router)
    app.get('/api/health' ,(req ,res) =>{
        res.json({status : 'ok'})
    })
    


    

    connectDB().then(()=>{
            server.listen(process.env.PORT || 5000 , ()=>{
            console.log('server is RUNNING')
        })
    })



