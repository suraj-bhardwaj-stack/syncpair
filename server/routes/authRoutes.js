const User = require('../model/User')
const express = require('express')
const bcrypt = require('bcryptjs')
const JWT = require('jsonwebtoken')

const router = express.Router()

router.post('/register' , async (req , res) =>{
    const {name , email , password} = req.body
    try{
        if(!name || !email || !password){
            throw new Error("field not fill");
        }
        const findEmail = await User.findOne({email})
        if(findEmail){
            throw new Error("Email is already Registerd");
        }

        const createHashPassword = await bcrypt.hash(password , 10)
        const user = await User.create({name , email , password: createHashPassword})
        const token = JWT.sign({id : user._id} ,  process.env.JWT_SECRET, {expiresIn : "7d"})

        res.status(200).json({token , user :{id : user._id , name: user.name , email : user.email}})

    }catch(err){
        res.status(400).json({message : err.message})
    }
})

router.post('/login' , async (req , res) =>{
    try{
        const {email , password} = req.body
         if( !email || !password){
            throw new Error("Email and Password is required");
        }
        const user = await User.findOne({email})
        if(!user){
            throw new Error("Invalide creidential")
        }
        const matchPassword = await bcrypt.compare(password , user.password)
        if(!matchPassword){
            throw new Error('Invalid credentials')
        }
         const token = JWT.sign({id : user._id} ,  process.env.JWT_SECRET, {expiresIn : "7d"})
            res.status(200).json({token , user: { id : user._id, name : user.name, email :user.email }})
    }catch(err){
        res.status(400).json({message : err.message})
    }
})

module.exports = router