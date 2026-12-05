
import { useEffect, useRef, useState } from 'react';
import socket from '../socker';

const getUserId = (id) => (typeof id === 'string' ? id : id?._id?.toString());

const SendMessage = () => {
    const [message, setMessage] = useState("");
    const [recipientId, setRecipientId] = useState("");
    const [messages, setMessages] = useState([]);
    const [error, setError] = useState("");
    const recipientIdRef = useRef("");

    useEffect(() => {
        const handleMessage = (data) => {
            if (getUserId(data.sender) === recipientIdRef.current) {
                setMessages((prev) => [...prev, data]);
            }
        };
        const token = localStorage.getItem('token');
        if (!token) return undefined;

        socket.on("receive_msg", handleMessage);
        socket.connect();

        return () => {
            socket.off("receive_msg", handleMessage);
            socket.disconnect();
        };
    }, []);

    const sendMessage = (event) => {
        event.preventDefault();

        const content = message.trim();
        const targetId = recipientId.trim();

        if (!content || !targetId) return;

        socket.emit("chat_message", { receiverId: targetId, content }, (response) => {
            if (!response?.success) {
                setError(response?.error || "Unable to send the message.");
                return;
            }

            setMessages((prev) => [...prev, response.message]);
            setError("");
            setMessage("");
        });
    };

    return (
        <div>
            <h2>Socket Message demo</h2>

            <form onSubmit={sendMessage}>
                <input
                    type="text"
                    value={recipientId}
                    onChange={(event) => {
                        const nextRecipientId = event.target.value.trim();
                        recipientIdRef.current = nextRecipientId;
                        setRecipientId(nextRecipientId);
                        setMessages([]);
                    }}
                    placeholder="Recipient user ID"
                    aria-label="Recipient user ID"
                />
                <input
                    type="text"
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    placeholder="Type your message..."
                />

                <button type="submit">
                    Send Message
                </button>
            </form>

            {error && <p role="alert">{error}</p>}

            <section>
                <h3>Received Messages:</h3>

                {messages.map((msg) => (
                    <div key={msg._id}>{msg.content}</div>
                ))}
            </section>
        </div>
    );
};

export default SendMessage;
