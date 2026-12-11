const jwt = require('jsonwebtoken');

/**
 * Authenticates PDF Chatbot requests using a Bearer JWT or token cookie.
 */
const pdfProtect = (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        let token = null;

        if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
            token = authHeader.slice(7).trim();
        } else if (req.cookies?.token) {
            token = req.cookies.token;
        }

        if (!token) {
            return res.status(401).json({
                success: false,
                message: 'Authentication required. Please log in to use the PDF Chatbot.',
            });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const userId = decoded?.id || decoded?._id;
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'Invalid authentication token.',
            });
        }

        req.user = {
            id: String(userId),
            role: decoded.role || 'user',
        };
        return next();
    } catch {
        return res.status(401).json({
            success: false,
            message: 'Session expired or invalid token. Please log in again.',
        });
    }
};

module.exports = { pdfProtect };
