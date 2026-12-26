const express = require('express');
const auth = require('../middleware/auth');
const Room = require('../model/Room');

const router = express.Router()

router.use(auth)

router.post('/create' , async (req, res) =>{
   try{
     const {name} = req.body
    if(!name){
       return res.status(401).json({message : "no room name"})
    }
    const roomCode  = Math.random().toString(35).substring(2, 8).toUpperCase();
    const room = await Room.create({roomCode , name , host : req.userId, queue :[]})
    res.status(200).json(room)
   }catch(err){
    res.status(401).json({message : err.message})
   }
})

router.get('/:roomCode' , async (req, res) =>{
    try{
        const getRoom = await Room.findOne({roomCode : req.params.roomCode.toUpperCase()})
        if(!getRoom){
            throw new Error("Room not found");
        }
        res.status(200).json(getRoom);
    }catch(err){
        res.status(401).json({message : err.message})
    }
})

router.post('/:roomCode/queue' , async (req, res)=>{
   try{
    
     const {title , youtubeUrl} = req.body;
    if(!title || !youtubeUrl){
        return res.status(401).json("Title is missing")
    }
    const room = await Room.findOne({roomCode : req.params.roomCode.toUpperCase()})
    if(!room){
        return res.status(401).json("Room not find")
    }
    room.queue.push({title , youtubeUrl})

    await room.save()
    res.status(200).json(room.queue)
   }catch(err){
         res.status(401).json({message : err.message})
   }
})

module.exports = router;