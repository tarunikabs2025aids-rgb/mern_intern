import React from 'react'
import { Link } from 'react-router-dom'

const Navbar = () => {
  return (
    <nav>
        <div>
            <Link to="/">Home</Link>
            <Link to="/">About</Link>
            <Link to="/">Service</Link>
            <Link to="/task">Task</Link>
            <Link to="/ai-chat">AI Chat</Link>
            <Link to="/">Products</Link>
            <Link to="/">Product Details</Link>
            <Link to="/">Contact</Link>
        </div>
    </nav>
    
  )
}

export default Navbar