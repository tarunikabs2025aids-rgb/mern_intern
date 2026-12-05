import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import socket from '../socker'

const subscribeToConnection = (onStoreChange) => {
    socket.on('connect', onStoreChange)
    socket.on('disconnect', onStoreChange)

    return () => {
        socket.off('connect', onStoreChange)
        socket.off('disconnect', onStoreChange)
    }
}

const getConnectionSnapshot = () => socket.connected

const getMessageId = (id) => (typeof id === 'string' ? id : id?._id?.toString())

const Chat = () => {
    const [message, setMessage] = useState('')
    const [recipientId, setRecipientId] = useState('')
    const [currentUserId, setCurrentUserId] = useState('')
    const [messages, setMessages] = useState([])
    const [error, setError] = useState('')
    const recipientIdRef = useRef('')
    const isConnected = useSyncExternalStore(
        subscribeToConnection,
        getConnectionSnapshot,
        () => false,
    )
    const messagesEndRef = useRef(null)
    const hasToken = Boolean(localStorage.getItem('token'))

    useEffect(() => {
        if (!localStorage.getItem('token')) return undefined

        const handleReady = ({ userId }) => setCurrentUserId(userId)
        const handleConnectError = (connectionError) => setError(connectionError.message)
        const handleMessage = (chatMessage) => {
            if (getMessageId(chatMessage.sender) !== recipientIdRef.current) return
            setMessages((currentMessages) => [...currentMessages, chatMessage])
        }

        socket.on('chat_ready', handleReady)
        socket.on('connect_error', handleConnectError)
        socket.on('receive_msg', handleMessage)
        socket.connect()

        return () => {
            socket.off('chat_ready', handleReady)
            socket.off('connect_error', handleConnectError)
            socket.off('receive_msg', handleMessage)
            socket.disconnect()
        }
    }, [])

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messages])

    const sendMessage = (event) => {
        event.preventDefault()
        const content = message.trim()
        const targetId = recipientId.trim()

        if (!targetId) {
            setError('Enter the recipient user ID to start a chat.')
            return
        }
        if (!content) return
        if (!socket.connected) {
            setError('Connect to the chat before sending a message.')
            return
        }

        setError('')
        socket.timeout(5000).emit(
            'chat_message',
            { receiverId: targetId, content },
            (timeoutError, response) => {
                if (timeoutError) {
                    setError('The message could not be sent. Please try again.')
                    return
                }
                if (!response?.success) {
                    setError(response?.error || 'The message could not be sent.')
                    return
                }

                setMessages((currentMessages) => [...currentMessages, response.message])
                setMessage('')
            },
        )
    }

    if (!hasToken) {
        return (
            <main className="mx-auto my-10 w-[calc(100%-2rem)] max-w-xl rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                <h1 className="text-2xl font-semibold text-slate-900">Sign in to use Chat</h1>
                <p className="mt-2 text-slate-600">Log in first to send and receive private messages.</p>
                <Link
                    to="/login"
                    className="mt-5 inline-flex rounded-lg bg-blue-600 px-5 py-2 font-medium text-white hover:bg-blue-700"
                >
                    Log in
                </Link>
            </main>
        )
    }

    return (
        <main className="mx-auto my-6 flex h-[min(72vh,680px)] w-[calc(100%-2rem)] max-w-6xl overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-sm">
            <aside className="hidden w-72 shrink-0 border-r border-slate-200 bg-slate-50 sm:block">
                <div className="border-b border-slate-200 px-5 py-4">
                    <h1 className="text-lg font-semibold text-slate-900">Chats</h1>
                </div>
                <div className="m-3 rounded-lg bg-blue-50 px-4 py-3 ring-1 ring-blue-100">
                    <p className="font-medium text-slate-900">One-to-One Chat</p>
                    <p className="mt-1 text-sm text-slate-500">
                        {isConnected ? 'Connected' : 'Connecting...'}
                    </p>
                </div>
                <div className="px-4 pt-3">
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                        Your user ID
                    </p>
                    <p className="mt-1 break-all text-xs text-slate-700">
                        {currentUserId || 'Waiting for connection...'}
                    </p>
                    <p className="mt-2 text-xs text-slate-500">
                        Share this ID so another user can message you.
                    </p>
                </div>
            </aside>

            <section className="flex min-w-0 flex-1 flex-col">
                <header className="border-b border-slate-200 px-5 py-4">
                    <h2 className="text-lg font-semibold text-slate-900">One-to-One Chat</h2>
                    <p className="mt-1 text-sm text-slate-500">
                        {isConnected ? 'Connected securely' : 'Connecting to chat...'}
                    </p>
                </header>

                <div className="border-b border-slate-200 px-4 py-3">
                    <label htmlFor="chat-recipient" className="mb-1 block text-sm font-medium text-slate-700">
                        Recipient user ID
                    </label>
                    <input
                        id="chat-recipient"
                        type="text"
                        value={recipientId}
                        onChange={(event) => {
                            const nextRecipientId = event.target.value.trim()
                            recipientIdRef.current = nextRecipientId
                            setRecipientId(nextRecipientId)
                            setMessages([])
                            setError('')
                        }}
                        placeholder="Paste the other user's ID"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                </div>

                <div
                    className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-5"
                    aria-live="polite"
                >
                    {messages.length === 0 && (
                        <p className="pt-8 text-center text-sm text-slate-500">
                            No messages yet. Enter a recipient ID and say hello.
                        </p>
                    )}
                    {messages.map((chatMessage) => {
                        const isOwnMessage = getMessageId(chatMessage.sender) === currentUserId
                        return (
                            <div
                                key={chatMessage._id}
                                className={`flex ${isOwnMessage ? 'justify-end' : 'justify-start'}`}
                            >
                                <p
                                    className={`max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2 ${
                                        isOwnMessage
                                            ? 'bg-blue-600 text-white'
                                            : 'bg-white text-slate-800 shadow-sm ring-1 ring-slate-200'
                                    }`}
                                >
                                    {chatMessage.content}
                                </p>
                            </div>
                        )
                    })}
                    <div ref={messagesEndRef} />
                </div>

                {error && (
                    <p role="alert" className="border-t border-red-100 bg-red-50 px-4 py-2 text-sm text-red-700">
                        {error}
                    </p>
                )}

                <form onSubmit={sendMessage} className="flex gap-3 border-t border-slate-200 p-4">
                    <input
                        type="text"
                        value={message}
                        onChange={(event) => setMessage(event.target.value)}
                        placeholder="Type your message..."
                        aria-label="Type your message"
                        maxLength={2000}
                        className="min-w-0 flex-1 rounded-lg border border-slate-300 px-4 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                    <button
                        type="submit"
                        disabled={!isConnected || !message.trim()}
                        className="rounded-lg bg-blue-600 px-5 py-2 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Send
                    </button>
                </form>
            </section>
        </main>
    )
}

export default Chat
