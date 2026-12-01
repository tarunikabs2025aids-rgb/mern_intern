const dns = require('dns');
dns.setServers(['8.8.8.8', '8.8.4.4']);

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const app = express();
const errorHandler = require('./middleware/errorMiddleware');

const connectDB = require('./Config/db');
require('dotenv').config();

// Middleware
app.use(cors({
    origin: /^http:\/\/localhost:\d+$/
}));
app.use(helmet());
app.use(express.json());

// Print response headers
app.use((req, res, next) => {
    res.on('finish', () => {
        console.log(res.getHeaders());
    });
    next();
});

// Database connection
connectDB();

// Task routes
app.use('/task', require('./Routes/TaskRoutes'));
app.use('/api', require('./Routes/uploadRoutes'));

// Home routes
app.get('/', (req, res) => {
    res.send('Get api working');
});

app.get('/api', (req, res) => {
    res.send('Get api working');
});
app.use(errorHandler);
// Start server
app.listen(3000, () => {
    console.log('Server running on port 3000');
});