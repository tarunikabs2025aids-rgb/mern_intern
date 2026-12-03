
const express = require('express');
const router = express.Router();

// Import both controller functions
const { register, login } = require('../Controller/authController');

// Registration API
router.post('/register', register);

// Login API
router.post('/login', login);

module.exports = router;
