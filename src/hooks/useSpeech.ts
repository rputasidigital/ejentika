import { useState, useEffect, useCallback } from 'react';

export const useSpeech = (language: 'ID' | 'EN') => {
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [isListening, setIsListening] = useState(false);
    const [recognition, setRecognition] = useState<any>(null);

    // Initialize Speech Recognition
    useEffect(() => {
        if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
            const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
            const rec = new SpeechRecognition();
            rec.continuous = false;
            rec.interimResults = false;
            setRecognition(rec);
        }
    }, []);

    // Update recognition language when app language changes
    useEffect(() => {
        if (recognition) {
            recognition.lang = language === 'ID' ? 'id-ID' : 'en-US';
        }
    }, [language, recognition]);

    // Text to Speech Function
    const speak = useCallback((text: string) => {
        if (!('speechSynthesis' in window)) return;

        // Cancel any current speech
        window.speechSynthesis.cancel();

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = language === 'ID' ? 'id-ID' : 'en-US';

        // Find a good voice (optional, but helps quality)
        const voices = window.speechSynthesis.getVoices();
        // Try to find a voice matching the language
        const preferredVoice = voices.find(voice => voice.lang.includes(language === 'ID' ? 'id' : 'en'));
        if (preferredVoice) utterance.voice = preferredVoice;

        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => setIsSpeaking(false);
        utterance.onerror = () => setIsSpeaking(false);

        window.speechSynthesis.speak(utterance);
    }, [language]);

    // Stop Speaking
    const stopSpeaking = useCallback(() => {
        window.speechSynthesis.cancel();
        setIsSpeaking(false);
    }, []);

    // Start Listening (Speech to Text)
    const listen = useCallback((onResult: (text: string) => void) => {
        if (!recognition) {
            alert("Speech recognition is not supported in this browser. Try Chrome.");
            return;
        }

        if (isListening) {
            recognition.stop();
            setIsListening(false);
            return;
        }

        recognition.start();
        setIsListening(true);

        recognition.onresult = (event: any) => {
            const transcript = event.results[0][0].transcript;
            onResult(transcript);
            setIsListening(false);
        };

        recognition.onerror = (event: any) => {
            console.error("Speech recognition error", event.error);
            setIsListening(false);
        };

        recognition.onend = () => {
            setIsListening(false);
        };
    }, [recognition, isListening]);

    return {
        isSpeaking,
        isListening,
        speak,
        stopSpeaking,
        listen
    };
};
