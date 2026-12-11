
const dns = require('dns');
dns.setServers(['8.8.8.8', '8.8.4.4']);

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const app = express();

const errorHandler = require('./middleware/errorMiddleware');
const connectDB = require('./Config/db');
const http=require('http');
const {Server} = require('socket.io');

require('dotenv').config();
const initializeChatSocket = require('./sockets/chatSocket');

// ==================================
// MIDDLEWARE
// ==================================

app.use(cors({
    origin: /^http:\/\/localhost:\d+$/
}));

app.use(helmet());

// Parse incoming JSON requests
app.use(express.json());

// Parse URL-encoded requests
app.use(express.urlencoded({ extended: true }));

// Print response headers
app.use((req, res, next) => {
    res.on('finish', () => {
        console.log(res.getHeaders());
    });
    next();
});

// ==================================
// DATABASE CONNECTION
// ==================================

connectDB();
const server=http.createServer(app);
const io=new Server(server,{
    cors:{
        origin:'https://mern-intern-ruby.vercel.app/'
    }
});
initializeChatSocket(io);

// ==================================
// ROUTES
// ==================================

// Authentication routes
app.use('/auth', require('./Routes/authRoutes'));

// Task routes
app.use('/task', require('./Routes/TaskRoutes'));

// Upload routes
app.use('/api', require('./Routes/uploadRoutes'));
app.use('/ai', require('./Routes/aiRoutes'))
app.use('/api/pdf', require('./Routes/pdfChatRoutes'));
app.get('/api', (req, res) => {
  res.send('Get api working')
})
// ==================================
// HOME ROUTES
// ==================================

app.get('/', (req, res) => {
    res.send('Get api working');
});

app.get('/api', (req, res) => {
    res.send('Get api working');
});

// ==================================
// ERROR HANDLING
// ==================================
app.use(errorHandler);

// ==================================
// START SERVER
// ==================================

server.listen(3000, () => {
    console.log('Server running on port 3000');
});
module.exports = app;