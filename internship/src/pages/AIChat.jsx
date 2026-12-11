import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import PdfChatbot from '@/components/PdfChatbot'
import { Button } from '@/components/ui/button'
import API from '@/services/api'

const AIChat = ({ initialMode = 'general' }) => {
    const [mode, setMode] = useState(initialMode)
    const [prompt, setPrompt] = useState('')
    const [answer, setAnswer] = useState('')

    const handleSubmit = async (event) => {
        event.preventDefault()
        if (!prompt.trim()) return

        try {
            setAnswer('')
            const response = await API.post('/ai/ask', { prompt })
            setAnswer(response.data.answer)
        } catch (requestError) {
            setAnswer(
                requestError.response?.data?.message ||
                requestError.response?.data?.error ||
                requestError.message ||
                'Something went wrong. Please try again.'
            )
        }
    }

    return (
        <main className={`mx-auto space-y-4 p-6 ${mode === 'pdf' ? 'max-w-4xl' : 'max-w-2xl'}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-2xl font-bold">
                    {mode === 'pdf' ? 'AI PDF Chatbot' : 'AI assistant'}
                </h1>
                <div className="flex gap-2" role="tablist" aria-label="AI assistant mode">
                    <Button
                        type="button"
                        variant={mode === 'general' ? 'default' : 'outline'}
                        onClick={() => setMode('general')}
                    >
                        General AI
                    </Button>
                    <Button
                        type="button"
                        variant={mode === 'pdf' ? 'default' : 'outline'}
                        onClick={() => setMode('pdf')}
                    >
                        PDF Chatbot
                    </Button>
                </div>
            </div>

            {mode === 'pdf' ? (
                <PdfChatbot />
            ) : (
                <>
                    <form onSubmit={handleSubmit} className="space-y-3">
                        <textarea
                            rows={4}
                            value={prompt}
                            onChange={(event) => setPrompt(event.target.value)}
                            className="w-full rounded-md border border-gray-300 p-3"
                            aria-label="Ask the AI assistant"
                        />
                        <Button type="submit">Ask AI</Button>
                    </form>
                    {answer && (
                        <section aria-live="polite">
                            <h2 className="mb-2 text-xl font-semibold">AI response</h2>
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>{answer}</ReactMarkdown>
                        </section>
                    )}
                </>
            )}
        </main>
    )
}

export default AIChat