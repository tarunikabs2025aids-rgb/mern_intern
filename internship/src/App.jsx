import { Link, Route, Routes } from 'react-router-dom'
import Home from './pages/Home'
import About from './pages/About'
import Service from './pages/Service'
import Contact from './pages/Contact'
import Products from './pages/Products'
import ProductDetails from './pages/ProductDetails'
import Task from './pages/Task'
import Login from './pages/Login'
import AIChat from './pages/AIChat'
import Chat from './pages/Chat'

import Register from './components/ui/Register'
const App = () => {

    return (
        <>
            <nav className="mx-2 flex items-center justify-around rounded-2xl bg-blue-600 py-4 text-lg">
                <Link className="flex-1 text-center text-white hover:text-blue-100" to="/">Home</Link>
                <Link className="flex-1 text-center text-white hover:text-blue-100" to="/about">About</Link>
                <Link className="flex-1 text-center text-white hover:text-blue-100" to="/service">Service</Link>
                <Link className="flex-1 text-center text-white hover:text-blue-100" to="/task">Task</Link>
                <Link className="flex-1 text-center text-white hover:text-blue-100" to="/contact">Contact</Link>
                <Link className="flex-1 text-center text-white hover:text-blue-100" to="/products">Products</Link>
                <Link className="flex-1 text-center text-white hover:text-blue-100" to="/ai-chat">AI-Chat</Link>
                <Link className="flex-1 text-center text-white hover:text-blue-100" to="/chat">Chat</Link>
                <Link className="flex-1 text-center text-white hover:text-blue-100" to="/login">Log in</Link>
                <Link className="flex-1 text-center text-white hover:text-blue-100" to="/register">Register</Link>
            </nav>
            <Routes>
               <Route path="/" element={<Home />} />
               <Route path="/about" element={<About />} />
               <Route path="/service" element={<Service />} />
               <Route path="/task" element={<Task/>}/>
               <Route path="/contact" element={<Contact />} />
               <Route path="/products" element={<Products />} />
               <Route path="/chat" element={<Chat />} />
               <Route path="/productDetails/:id" element={<ProductDetails />} />
               <Route path="/productDetails" element={<div />} />
               <Route path="/login" element={<Login />} />
               <Route path="/ai-chat" element={<AIChat />} />
               <Route path="/pdf-chat" element={<AIChat initialMode="pdf" />} />
               <Route path="/register" element={<Register />} />
            </Routes>
        </>
    )
}

export default App