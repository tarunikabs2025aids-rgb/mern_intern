const jwt = require('jsonwebtoken')
const mongoose = require('mongoose')
const Message = require('../Models/Message')
const User = require('../Models/User')

const initializeChatSocket = (io) => {
    io.use((socket, next) => {
        const token = socket.handshake.auth?.token
        if (!token) {
            return next(new Error('Authentication required'))
        }

        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET)
            if (!decoded.id) {
                return next(new Error('Invalid authentication token'))
            }

            socket.data.userId = decoded.id
            next()
        } catch {
            next(new Error('Invalid authentication token'))
        }
    })

    io.on('connection', (socket) => {
        const { userId } = socket.data
        socket.join(`user:${userId}`)
        socket.emit('chat_ready', { userId })
        console.log('Chat user connected:', userId)

        socket.on('chat_message', async (data, acknowledge) => {
            const receiverId = data?.receiverId
            const content = typeof data?.content === 'string' ? data.content.trim() : ''

            if (
                !mongoose.Types.ObjectId.isValid(receiverId) ||
                receiverId === userId ||
                !content ||
                content.length > 2000
            ) {
                acknowledge?.({ success: false, error: 'Enter a valid recipient ID and a message up to 2000 characters.' })
                return
            }

            try {
                const receiverExists = await User.exists({ _id: receiverId })
                if (!receiverExists) {
                    acknowledge?.({ success: false, error: 'The recipient account was not found.' })
                    return
                }

                const message = await Message.create({
                    sender: userId,
                    receiver: receiverId,
                    content,
                })

                io.to(`user:${receiverId}`).emit('receive_msg', message)
                acknowledge?.({ success: true, message })
            } catch (error) {
                console.error('Unable to send chat message:', error)
                acknowledge?.({ success: false, error: 'Unable to send the message. Please try again.' })
            }
        })

        socket.on('disconnect', () => {
            console.log('Chat user disconnected:', userId)
        })
    })
}

module.exports = initializeChatSocket