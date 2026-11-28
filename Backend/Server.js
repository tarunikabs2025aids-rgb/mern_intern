const dns = require('dns');

dns.setServers(['8.8.8.8', '8.8.4.4']);

const express = require('express')
const app = express()
require('dotenv').config()
const mongoose = require('mongoose')

mongoose.connect(process.env.MONGO_URL) 
      .then(() => console.log("MongoDB connected"))
      .catch((error) => console.log(error))

app.get('/', (req, res) => {
    res.send("Get api working")
})

app.get('/api', (req, res) => {
    res.send("Get api working")
})

app.listen(3000, () => {
    console.log('server running on 3000');
})