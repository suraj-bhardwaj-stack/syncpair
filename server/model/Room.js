const mongoose = require('mongoose')

const RoomSchema = new mongoose.Schema({
    roomCode :{
        type :   String,
        required: true,
        unique : true, 
        uppercase : true
    },
    name :{
        type : String,
        required : true,
        trim : true
    },
    host : {
        type: mongoose.Schema.Types.ObjectId,
        ref : 'User',
        required : true
    },
    queue :[{
        title : String, 
        youtubeUrl : String
    }]
}, {timestamps : true})


module.exports = mongoose.model('Room' , RoomSchema)