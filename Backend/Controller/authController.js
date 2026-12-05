const User = require('../Models/User');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const databaseUnavailableMessage =
    'Database unavailable. Check your MongoDB connection and Atlas Network Access list.';

const register = async (req, res) => {
    if (mongoose.connection.readyState !== 1) {
        return res.status(503).json({ msg: databaseUnavailableMessage });
    }

    try {
        const { name, email, password } = req.body;
        const existingUser = await User.findOne({ email });

        if (existingUser) {
            return res.status(400).json({ msg: 'email already exist' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const user = await User.create({
            name,
            email,
            password: hashedPassword
        });

        return res.status(201).json({
            msg: 'User registered successfully',
            user
        });
    } catch (error) {
        console.error('Registration failed:', error);

        if (error.code === 11000) {
            return res.status(409).json({ msg: 'An account with this email already exists.' });
        }

        const databaseUnavailable =
            error.name === 'MongooseServerSelectionError' ||
            error.name === 'MongoNetworkError' ||
            error.name === 'MongoNetworkTimeoutError' ||
            mongoose.connection.readyState === 0 ||
            mongoose.connection.readyState === 3;

        return res.status(databaseUnavailable ? 503 : 500).json({
            msg: databaseUnavailable
                ? databaseUnavailableMessage
                : 'Unable to create your account. Please try again.'
        });
    }
};

const login = async (req, res) => {
    try {
        const { email, password } = req.body;
        const user = await User.findOne({ email });

        if (!user) {
            return res.status(400).json({ msg: 'email not registered' });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ msg: 'Password wrong' });
        }

        const token = jwt.sign(
            {
                id: user._id.toString(),
                role: user.role
            },
            process.env.JWT_SECRET,
            { expiresIn: '1d' }
        );

        res.cookie('token', token, {
            httpOnly: true,
            sameSite: 'lax'
        });

        return res.status(200).json({
            jwtToken: token,
            msg: 'Login successful',
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        return res.status(500).json({
            msg: 'login failed',
            error: error.message
        });
    }
};

module.exports = { register, login };