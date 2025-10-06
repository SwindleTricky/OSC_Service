const jwt = require('jsonwebtoken');

const authMiddleware = (req, res, next) => {
  // console.log('Auth headers:', req.headers.authorization);
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    console.log('Decoded token:', decoded); // Add this log

    if (!decoded.role) {
      return res.status(401).json({ message: 'Invalid token - No role specified' });
    }

    req.user = decoded;
    console.log('User data set:', req.user); // Add this log
    
    next();
  } catch (error) {
    console.error('Token verification failed:', error);
    return res.status(401).json({ message: 'Invalid token' });
  }
};

module.exports = authMiddleware;