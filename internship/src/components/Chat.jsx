import { useEffect, useState } from "react";
import socket from "../socket";

function Chat() {

  const [receiverId, setReceiverId] = useState("");

  const [content, setContent] = useState("");

  const [messages, setMessages] = useState([]);

  const [connected, setConnected] = useState(false);


  // Connect socket and listen for messages
  useEffect(() => {

    socket.connect();

    const handleConnect = () => {
      console.log("Socket connected");
      setConnected(true);
    };

    const handleDisconnect = () => {
      console.log("Socket disconnected");
      setConnected(false);
    };

    const handleReceiveMessage = (message) => {

      setMessages((prev) => [...prev, message]);

    };

    socket.on("connect", handleConnect);

    socket.on("disconnect", handleDisconnect);

    socket.on("receive_message", handleReceiveMessage);

    return () => {

      socket.off("connect", handleConnect);

      socket.off("disconnect", handleDisconnect);

      socket.off("receive_message", handleReceiveMessage);

      socket.disconnect();

    };

  }, []);


  // Send message
  const sendMessage = () => {

    if (!receiverId.trim() || !content.trim()) {
      return;
    }

    socket.emit(

      "send_message",

      {
        receiverId,
        content
      },

      (response) => {

        if (response.success) {

          // Add sent message to sender's screen
          setMessages((prev) => [
            ...prev,
            response.message
          ]);

          setContent("");

        } else {

          alert(response.message);

        }

      }

    );

  };


  return (

    <div className="max-w-xl mx-auto p-6">

      <h1 className="text-2xl font-bold mb-4">
        One-to-One Chat
      </h1>

      <p className="mb-4">
        Status: {connected ? "Connected" : "Disconnected"}
      </p>

      <input
        type="text"
        placeholder="Enter receiver user ID"
        value={receiverId}
        onChange={(e) => setReceiverId(e.target.value)}
        className="border p-2 w-full mb-4 rounded"
      />

      <div className="border rounded-lg p-4 h-80 overflow-y-auto mb-4">

        {messages.map((message) => (

          <div
            key={message._id}
            className="bg-gray-100 p-3 rounded mb-2"
          >

            <p>{message.content}</p>

          </div>

        ))}

      </div>

      <div className="flex gap-2">

        <input
          type="text"
          placeholder="Type your message..."
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="border p-2 flex-1 rounded"
        />

        <button
          onClick={sendMessage}
          disabled={!connected}
          className="bg-blue-600 text-white px-5 rounded"
        >
          Send
        </button>

      </div>

    </div>

  );

}

export default Chat;