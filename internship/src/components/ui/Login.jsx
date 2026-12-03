import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import API from '../../services/api'
import { Button } from './button'
import { Input } from './input'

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
            const token = response.data.jwtToken
            if (!token) {
                setError('Login succeeded, but the server did not return an authentication token.')
                return
            }

            localStorage.setItem('token', token)
            navigate('/task', { replace: true })
        } catch (requestError) {
            setError(getErrorMessage(requestError))
        } finally {
            setIsSubmitting(false)
        }
    }

    return (
        <main className="mx-auto w-full max-w-md p-6">
            <h1 className="mb-2 text-3xl font-bold">Log in</h1>
            <p className="mb-6 text-sm text-gray-600">Log in to manage your tasks.</p>

            {location.state?.message && (
                <p role="status" className="mb-4 text-sm text-green-700">{location.state.message}</p>
            )}
            {error && <p role="alert" className="mb-4 text-sm text-red-600">{error}</p>}

            <form onSubmit={handleSubmit} className="space-y-4 text-left">
                <div>
                    <label htmlFor="login-email" className="mb-1 block text-sm font-medium">Email</label>
                    <Input
                        id="login-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={formData.email}
                        onChange={handleChange}
                        required
                    />
                </div>

                <div>
                    <label htmlFor="login-password" className="mb-1 block text-sm font-medium">Password</label>
                    <Input
                        id="login-password"
                        name="password"
                        type="password"
                        autoComplete="current-password"
                        placeholder="Your password"
                        value={formData.password}
                        onChange={handleChange}
                        required
                    />
                </div>

                <Button type="submit" className="w-full" disabled={isSubmitting}>
                    {isSubmitting ? 'Logging in...' : 'Log in'}
                </Button>
            </form>

            <p className="mt-4 text-sm">
                Don&apos;t have an account? <Link to="/register" className="text-blue-600 underline">Register</Link>
            </p>
        </main>
    )
}

export default Login