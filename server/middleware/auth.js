const jwt = require('jsonwebtoken');

module.exports = function authMiddleware(req, res, next){
    const authHeader = req.headers.authorization
    if(!authHeader || !authHeader.startsWith('Bearer ')){
        return res.status(401).json({message : "No Token,  Unauthorized"})
    }
    const token = authHeader.split(' ')[1]
    try{
        const decode = jwt.verify(token , process.env.JWT_SECRET)
        req.userId = decode.id;
        next()
    }catch(err){
        res.status(401).json({message : 'Invalid or expired token'})
    }
}