import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import API from '@/services/api'

const getErrorMessage = (error) =>
    error.response?.data?.msg ||
    error.response?.data?.message ||
    error.message ||
    'Unable to log in. Please try again.'

const Login = () => {
    const navigate = useNavigate()
    const location = useLocation()
    const [formData, setFormData] = useState({
        email: '',
        password: '',
    })
    const [error, setError] = useState('')
    const [isSubmitting, setIsSubmitting] = useState(false)

    const handleChange = (event) => {
        const { name, value } = event.target
        setFormData((currentData) => ({
            ...currentData,
            [name]: value,
        }))
    }

    const handleSubmit = async (event) => {
        event.preventDefault()
        setError('')
        setIsSubmitting(true)

        try {
            const response = await API.post('/auth/login', formData)
            localStorage.setItem('token', response.data.jwtToken)
            localStorage.setItem('user', JSON.stringify(response.data.user))
            navigate('/task')
        } catch (requestError) {
            setError(getErrorMessage(requestError))
        } finally {
            setIsSubmitting(false)
        }
    }

    return (
        <main className="mx-auto w-full max-w-md p-6 text-left">
            <h1 className="mb-2 text-center text-3xl font-bold">Log in</h1>
            <p className="mb-6 text-center text-sm text-gray-600">
                Log in to manage your tasks.
            </p>

            {location.state?.message && (
                <p role="status" className="mb-4 text-sm text-green-700">
                    {location.state.message}
                </p>
            )}
            {error && <p role="alert" className="mb-4 text-sm text-red-600">{error}</p>}

            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label htmlFor="login-email" className="mb-1 block text-sm font-medium">Email</label>
                    <input
                        id="login-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="magi@gmail.com"
                        value={formData.email}
                        onChange={handleChange}
                        required
                        className="h-10 w-full rounded-md border border-gray-300 px-3"
                    />
                </div>

                <div>
                    <label htmlFor="login-password" className="mb-1 block text-sm font-medium">Password</label>
                    <input
                        id="login-password"
                        name="password"
                        type="password"
                        autoComplete="current-password"
                        placeholder="********"
                        value={formData.password}
                        onChange={handleChange}
                        required
                        className="h-10 w-full rounded-md border border-gray-300 px-3"
                    />
                </div>

                <button
                    type="submit"
                    disabled={isSubmitting}
                    className="h-10 w-full rounded-md bg-black text-sm font-semibold text-white disabled:opacity-60"
                >
                    {isSubmitting ? 'Logging in...' : 'Log in'}
                </button>
            </form>

            <p className="mt-4 text-center text-sm">
                Don&apos;t have an account? <Link to="/register" className="text-blue-600 underline">Register</Link>
            </p>
        </main>
    )
}

export default Login
