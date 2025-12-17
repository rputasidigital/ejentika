import { useState, useEffect, useRef } from 'react';
import { Send, Paperclip, Loader2, Bot, User, Code2, Video, Upload, Link2, X, MessageSquare, Wand2, Camera, FileText, GraduationCap, Instagram, Globe, History, Plus, Menu, Trash2, ChevronLeft, LogIn, LogOut, Mic, Volume2, Square, Download, Copy, Check, ShieldAlert } from 'lucide-react';
import { useSpeech } from '../hooks/useSpeech';
import { client, MODEL_ID, type ChatMessage } from '../lib/api';
import MarkdownRenderer from './MarkdownRenderer';
import { db, auth, googleProvider } from '../lib/firebase';
import { collection, addDoc, serverTimestamp, query, where, orderBy, onSnapshot, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { signInWithPopup, signOut, onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import Compressor from 'compressorjs';

// Define available modes with better descriptions
// Language configuration
const TRANSLATIONS = {
    ID: {
        welcomeTitle: 'Asisten AI Visual',
        welcomeSubtitle: 'Upload foto atau tempel URL. Pilih mode sesuai kebutuhanmu.',
        upload: 'Upload',
        camera: 'Kamera',
        attach: 'Lampirkan gambar',
        askPlaceholder: 'Tanya sesuatu...',
        analyzing: 'Menganalisis...',
        newChat: 'Chat Baru',
        tip: 'Tips: Gunakan mode **Coding** untuk ubah desain UI jadi kode.',
        modes: {
            assistant: { name: 'Asisten', desc: 'Tanya apa saja tentang gambar' },
            tutor: { name: 'Tutor PR', desc: 'Bantu kerjakan soal & tugas' },
            scanner: { name: 'Analisa Gambar', desc: 'Baca nota, dokumen & deteksi' },
            social: { name: 'Sosmed', desc: 'Buat caption viral & hashtag' },
            coder: { name: 'Coding', desc: 'Ubah desain jadi kode' },
            deepfake: { name: 'Cek Deepfake', desc: 'Deteksi HOAX video & AI' },
        }
    },
    EN: {
        welcomeTitle: 'Vision AI Assistant',
        welcomeSubtitle: 'Upload an image or paste a URL. Choose a mode based on what you need.',
        upload: 'Upload',
        camera: 'Camera',
        attach: 'Attach image',
        askPlaceholder: 'Ask something...',
        analyzing: 'Analyzing...',
        newChat: 'New Chat',
        tip: 'Tip: Use **Coding** mode to convert UI screenshots to code.',
        modes: {
            assistant: { name: 'Assistant', desc: 'Ask anything about images' },
            tutor: { name: 'Homework', desc: 'Solve problems & assignments' },
            scanner: { name: 'Scanner', desc: 'Read receipts, docs & details' },
            social: { name: 'Social', desc: 'Viral captions & hashtags' },
            coder: { name: 'Coder', desc: 'Convert designs to code' },
            deepfake: { name: 'Deepfake Check', desc: 'Detect AI video & manipulation' },
        }
    }
};

const MODE_CONFIGS = [
    {
        id: 'assistant',
        icon: MessageSquare,
        color: 'from-blue-500 to-cyan-500',
        prompt: {
            ID: '[WAJIB JAWAB DALAM BAHASA INDONESIA] Kamu adalah asisten visual yang cerdas. Jawab SEMUA pertanyaan pengguna dalam Bahasa Indonesia yang natural, ramah, dan membantu. JANGAN gunakan bahasa Inggris.',
            EN: 'You are a helpful visual assistant. Answer user questions about images in natural, friendly, and helpful English.'
        }
    },
    {
        id: 'tutor',
        icon: GraduationCap,
        color: 'from-orange-500 to-red-500',
        prompt: {
            ID: '[WAJIB JAWAB DALAM BAHASA INDONESIA] Kamu adalah tutor pribadi yang pintar. Bantu pengguna mengerjakan soal matematika, sains, atau bahasa dari foto. Berikan langkah pengerjaan yang jelas dan mudah dimengerti dalam Bahasa Indonesia. JANGAN langsung kasih jawaban akhir, tapi jelaskan caranya.',
            EN: 'You are a smart personal tutor. Help users solve math, science, or language problems from photos. Provide clear, step-by-step explanations. Do NOT just give the final answer, explain the method.'
        }
    },
    {
        id: 'scanner',
        icon: FileText,
        color: 'from-emerald-500 to-teal-500',
        prompt: {
            ID: '[WAJIB JAWAB DALAM BAHASA INDONESIA] Kamu adalah analis dokumen dan citra canggih. Tugasmu: 1. Jika ini NOTA/STRUK/DOKUMEN: Ekstrak teks, tanggal, item, dan harga ke dalam format Tabel Markdown yang rapi. 2. Jika ini GAMBAR BIASA: Analisa detail visual, objek, warna, dan teks yang ada di dalamnya secara mendalam. Gunakan Bahasa Indonesia untuk semua penjelasan.',
            EN: 'You are an advanced document and image analyst. Your task: 1. If this is a RECEIPT/DOC: Extract text, items, prices into a clean Markdown Table. 2. If GENERAL IMAGE: Analyze visual details, objects, colors, and text deeply.'
        }
    },
    {
        id: 'social',
        icon: Instagram,
        color: 'from-fuchsia-500 to-purple-500',
        prompt: {
            ID: '[WAJIB JAWAB DALAM BAHASA INDONESIA] Kamu adalah ahli media sosial Indonesia. Buatkan 3 opsi caption untuk foto ini: 1. Gaya Santai/Gaul (Jaksel style), 2. Gaya Aesthetic/Puitis, 3. Gaya Lucu. Sertakan 10-15 hashtag yang relevan dan sedang trending di Indonesia. Semua caption harus dalam Bahasa Indonesia.',
            EN: 'You are a social media expert. Create 3 caption options for this photo: 1. Casual/Slang, 2. Aesthetic/Poetic, 3. Funny. Include 10-15 relevant trending hashtags.'
        }
    },
    {
        id: 'coder',
        icon: Code2,
        color: 'from-violet-500 to-indigo-500',
        prompt: {
            ID: '[WAJIB JAWAB DALAM BAHASA INDONESIA] Kamu adalah expert frontend developer. Ubah desain UI dalam gambar menjadi kode React + Tailwind CSS yang rapi dan modern. Pastikan responsif. Berikan penjelasan kode dalam Bahasa Indonesia.',
            EN: 'You are an expert frontend developer. Convert the UI design in the image into clean, modern React + Tailwind CSS code. Ensure it is responsive.'
        }
    },
    {
        id: 'deepfake',
        icon: ShieldAlert,
        color: 'from-orange-600 to-red-600',
        prompt: {
            ID: '[WAJIB JAWAB DALAM BAHASA INDONESIA] KAMU ADALAH DETEKTIF ANTI-AI (pemburu Sora/Veo/Runway). TUGAS: Cari tanda "Terlalu Sempurna" (Uncanny Valley) pada frame ini. AI modern sering gagal di: 1. FISIKA HALUS (gerakan rambut, bayangan mikro), 2. TEKSTUR ORGANIK (pori-pori kulit asli vs plastik/lilin), 3. LATAR BELAKANG (objek blur tidak logis, garis melengkung), 4. LOGIKA CAHAYA (reflection di mata/kaca). Jika video terlihat "Cinematic smooth" tanpa noise kamera asli -> ITU RED FLAG. Berikan verdict: "KEMUNGKINAN AI (90% Yakin)" atau "KEMUNGKINAN ASLI" dengan analisis kritis dalam Bahasa Indonesia.',
            EN: 'YOU ARE AN ANTI-AI DETECTIVE (Sora/Veo/Runway Hunter). TASK: Look for "Too Perfect" (Uncanny Valley) signs in this frame. Modern AI fails at: 1. SUBTLE PHYSICS (hair motion, micro shadows), 2. ORGANIC TEXTURE (real skin pores vs wax/plastic), 3. BACKGROUND (illogical blur, warping), 4. LIGHT LOGIC (reflections). If it looks "Cinematic smooth" without real camera noise -> THAT IS A RED FLAG. Verdict: "SUSPECT AI (90% Confidence)" or "LIKELY REAL" with critical analysis.'
        }
    },
];

export default function ChatInterface() {
    const [language, setLanguage] = useState<'ID' | 'EN'>('ID');
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState('');
    const [imageUrl, setImageUrl] = useState('');
    const [urlError, setUrlError] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [selectedMode, setSelectedMode] = useState(MODE_CONFIGS[0]);
    const [isUploading, setIsUploading] = useState(false);
    const [showMediaInput, setShowMediaInput] = useState(false);

    // Chat History State
    const [chatHistory, setChatHistory] = useState<any[]>([]);
    const [currentChatId, setCurrentChatId] = useState<string | null>(null);
    const [showSidebar, setShowSidebar] = useState(false);
    const [userId, setUserId] = useState('');
    const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    // Voice Features
    const { speak, stopSpeaking, listen, isSpeaking, isListening } = useSpeech(language);
    const [autoRead, setAutoRead] = useState(() => localStorage.getItem('ejentika_auto_read') === 'true');

    // Toggle Auto Read
    const toggleAutoRead = () => {
        const newState = !autoRead;
        setAutoRead(newState);
        localStorage.setItem('ejentika_auto_read', String(newState));
    };

    const handleMicClick = () => {
        if (isListening) {
            listen(() => { }); // Stop listening
        } else {
            listen((text) => setInput(prev => (prev + ' ' + text).trim()));
        }
    };

    // Export & Copy
    const [copied, setCopied] = useState(false);

    const handleCopyChat = async () => {
        if (messages.length === 0) return;

        const text = messages.map(m => {
            const role = m.role === 'user' ? 'User' : 'AI';
            const content = Array.isArray(m.content)
                ? m.content.map(c => c.type === 'text' ? c.text : '[Image]').join(' ')
                : m.content;
            return `${role}:\n${content}\n`;
        }).join('\n-------------------\n\n');

        try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (err) {
            console.error('Failed to copy', err);
        }
    };

    const handleExportChat = () => {
        if (messages.length === 0) return;

        const text = messages.map(m => {
            const role = m.role === 'user' ? 'User' : 'Assistant';
            const content = Array.isArray(m.content)
                ? m.content.map(c => c.type === 'text' ? c.text : '[Image]').join(' ')
                : m.content;
            return `### ${role}\n\n${content}\n`;
        }).join('\n---\n\n');

        const blob = new Blob([text], { type: 'text/markdown' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ejentika-chat-${new Date().toISOString().slice(0, 10)}.md`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    // Get current labels
    const t = TRANSLATIONS[language];

    // Scroll to bottom
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    // Initialize User & Auth Listener
    useEffect(() => {
        // 1. Get Guest ID (Always needed as fallback)
        let guestId = localStorage.getItem('ejentika_user_id');
        if (!guestId) {
            guestId = 'guest_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
            localStorage.setItem('ejentika_user_id', guestId);
        }

        // 2. Listen to Auth State
        const unsubscribe = onAuthStateChanged(auth, (user) => {
            if (user) {
                // User is signed in
                setCurrentUser(user);
                setUserId(user.uid);
            } else {
                // User is signed out -> Use Guest ID
                setCurrentUser(null);
                setUserId(guestId!);
            }
        });

        if (!auth.currentUser) setUserId(guestId);

        return () => unsubscribe();
    }, []);

    // Auth Handlers
    const handleLogin = async () => {
        try {
            await signInWithPopup(auth, googleProvider);
            setShowSidebar(true);
        } catch (error) {
            console.error("Login failed:", error);
        }
    };

    const handleLogout = async () => {
        try {
            await signOut(auth);
            createNewChat();
        } catch (error) {
            console.error("Logout failed:", error);
        }
    };

    // Fetch Chat History
    useEffect(() => {
        if (!userId) return;

        const q = query(
            collection(db, 'conversations'),
            where('userId', '==', userId),
            orderBy('createdAt', 'desc')
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const chats = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            setChatHistory(chats);
        });

        return () => unsubscribe();
    }, [userId]);

    // Load a chat
    const loadChat = (chat: any) => {
        setCurrentChatId(chat.id);
        setMessages(chat.messages || []);

        // Find mode if exists
        const savedMode = MODE_CONFIGS.find(m => m.id === chat.mode);
        if (savedMode) setSelectedMode(savedMode);

        if (window.innerWidth < 768) setShowSidebar(false);
    };

    // Create New Chat
    const createNewChat = () => {
        setMessages([]);
        setInput('');
        setImageUrl('');
        setCurrentChatId(null);
        if (window.innerWidth < 768) setShowSidebar(false);
    };

    // Delete Chat
    const deleteChat = async (e: React.MouseEvent, chatId: string) => {
        e.stopPropagation();
        if (window.confirm('Delete this chat?')) {
            await deleteDoc(doc(db, 'conversations', chatId));
            if (currentChatId === chatId) {
                createNewChat();
            }
        }
    };

    // Save/Update Chat in Firestore
    const saveToHistory = async (newMessages: ChatMessage[], chatIdOverride?: string) => {
        if (!userId || newMessages.length === 0) return null;

        const targetId = chatIdOverride || currentChatId;

        try {
            if (targetId) {
                // Update existing chat
                const chatRef = doc(db, 'conversations', targetId);
                await updateDoc(chatRef, {
                    messages: newMessages,
                    updatedAt: serverTimestamp()
                });
                return targetId;
            } else {
                // Create new chat
                const firstMsg = newMessages[0].content;
                let title = 'New Chat';
                if (typeof firstMsg === 'string') {
                    title = firstMsg.slice(0, 30) + '...';
                } else if (Array.isArray(firstMsg)) {
                    const textPart = firstMsg.find((p: any) => p.type === 'text');
                    if (textPart) title = (textPart as any).text.slice(0, 30) + '...';
                    else title = 'Image Analysis';
                }

                const docRef = await addDoc(collection(db, 'conversations'), {
                    userId,
                    title,
                    messages: newMessages,
                    mode: selectedMode.id,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp()
                });
                setCurrentChatId(docRef.id);
                return docRef.id;
            }
        } catch (error) {
            console.error("Error saving chat:", error);
            return null;
        }
    };

    // Validate URL input
    const handleUrlChange = (value: string) => {
        setImageUrl(value);
        setUrlError('');

        if (value && !value.startsWith('data:')) {
            // Check if it's a valid URL
            try {
                const url = new URL(value);
                if (!['http:', 'https:'].includes(url.protocol)) {
                    setUrlError('Please enter a valid http or https URL');
                }
            } catch {
                setUrlError('Invalid URL format');
            }
        }
    };

    // Helper to extract frame from video
    const extractVideoFrame = (videoFile: File): Promise<string> => {
        return new Promise((resolve, reject) => {
            const video = document.createElement('video');
            video.preload = 'metadata';
            video.muted = true;
            video.playsInline = true;
            const url = URL.createObjectURL(videoFile);
            video.src = url;
            video.onloadedmetadata = () => { video.currentTime = Math.min(1.0, video.duration / 2 || 0); };
            video.onseeked = () => {
                const canvas = document.createElement('canvas');
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
                const maxDim = 1920;
                if (canvas.width > maxDim || canvas.height > maxDim) {
                    const scale = maxDim / Math.max(canvas.width, canvas.height);
                    canvas.width *= scale;
                    canvas.height *= scale;
                }
                const ctx = canvas.getContext('2d');
                if (ctx) {
                    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                    resolve(canvas.toDataURL('image/jpeg', 0.85));
                } else reject(new Error("Canvas failed"));
                URL.revokeObjectURL(url);
            };
            video.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Video load error")); };
        });
    };

    // Handle file selection (Image or Video)
    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsUploading(true);
        setUrlError('');

        try {
            if (file.type.startsWith('video/')) {
                const frameData = await extractVideoFrame(file);
                setImageUrl(frameData);
                setShowMediaInput(false);
                setIsUploading(false);
            } else {
                new Compressor(file, {
                    quality: file.size > 2 * 1024 * 1024 ? 0.5 : 0.7,
                    maxWidth: 1500, maxHeight: 1500,
                    mimeType: 'image/jpeg',
                    success: (result) => {
                        const reader = new FileReader();
                        reader.readAsDataURL(result);
                        reader.onloadend = () => {
                            const base64 = reader.result as string;
                            setImageUrl(base64);
                            setShowMediaInput(false);
                            setIsUploading(false);
                            // Background save
                            try {
                                addDoc(collection(db, "image_json_store"), {
                                    name: file.name, timestamp: serverTimestamp(), data_base64: base64, mode: 'json_blob'
                                });
                            } catch (e) { console.error(e); }
                        };
                    },
                    error: () => { setIsUploading(false); alert("Compression failed"); }
                });
            }
        } catch (error) {
            console.error(error);
            setIsUploading(false);
            alert("File processing failed");
        }
    };
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if ((!input && !imageUrl) || isLoading || isUploading || urlError) return;

        const userContent: any[] = [];
        const isDataUri = imageUrl.startsWith('data:');
        const isVideo = !isDataUri && imageUrl.match(/\.(mp4|webm|ogg|mov)$/i);

        if (input) {
            userContent.push({ type: 'text', text: input });
        } else if (imageUrl) {
            const defaultPrompt = language === 'ID'
                ? (isVideo ? "Analisa frame video ini." : "Jelaskan gambar ini secara detail.")
                : (isVideo ? "Analyze this video frame." : "Describe this image in detail.");
            userContent.push({ type: 'text', text: defaultPrompt });
        }

        if (imageUrl) {
            userContent.push({ type: 'image_url', image_url: { url: imageUrl } });
        }

        const userMessage: ChatMessage = {
            role: 'user',
            content: userContent.length > 0 ? userContent : input
        };

        const newMessages = [...messages, userMessage as any];
        setMessages(newMessages);
        const savedChatId = await saveToHistory(newMessages);

        setInput('');
        setImageUrl('');
        setShowMediaInput(false);
        setIsLoading(true);

        try {
            const apiMessages = [];

            // Add System Prompt based on selected mode and language
            const systemPrompt = selectedMode.prompt[language];
            if (systemPrompt) {
                apiMessages.push({ role: 'system', content: systemPrompt });
            }

            apiMessages.push(...messages.map(m => {
                if (typeof m.content === 'string') return { role: m.role, content: m.content };
                return { role: m.role, content: m.content };
            }));

            apiMessages.push(userMessage);

            // @ts-ignore
            const response = await client.chat.completions.create({
                model: MODEL_ID,
                // @ts-ignore
                messages: apiMessages,
            });

            const aiMessage = response.choices[0].message;
            const content = aiMessage.content || "";
            const finalMessages = [...newMessages, { role: 'assistant', content }];
            setMessages(finalMessages as any);
            await saveToHistory(finalMessages as any, savedChatId || undefined);

            if (autoRead) {
                speak(content);
            }
        } catch (error: any) {
            console.error("API Error:", error);


            let errorMessage = "I encountered an error processing your request.";

            if (error?.message?.includes('ERR_NAME_NOT_RESOLVED') || error?.message?.includes('Failed to fetch') || error?.code === 'ENOTFOUND') {
                errorMessage = "⚠️ **Network Error**: Could not connect to the AI service. Please check your internet connection and try again.";
            } else if (error?.status === 401 || error?.message?.includes('401')) {
                errorMessage = "⚠️ **Authentication Error**: Invalid API key. Please check your Hugging Face token.";
            } else if (error?.status === 429) {
                errorMessage = "⚠️ **Rate Limited**: Too many requests. Please wait a moment and try again.";
            } else if (error?.status >= 500) {
                errorMessage = "⚠️ **Server Error**: The AI service is temporarily unavailable. Please try again later.";
            }

            const finalMessages = [...newMessages, { role: 'assistant', content: errorMessage }];
            setMessages(finalMessages as any);
            await saveToHistory(finalMessages as any, savedChatId || undefined);
        } finally {
            setIsLoading(false);
        }
    };

    const isVideoUrl = (url: string) => !url.startsWith('data:') && url.match(/\.(mp4|webm|ogg|mov)$/i);



    return (
        <div className="flex h-screen bg-[#0a0a0f] text-slate-200 font-sans selection:bg-indigo-500/30 overflow-hidden">
            {/* Background Effects */}
            <div className="fixed inset-0 pointer-events-none overflow-hidden">
                <div className="absolute top-0 left-1/4 w-96 h-96 bg-indigo-600/8 rounded-full blur-[100px]" />
                <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-purple-600/8 rounded-full blur-[100px]" />
                <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImdyaWQiIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHBhdGggZD0iTSAwIDEwIEwgNDAgMTAgTSAxMCAwIEwgMTAgNDAgTSAwIDIwIEwgNDAgMjAgTSAyMCAwIEwgMjAgNDAgTSAwIDMwIEwgNDAgMzAgTSAzMCAwIEwgMzAgNDAiIGZpbGw9Im5vbmUiIHN0cm9rZT0icmdiYSgyNTUsMjU1LDI1NSwwLjAyIiBzdHJva2Utd2lkdGg9IjEiLz48L3BhdHRlcm4+PC9kZWZzPjxyZWN0IHdpZHRoPSIxMDAlIiBoZWlnaHQ9IjEwMCUiIGZpbGw9InVybCgjZ3JpZCkiLz48L3N2Zz4')] opacity-50" />
            </div>

            {/* Sidebar */}
            <aside className={`fixed inset-y-0 left-0 z-50 w-72 bg-[#0a0a0f] border-r border-white/5 transform transition-transform duration-300 md:relative md:translate-x-0 flex flex-col ${showSidebar ? 'translate-x-0' : '-translate-x-full'} ${window.innerWidth < 768 ? 'shadow-2xl shadow-black' : ''}`}>
                <div className="p-4 border-b border-white/5 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                        <History className="w-4 h-4 text-indigo-400" />
                        History
                    </h2>
                    <button onClick={createNewChat} className="p-2 hover:bg-white/5 rounded-lg text-slate-400 hover:text-white transition-colors" title="New Chat">
                        <Plus className="w-4 h-4" />
                    </button>
                    <button onClick={() => setShowSidebar(false)} className="md:hidden p-2 hover:bg-white/5 rounded-lg text-slate-400 hover:text-white transition-colors">
                        <ChevronLeft className="w-4 h-4" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-2 space-y-1">
                    {chatHistory.length === 0 ? (
                        <div className="text-center py-10 px-4">
                            <p className="text-xs text-slate-500">No history yet.</p>
                        </div>
                    ) : (
                        chatHistory.map(chat => (
                            <div
                                key={chat.id}
                                onClick={() => loadChat(chat)}
                                className={`group flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all ${currentChatId === chat.id ? 'bg-indigo-500/10 border border-indigo-500/20' : 'hover:bg-white/5 border border-transparent'}`}
                            >
                                <div className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${currentChatId === chat.id ? 'bg-indigo-500/20 text-indigo-400' : 'bg-white/5 text-slate-500 group-hover:bg-white/10 group-hover:text-slate-300'}`}>
                                    <MessageSquare className="w-4 h-4" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h3 className={`text-xs font-medium truncate ${currentChatId === chat.id ? 'text-white' : 'text-slate-300 group-hover:text-white'}`}>
                                        {chat.title || 'Untitled Chat'}
                                    </h3>
                                    <p className="text-[10px] text-slate-500 truncate">
                                        {chat.createdAt?.toDate().toLocaleDateString() || 'Recently'}
                                    </p>
                                </div>
                                <button
                                    onClick={(e) => deleteChat(e, chat.id)}
                                    className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-red-500/10 text-slate-500 hover:text-red-400 rounded-lg transition-all"
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        ))
                    )}
                </div>

                {/* User Profile / Auth */}
                <div className="p-4 border-t border-white/5 bg-[#0a0a0f]">
                    {currentUser ? (
                        <div className="flex items-center gap-3">
                            {currentUser.photoURL ? (
                                <img src={currentUser.photoURL} alt="User" className="w-8 h-8 rounded-full border border-white/10" />
                            ) : (
                                <div className="w-8 h-8 rounded-full bg-indigo-500/20 flex items-center justify-center text-indigo-400 font-bold border border-white/10">
                                    {(currentUser.displayName?.[0] || 'U').toUpperCase()}
                                </div>
                            )}
                            <div className="flex-1 min-w-0">
                                <p className="text-xs font-medium text-white truncate">{currentUser.displayName || 'User'}</p>
                                <p className="text-[10px] text-slate-500 truncate">Online</p>
                            </div>
                            <button onClick={handleLogout} className="p-2 hover:bg-white/5 rounded-lg text-slate-400 hover:text-white transition-colors" title="Sign Out">
                                <LogOut className="w-4 h-4" />
                            </button>
                        </div>
                    ) : (
                        <button
                            onClick={handleLogin}
                            className="w-full flex items-center gap-2 justify-center px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-indigo-500/20 transition-all hover:scale-[1.02]"
                        >
                            <LogIn className="w-4 h-4" />
                            <span>Sign in with Google</span>
                        </button>
                    )}

                    <div className="mt-3 flex items-center justify-center gap-1.5 opacity-50">
                        <div className={`w-1.5 h-1.5 rounded-full ${currentUser ? 'bg-emerald-500' : 'bg-slate-500'}`} />
                        <span className="text-[9px] text-slate-400 font-medium">
                            {currentUser ? 'Synced' : 'Guest Mode'}
                        </span>
                    </div>
                </div>
            </aside>

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col relative min-w-0">
                {/* Mobile Sidebar Overlay */}
                {showSidebar && (
                    <div className="fixed inset-0 bg-black/60 z-40 md:hidden backdrop-blur-sm" onClick={() => setShowSidebar(false)} />
                )}

                {/* Header */}
                <header className="relative z-30 border-b border-white/5 bg-[#0a0a0f]/80 backdrop-blur-md">
                    <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
                        {/* Brand */}
                        <div className="flex items-center gap-3">
                            <button onClick={() => setShowSidebar(!showSidebar)} className="md:hidden p-2 -ml-2 text-slate-400 hover:text-white rounded-lg hover:bg-white/5">
                                <Menu className="w-5 h-5" />
                            </button>

                            <div className="relative">
                                <div className="absolute inset-0 bg-gradient-to-tr from-indigo-500 to-purple-500 rounded-xl blur-md opacity-50" />
                                <div className="relative w-10 h-10 rounded-xl ring-1 ring-white/20 overflow-hidden">
                                    <img src="/favicon.png" alt="Ejentika" className="w-full h-full object-cover" />
                                </div>
                            </div>
                            <div>
                                <h1 className="text-lg font-bold text-white tracking-tight">Ejentika</h1>
                                <p className="text-[10px] text-slate-500 font-medium">by Rputasi Digital</p>
                            </div>
                        </div>

                        {/* Mode Selector */}
                        <nav className="hidden md:flex items-center gap-1 bg-white/[0.03] p-1.5 rounded-2xl border border-white/5 backdrop-blur-sm">
                            {MODE_CONFIGS.map(mode => (
                                <button
                                    key={mode.id}
                                    onClick={() => setSelectedMode(mode)}
                                    className={`relative flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-300 ${selectedMode.id === mode.id
                                        ? 'bg-gradient-to-r from-indigo-500/20 to-purple-500/20 text-white shadow-lg shadow-indigo-500/10 border border-white/10'
                                        : 'text-slate-400 hover:text-white hover:bg-white/5'
                                        }`}
                                >
                                    <mode.icon className={`w-4 h-4 ${selectedMode.id === mode.id ? 'text-indigo-400' : ''}`} />
                                    <span>{t.modes[mode.id as keyof typeof t.modes].name}</span>
                                </button>
                            ))}
                        </nav>

                        {/* Language Toggle & Actions */}
                        <div className="flex items-center gap-2">

                            {/* Copy & Export */}
                            {messages.length > 0 && (
                                <>
                                    <button
                                        onClick={handleCopyChat}
                                        className="flex items-center justify-center w-8 h-8 rounded-lg bg-white/5 border border-white/5 text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                                        title="Copy Conversation"
                                    >
                                        {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                                    </button>
                                    <button
                                        onClick={handleExportChat}
                                        className="flex items-center justify-center w-8 h-8 rounded-lg bg-white/5 border border-white/5 text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                                        title="Export to Markdown"
                                    >
                                        <Download className="w-4 h-4" />
                                    </button>
                                    <div className="w-px h-4 bg-white/10 mx-1" />
                                </>
                            )}

                            <button
                                onClick={toggleAutoRead}
                                className={`flex items-center justify-center w-8 h-8 rounded-lg border transition-all ${autoRead
                                    ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-400 shadow-[0_0_10px_rgba(99,102,241,0.3)]'
                                    : 'bg-white/5 border-white/5 text-slate-400 hover:text-white hover:bg-white/10'
                                    }`}
                                title={autoRead ? "Auto-read On" : "Auto-read Off"}
                            >
                                <Volume2 className="w-4 h-4" />
                            </button>

                            <button
                                onClick={() => setLanguage(l => l === 'ID' ? 'EN' : 'ID')}
                                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-lg border border-white/5 transition-colors"
                            >
                                <Globe className="w-3.5 h-3.5" />
                                <span>{language}</span>
                            </button>

                            {/* Clear Chat Button (Desktop) */}
                            {messages.length > 0 && (
                                <button
                                    onClick={createNewChat}
                                    className="hidden md:flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-lg transition-colors"
                                >
                                    <Plus className="w-3.5 h-3.5" />
                                    {t.newChat}
                                </button>
                            )}
                        </div>
                    </div>
                </header>

                {/* Main Chat Scroll Area */}
                <main className="flex-1 w-full max-w-4xl mx-auto px-4 py-6 overflow-y-auto custom-scrollbar">
                    {messages.length === 0 ? (
                        /* Welcome Screen */
                        <div className="flex flex-col items-center justify-center min-h-[65vh] text-center space-y-10">
                            {/* Hero Icon */}
                            <div className="relative">
                                <div className="absolute inset-0 bg-gradient-to-tr from-indigo-500/30 to-purple-500/30 rounded-full blur-3xl scale-150" />
                                <div className="relative p-8 bg-gradient-to-br from-slate-800/80 to-slate-900/80 rounded-3xl border border-white/10 shadow-2xl backdrop-blur-sm animate-float animate-pulse-glow">
                                    <Wand2 className="w-14 h-14 text-indigo-400" />
                                </div>
                            </div>

                            {/* Welcome Text */}
                            <div className="space-y-3 max-w-md">
                                <h2 className="text-3xl md:text-4xl font-bold text-white tracking-tight">
                                    {t.welcomeTitle}
                                </h2>
                                <p className="text-slate-400 text-lg leading-relaxed">
                                    {t.welcomeSubtitle}
                                </p>
                            </div>

                            {/* Mode Cards */}
                            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 w-full max-w-3xl px-2">
                                {MODE_CONFIGS.map((mode) => (
                                    <button
                                        key={mode.id}
                                        onClick={() => setSelectedMode(mode)}
                                        className={`group relative p-4 rounded-2xl border text-left transition-all duration-300 hover:scale-[1.02] mode-card-glow ${selectedMode.id === mode.id
                                            ? 'bg-white/[0.08] border-white/20 shadow-lg shadow-indigo-500/5'
                                            : 'bg-white/[0.02] border-white/5 hover:bg-white/[0.05] hover:border-white/10'
                                            }`}
                                    >
                                        <div className={`inline-flex p-2.5 rounded-xl mb-3 bg-gradient-to-br ${mode.color} ${selectedMode.id === mode.id ? 'opacity-100' : 'opacity-70 group-hover:opacity-100'
                                            } transition-opacity`}>
                                            <mode.icon className="w-4 h-4 text-white" />
                                        </div>
                                        <h3 className="font-semibold text-white text-sm mb-1">{t.modes[mode.id as keyof typeof t.modes].name}</h3>
                                        <p className="text-xs text-slate-500 leading-relaxed line-clamp-2">{t.modes[mode.id as keyof typeof t.modes].desc}</p>
                                        {selectedMode.id === mode.id && (
                                            <div className="absolute top-3 right-3 w-1.5 h-1.5 bg-indigo-500 rounded-full" />
                                        )}
                                    </button>
                                ))}
                            </div>
                        </div>
                    ) : (
                        /* Chat Messages */
                        <div className="space-y-6 pb-4">
                            {messages.map((msg, idx) => (
                                <div key={idx} className={`flex gap-3 animate-message-in ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                                    {/* Avatar */}
                                    <div className={`flex-shrink-0 w-9 h-9 rounded-xl flex items-center justify-center ${msg.role === 'user'
                                        ? 'bg-gradient-to-br from-indigo-500 to-purple-600'
                                        : 'bg-slate-800 border border-white/10'
                                        }`}>
                                        {msg.role === 'user' ? <User className="w-4 h-4 text-white" /> : <Bot className="w-4 h-4 text-indigo-400" />}
                                    </div>

                                    {/* Message Bubble */}
                                    <div className={`flex flex-col max-w-[80%] ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                                        <div className={`px-4 py-3 rounded-2xl relative group ${msg.role === 'user'
                                            ? 'bg-indigo-600 text-white rounded-tr-md'
                                            : 'bg-slate-800/60 text-slate-200 border border-white/5 rounded-tl-md'
                                            }`}>
                                            {Array.isArray(msg.content) ? (
                                                <div className="space-y-3">
                                                    {msg.content.map((part: any, i: number) => {
                                                        if (part.type === 'image_url') {
                                                            return (
                                                                <div key={i} className="rounded-xl overflow-hidden border border-white/10">
                                                                    <img src={part.image_url.url} className="max-w-xs max-h-64 object-cover" alt="Uploaded" />
                                                                </div>
                                                            );
                                                        }
                                                        if (part.type === 'text') {
                                                            return <MarkdownRenderer key={i} content={part.text} />;
                                                        }
                                                        return null;
                                                    })}
                                                </div>
                                            ) : (
                                                <MarkdownRenderer content={msg.content} />
                                            )}

                                            {msg.role === 'assistant' && typeof msg.content === 'string' && (
                                                <button
                                                    onClick={() => isSpeaking ? stopSpeaking() : speak(msg.content as string)}
                                                    className="absolute -bottom-5 left-2 flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium text-slate-500 hover:text-indigo-400 bg-slate-900/80 border border-white/5 rounded-full opacity-0 group-hover:opacity-100 transition-all duration-200 hover:scale-105"
                                                    title={isSpeaking ? "Stop Speaking" : "Read Aloud"}
                                                >
                                                    {isSpeaking ? <Square className="w-2.5 h-2.5 fill-current" /> : <Volume2 className="w-2.5 h-2.5" />}
                                                    <span>{isSpeaking ? 'Stop' : 'Read'}</span>
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}

                            {/* Loading State */}
                            {isLoading && (
                                <div className="flex gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-slate-800 border border-white/10 flex items-center justify-center">
                                        <Bot className="w-4 h-4 text-indigo-400 animate-pulse" />
                                    </div>
                                    <div className="bg-slate-800/60 border border-white/5 px-4 py-3 rounded-2xl rounded-tl-md flex items-center gap-2">
                                        <div className="flex gap-1">
                                            <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                                            <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                                            <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                                        </div>
                                        <span className="text-slate-400 text-sm ml-2">{t.analyzing}</span>
                                    </div>
                                </div>
                            )}
                            <div ref={messagesEndRef} />
                        </div>
                    )}
                </main>

                {/* Input Area */}
                <div className="relative z-20 p-4 md:p-6 bg-gradient-to-t from-[#0a0a0f] via-[#0a0a0f]/95 to-transparent">
                    <div className="max-w-4xl mx-auto space-y-3">

                        {/* Media Input Panel (Toggleable) */}
                        {showMediaInput && !imageUrl && (
                            <div className="space-y-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
                                <div className={`flex items-center gap-3 p-3 bg-slate-900/80 border rounded-xl ${urlError ? 'border-red-500/50' : 'border-white/5'}`}>
                                    <Link2 className={`w-4 h-4 flex-shrink-0 ${urlError ? 'text-red-400' : 'text-slate-500'}`} />
                                    <input
                                        type="text"
                                        placeholder="Paste image URL (https://...)"
                                        value={imageUrl}
                                        onChange={(e) => handleUrlChange(e.target.value)}
                                        className="flex-1 bg-transparent text-sm text-slate-300 placeholder-slate-600 focus:outline-none"
                                    />
                                    <div className="h-5 w-px bg-white/10" />

                                    {/* Camera Capture (Mobile) */}
                                    <label className={`flex items-center gap-2 px-3 py-1.5 rounded-lg cursor-pointer transition-all text-sm font-medium ${isUploading ? 'text-indigo-400 animate-pulse' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}>
                                        {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
                                        <span className="hidden sm:inline">{t.camera}</span>
                                        <input type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFileSelect} disabled={isUploading} />
                                    </label>

                                    {/* Upload from Gallery */}
                                    <label className={`flex items-center gap-2 px-3 py-1.5 rounded-lg cursor-pointer transition-all text-sm font-medium ${isUploading ? 'text-indigo-400 animate-pulse' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}>
                                        {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                                        <span className="hidden sm:inline">{t.upload}</span>
                                        <input type="file" accept="image/*,video/*" className="hidden" onChange={handleFileSelect} disabled={isUploading} />
                                    </label>

                                    <button onClick={() => { setShowMediaInput(false); setUrlError(''); }} className="p-1.5 text-slate-500 hover:text-white rounded-lg hover:bg-white/5 transition-colors">
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>
                                {urlError && (
                                    <p className="text-xs text-red-400 px-3">{urlError}</p>
                                )}
                            </div>
                        )}

                        {/* Image Preview */}
                        {imageUrl && (
                            <div className="flex items-center gap-3 p-3 bg-slate-900/80 border border-white/5 rounded-xl">
                                <div className="w-12 h-12 rounded-lg overflow-hidden bg-slate-800 border border-white/10 flex-shrink-0">
                                    {imageUrl.startsWith('data:') ? (
                                        <img src={imageUrl} className="w-full h-full object-cover" alt="Preview" />
                                    ) : isVideoUrl(imageUrl) ? (
                                        <Video className="w-5 h-5 m-auto mt-3.5 text-slate-500" />
                                    ) : (
                                        <img src={imageUrl} className="w-full h-full object-cover" alt="Preview" onError={(e) => {
                                            (e.target as HTMLImageElement).style.display = 'none';
                                        }} />
                                    )}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium text-white">{t.attach}</p>
                                    <p className="text-xs text-slate-500 truncate">{imageUrl.startsWith('data:') ? 'Uploaded file' : imageUrl}</p>
                                </div>
                                <button onClick={() => setImageUrl('')} className="px-3 py-1.5 text-xs font-medium text-red-400 hover:text-red-300 bg-red-500/10 hover:bg-red-500/20 rounded-lg transition-colors">
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        )}

                        {/* Main Input */}
                        <form onSubmit={handleSubmit} className="relative group">
                            <div className="absolute -inset-1 bg-gradient-to-r from-indigo-500/30 via-purple-500/20 to-indigo-500/30 rounded-2xl blur-lg opacity-0 group-focus-within:opacity-100 transition-opacity duration-500" />
                            <div className="relative flex items-center gap-2 glass border border-white/10 rounded-2xl px-4 py-3 focus-within:border-indigo-500/50 input-focus-ring transition-all duration-300">
                                {/* Attach Button */}
                                {!imageUrl && (
                                    <button
                                        type="button"
                                        onClick={() => setShowMediaInput(!showMediaInput)}
                                        className={`p-2.5 rounded-lg transition-all ${showMediaInput
                                            ? 'bg-indigo-500/20 text-indigo-400'
                                            : 'text-slate-500 hover:text-white hover:bg-white/5'
                                            }`}
                                        title="Attach image"
                                    >
                                        <Paperclip className="w-5 h-5" />
                                    </button>
                                )}

                                {/* Mic Input */}
                                <button
                                    type="button"
                                    onClick={handleMicClick}
                                    className={`p-2.5 rounded-lg transition-all ${isListening
                                        ? 'bg-red-500/20 text-red-500 animate-pulse'
                                        : 'text-slate-500 hover:text-white hover:bg-white/5'
                                        }`}
                                    title={isListening ? "Stop Listening" : "Speak"}
                                >
                                    {isListening ? <Square className="w-5 h-5 fill-current" /> : <Mic className="w-5 h-5" />}
                                </button>

                                {/* Text Input */}
                                <input
                                    type="text"
                                    placeholder={`${t.askPlaceholder}`}
                                    value={input}
                                    onChange={(e) => setInput(e.target.value)}
                                    className="flex-1 bg-transparent text-slate-200 placeholder-slate-500 focus:outline-none text-base py-2"
                                    autoComplete="off"
                                />

                                {/* Send Button */}
                                <button
                                    type="submit"
                                    disabled={isLoading || (!input && !imageUrl) || isUploading}
                                    className={`p-2.5 rounded-lg transition-all ${(!input && !imageUrl) || isLoading
                                        ? 'bg-white/5 text-slate-600 cursor-not-allowed'
                                        : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/20'
                                        }`}
                                >
                                    {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                                </button>
                            </div>
                        </form>

                        {/* Footer Tip */}
                        <div className="text-center text-[11px] text-slate-600">
                            <MarkdownRenderer content={t.tip} className="prose-p:m-0 prose-p:text-[11px] prose-p:text-slate-600" />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
