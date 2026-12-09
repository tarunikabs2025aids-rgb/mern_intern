import axios from "axios"

const api = axios.create({
  baseURL: "https://mern-intern-2-snxu.onrender.com",
})
export default api;