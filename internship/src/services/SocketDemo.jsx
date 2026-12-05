import { useEffect } from "react"
import socket from "../socker"

const SocketDemo = () => {
    const sendMessage = () => {
        socket.emit("send_message", "Hello Server from client")
    }
    useEffect(()=>{
        socket.connect()
        socket.on("connect",()=>{
            console.log("connected to server")
            console.log("Socket id:", socket.id)
        })
        socket.on("disconnect",()=>{
            console.log("disconnected from server")
        })
        return () => {
            socket.off("connect")
            socket.off("disconnect")
            socket.disconnect()
        }
    },[])
  return (
    <div>
        <h1>Socket Demo</h1>
        <button onClick={sendMessage}>Send Message</button>
    </div>

  )
}

export default SocketDemo