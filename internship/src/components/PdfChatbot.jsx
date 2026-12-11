import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { FileText, Loader2, Send, Trash2, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import pdfApi from '@/services/pdfApi'

const MAX_PDF_SIZE_BYTES = 10 * 1024 * 1024

const extractErrorMessage = (error, fallback) =>
    error?.response?.data?.message ||
    error?.response?.data?.msg ||
    error?.response?.data?.error ||
    error?.message ||
    fallback

const formatFileSize = (bytes) => {
    if (!bytes && bytes !== 0) return ''
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

const PdfChatbot = () => {
    const hasToken = Boolean(localStorage.getItem('token'))
    const fileInputRef = useRef(null)
    const messagesEndRef = useRef(null)

    const [selectedFile, setSelectedFile] = useState(null)
    const [documents, setDocuments] = useState([])
    const [selectedDocId, setSelectedDocId] = useState('')
    const [isLoadingDocs, setIsLoadingDocs] = useState(false)
    const [isUploading, setIsUploading] = useState(false)
    const [uploadStatus, setUploadStatus] = useState('')
    const [uploadError, setUploadError] = useState('')

    const [question, setQuestion] = useState('')
    const [messages, setMessages] = useState([])
    const [isAsking, setIsAsking] = useState(false)
    const [chatError, setChatError] = useState('')

    useEffect(() => {
        if (!hasToken) return undefined

        let cancelled = false
        const loadDocuments = async () => {
            setIsLoadingDocs(true)
            try {
                const response = await pdfApi.get('/api/pdf/documents')
                if (!cancelled) {
                    const docs = response.data?.documents || []
                    setDocuments(docs)
                    if (docs.length > 0) {
                        setSelectedDocId((prev) => prev || docs[0]._id)
                    }
                }
            } catch (error) {
                if (!cancelled) {
                    setUploadError(extractErrorMessage(error, 'Unable to load your uploaded PDFs.'))
                }
            } finally {
                if (!cancelled) {
                    setIsLoadingDocs(false)
                }
            }
        }

        loadDocuments()
        return () => {
            cancelled = true
        }
    }, [hasToken])

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messages, isAsking])

    const handleFileChange = (event) => {
        const file = event.target.files?.[0] || null
        setUploadError('')
        setUploadStatus('')

        if (!file) {
            setSelectedFile(null)
            return
        }

        const isPdfExtension = file.name.toLowerCase().endsWith('.pdf')
        const isPdfMime = !file.type || file.type === 'application/pdf' || file.type === 'application/x-pdf'

        if (!isPdfExtension || !isPdfMime) {
            setSelectedFile(null)
            setUploadError('Invalid file type. Please choose a valid PDF (.pdf) file.')
            if (fileInputRef.current) fileInputRef.current.value = ''
            return
        }

        if (file.size === 0) {
            setSelectedFile(null)
            setUploadError('The selected PDF file is empty.')
            if (fileInputRef.current) fileInputRef.current.value = ''
            return
        }

        if (file.size > MAX_PDF_SIZE_BYTES) {
            setSelectedFile(null)
            setUploadError('PDF file exceeds the 10 MB limit. Please select a smaller PDF.')
            if (fileInputRef.current) fileInputRef.current.value = ''
            return
        }

        setSelectedFile(file)
    }

    const handleUpload = async (event) => {
        event.preventDefault()
        if (!selectedFile) {
            setUploadError('Please select a PDF file to upload.')
            return
        }

        setUploadError('')
        setUploadStatus('')
        setIsUploading(true)

        try {
            const formData = new FormData()
            formData.append('pdf', selectedFile)

            const response = await pdfApi.post('/api/pdf/upload', formData)
            const uploadedDoc = response.data?.document

            if (uploadedDoc) {
                setDocuments((prev) => {
                    const withoutDup = prev.filter((doc) => doc._id !== uploadedDoc._id)
                    return [uploadedDoc, ...withoutDup]
                })
                setSelectedDocId(uploadedDoc._id)
            }

            setUploadStatus(
                response.data?.message || `Uploaded "${selectedFile.name}" successfully.`
            )
            setSelectedFile(null)
            if (fileInputRef.current) fileInputRef.current.value = ''
        } catch (error) {
            setUploadError(
                extractErrorMessage(error, 'Failed to upload and process the PDF file.')
            )
        } finally {
            setIsUploading(false)
        }
    }

    const handleDeleteDocument = async (docId, filename) => {
        setUploadError('')
        setUploadStatus('')
        try {
            await pdfApi.delete(`/api/pdf/documents/${docId}`)
            setDocuments((prev) => {
                const next = prev.filter((doc) => doc._id !== docId)
                if (selectedDocId === docId) {
                    setSelectedDocId(next[0]?._id || '')
                }
                return next
            })
            setUploadStatus(`Deleted "${filename}".`)
        } catch (error) {
            setUploadError(extractErrorMessage(error, 'Failed to delete the PDF document.'))
        }
    }

    const handleAsk = async (event) => {
        event.preventDefault()
        const trimmedQuestion = question.trim()
        if (!trimmedQuestion || isAsking) return

        if (documents.length === 0) {
            setChatError('Please upload a PDF document before asking questions.')
            return
        }

        setChatError('')
        const userEntry = {
            id: `u-${Date.now()}`,
            role: 'user',
            content: trimmedQuestion,
        }
        setMessages((prev) => [...prev, userEntry])
        setQuestion('')
        setIsAsking(true)

        try {
            const payload = {
                question: trimmedQuestion,
                ...(selectedDocId ? { documentId: selectedDocId } : {}),
            }
            const response = await pdfApi.post('/api/pdf/ask', payload)
            const assistantEntry = {
                id: `a-${Date.now()}`,
                role: 'assistant',
                content: response.data?.answer || 'No response received.',
                sources: response.data?.sources || [],
                notFound: Boolean(response.data?.notFound),
            }
            setMessages((prev) => [...prev, assistantEntry])
        } catch (error) {
            setChatError(
                extractErrorMessage(error, 'Unable to generate an answer from your PDF.')
            )
        } finally {
            setIsAsking(false)
        }
    }

    if (!hasToken) {
        return (
            <section className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                <h2 className="text-xl font-semibold text-slate-900">Sign in to use the PDF Chatbot</h2>
                <p className="mt-2 text-sm text-slate-600">
                    Log in first so your uploaded PDFs and questions stay private to your account.
                </p>
                <Link
                    to="/login"
                    className="mt-5 inline-flex rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                    Log in
                </Link>
            </section>
        )
    }

    const activeDoc = documents.find((doc) => doc._id === selectedDocId)

    return (
        <div className="space-y-5 text-left">
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h2 className="text-lg font-semibold text-slate-900">Upload PDF Document</h2>
                        <p className="text-sm text-slate-500">
                            Upload a text-based PDF (max 10 MB) to extract, chunk, and index it for Q&amp;A.
                        </p>
                    </div>
                </div>

                <form onSubmit={handleUpload} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-700 hover:border-blue-500">
                        <Upload className="size-4 shrink-0 text-slate-500" />
                        <span className="truncate">
                            {selectedFile
                                ? `${selectedFile.name} (${formatFileSize(selectedFile.size)})`
                                : 'Choose a PDF file (.pdf)'}
                        </span>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept=".pdf,application/pdf"
                            onChange={handleFileChange}
                            className="sr-only"
                            aria-label="Choose a PDF file"
                        />
                    </label>
                    <Button type="submit" disabled={!selectedFile || isUploading}>
                        {isUploading ? (
                            <>
                                <Loader2 className="size-4 animate-spin" />
                                Processing PDF...
                            </>
                        ) : (
                            'Upload & Index PDF'
                        )}
                    </Button>
                </form>

                {uploadStatus && (
                    <p role="status" className="mt-3 rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
                        {uploadStatus}
                    </p>
                )}
                {uploadError && (
                    <p role="alert" className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
                        {uploadError}
                    </p>
                )}

                <div className="mt-5 border-t border-slate-200 pt-4">
                    <div className="mb-2 flex items-center justify-between">
                        <h3 className="text-sm font-medium text-slate-700">
                            Your Indexed PDFs ({documents.length})
                        </h3>
                        {documents.length > 1 && (
                            <button
                                type="button"
                                onClick={() => setSelectedDocId('')}
                                className={`text-xs font-medium underline ${
                                    selectedDocId === '' ? 'text-blue-600' : 'text-slate-500'
                                }`}
                            >
                                Search across all PDFs
                            </button>
                        )}
                    </div>

                    {isLoadingDocs ? (
                        <p className="flex items-center gap-2 text-sm text-slate-500">
                            <Loader2 className="size-4 animate-spin" />
                            Loading your PDFs...
                        </p>
                    ) : documents.length === 0 ? (
                        <p className="text-sm text-slate-500">
                            No PDFs uploaded yet. Upload a PDF above to start asking questions.
                        </p>
                    ) : (
                        <ul className="grid gap-2 sm:grid-cols-2">
                            {documents.map((doc) => {
                                const isSelected = selectedDocId === doc._id
                                return (
                                    <li
                                        key={doc._id}
                                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm ${
                                            isSelected
                                                ? 'border-blue-500 bg-blue-50/70'
                                                : 'border-slate-200 bg-white'
                                        }`}
                                    >
                                        <button
                                            type="button"
                                            onClick={() => setSelectedDocId(doc._id)}
                                            className="flex min-w-0 flex-1 items-center gap-2 text-left"
                                        >
                                            <FileText className="size-4 shrink-0 text-blue-600" />
                                            <div className="min-w-0">
                                                <p className="truncate font-medium text-slate-900">
                                                    {doc.filename}
                                                </p>
                                                <p className="text-xs text-slate-500">
                                                    {doc.pageCount} page(s) · {doc.chunkCount} chunk(s)
                                                </p>
                                            </div>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDeleteDocument(doc._id, doc.filename)}
                                            aria-label={`Delete ${doc.filename}`}
                                            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                        >
                                            <Trash2 className="size-4" />
                                        </button>
                                    </li>
                                )
                            })}
                        </ul>
                    )}
                </div>
            </section>

            <section className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <header className="border-b border-slate-200 px-5 py-3">
                    <h2 className="text-base font-semibold text-slate-900">Ask Questions About Your PDF</h2>
                    <p className="text-xs text-slate-500">
                        {activeDoc
                            ? `Active document: ${activeDoc.filename}`
                            : documents.length > 0
                                ? 'Searching across all your uploaded PDFs'
                                : 'Upload a PDF to enable document Q&A'}
                    </p>
                </header>

                <div
                    className="max-h-[420px] min-h-[240px] space-y-4 overflow-y-auto bg-slate-50 p-4"
                    aria-live="polite"
                >
                    {messages.length === 0 && (
                        <p className="pt-10 text-center text-sm text-slate-500">
                            Ask a question about your uploaded PDF and get an answer with page citations.
                        </p>
                    )}

                    {messages.map((msg) => (
                        <div
                            key={msg.id}
                            className={`flex flex-col ${
                                msg.role === 'user' ? 'items-end' : 'items-start'
                            }`}
                        >
                            <div
                                className={`max-w-[90%] rounded-2xl px-4 py-2.5 text-sm sm:max-w-[82%] ${
                                    msg.role === 'user'
                                        ? 'bg-blue-600 text-white'
                                        : 'border border-slate-200 bg-white text-slate-800 shadow-sm'
                                }`}
                            >
                                {msg.role === 'user' ? (
                                    <p className="whitespace-pre-wrap">{msg.content}</p>
                                ) : (
                                    <div className="prose prose-sm max-w-none">
                                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                            {msg.content}
                                        </ReactMarkdown>
                                    </div>
                                )}
                            </div>

                            {msg.role === 'assistant' && msg.sources?.length > 0 && (
                                <div className="mt-2 w-full max-w-[90%] space-y-2 sm:max-w-[82%]">
                                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                        Sources ({msg.sources.length})
                                    </p>
                                    <div className="space-y-2">
                                        {msg.sources.map((src, idx) => (
                                            <div
                                                key={`${msg.id}-src-${idx}`}
                                                className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700"
                                            >
                                                <div className="mb-1 flex flex-wrap items-center justify-between gap-2 font-medium text-slate-900">
                                                    <span className="truncate">{src.filename}</span>
                                                    <span className="rounded bg-blue-50 px-2 py-0.5 text-blue-700">
                                                        Page {src.pageNumber} · Chunk {src.chunkIndex + 1}
                                                    </span>
                                                </div>
                                                <p className="text-slate-600">&ldquo;{src.excerpt}&rdquo;</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}

                    {isAsking && (
                        <div className="flex items-center gap-2 text-sm text-slate-500">
                            <Loader2 className="size-4 animate-spin" />
                            Searching relevant PDF sections and generating answer...
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>

                {chatError && (
                    <p role="alert" className="border-t border-red-100 bg-red-50 px-4 py-2 text-sm text-red-700">
                        {chatError}
                    </p>
                )}

                <form onSubmit={handleAsk} className="flex gap-2 border-t border-slate-200 p-4">
                    <input
                        type="text"
                        value={question}
                        onChange={(event) => setQuestion(event.target.value)}
                        placeholder="Ask a question about your uploaded PDF..."
                        aria-label="Ask a question about your uploaded PDF"
                        maxLength={2000}
                        disabled={isAsking}
                        className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                    <Button type="submit" disabled={isAsking || !question.trim()}>
                        <Send className="size-4" />
                        Send
                    </Button>
                </form>
            </section>
        </div>
    )
}

export default PdfChatbot
