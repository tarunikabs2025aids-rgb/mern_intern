import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import API from '../../services/api'
import { Button } from './button'

const getErrorMessage = (error) =>
    error.response?.data?.msg ||
    error.response?.data?.message ||
    error.message ||
    'Unable to create your account. Please try again.'

const Register = () => {
    const navigate = useNavigate()
    const [formData, setFormData] = useState({
        name: '',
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
            await API.post('/auth/register', formData)
            navigate('/login', {
                replace: true,
                state: { message: 'Account created. Please log in.' },
            })
        } catch (requestError) {
            setError(getErrorMessage(requestError))
        } finally {
            setIsSubmitting(false)
        }
    }

    return (
        <main className="mx-auto w-full max-w-md p-6 text-left">
            <h1 className="mb-2 text-center text-3xl font-bold">Create an account</h1>
            <p className="mb-6 text-center text-sm text-gray-600">Register to manage your tasks.</p>

            {error && <p role="alert" className="mb-4 text-sm text-red-600">{error}</p>}

            <form onSubmit={handleSubmit} className="space-y-4 text-left">
                <div>
                    <label htmlFor="register-name" className="mb-1 block text-sm font-medium">Name</label>
                    <input
                        id="register-name"
                        name="name"
                        type="text"
                        autoComplete="name"
                        placeholder="Your name"
                        value={formData.name}
                        onChange={handleChange}
                        minLength={3}
                        required
                        className="h-10 w-full rounded-md border border-gray-300 px-3"
                    />
                </div>

                <div>
                    <label htmlFor="register-email" className="mb-1 block text-sm font-medium">Email</label>
                    <input
                        id="register-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={formData.email}
                        onChange={handleChange}
                        required
                        className="h-10 w-full rounded-md border border-gray-300 px-3"
                    />
                </div>

                <div>
                    <label htmlFor="register-password" className="mb-1 block text-sm font-medium">Password</label>
                    <input
                        id="register-password"
                        name="password"
                        type="password"
                        autoComplete="new-password"
                        placeholder="At least 8 characters"
                        value={formData.password}
                        onChange={handleChange}
                        minLength={8}
                        required
                        className="h-10 w-full rounded-md border border-gray-300 px-3"
                    />
                </div>

                <Button type="submit" className="w-full" disabled={isSubmitting}>
                    {isSubmitting ? 'Creating account...' : 'Register'}
                </Button>
            </form>

            <p className="mt-4 text-sm">
                Already have an account? <Link to="/login" className="text-blue-600 underline">Log in</Link>
            </p>
        </main>
    )
}

export default Register