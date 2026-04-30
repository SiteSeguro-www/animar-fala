import { useState, useEffect, useRef, useCallback } from 'react';

export function useSpeechRecognition(onSentence: (text: string) => void) {
  const [isListening, setIsListening] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  
  // To keep track of the object without triggering re-renders
  const recognitionRef = useRef<any>(null);
  const intendedListeningState = useRef(false);

  const initRecognition = useCallback(() => {
    if (recognitionRef.current) return recognitionRef.current;

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      setError('A API de reconhecimento de voz não é suportada neste navegador.');
      return null;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'pt-BR';

    recognition.onresult = (event: any) => {
      let interimTranscript = '';
      let finalTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        } else {
          interimTranscript += event.results[i][0].transcript;
        }
      }

      if (interimTranscript) {
        setLiveTranscript(interimTranscript);
      }

      if (finalTranscript) {
        setLiveTranscript(finalTranscript); // Briefly show final before clearing
        onSentence(finalTranscript.trim());
      }
    };

    recognition.onerror = (event: any) => {
      console.error('Speech recognition error', event.error);
      
      // Critical errors that should prevent auto-restart
      const fatalErrors = ['not-allowed', 'service-not-allowed', 'no-microphone', 'network'];
      
      if (fatalErrors.includes(event.error)) {
        intendedListeningState.current = false;
        setIsListening(false);
        if (event.error === 'not-allowed') {
          console.warn('Microphone access denied. This often happens in iframes.');
          setError('Microfone bloqueado. Clique no botão "LIVE MODE" acima para abrir em uma nova aba e permitir o acesso.');
        } else {
          setError(`Erro fatal: ${event.error}`);
        }
      } else if (event.error === 'no-speech') {
        // Just silent retry
      } else {
          setError(`Erro: ${event.error}`);
          // Don't kill it for minor issues
      }
    };

    recognition.onend = () => {
      // Auto-restart if it stopped but we are still supposed to be listening (e.g. timeout on silence)
      if (intendedListeningState.current) {
        try {
          recognition.start();
        } catch (e) {
            // Ignore start error if it's already started
        }
      } else {
         setIsListening(false);
      }
    };

    recognitionRef.current = recognition;
    return recognition;
  }, [onSentence]);

  const start = useCallback(() => {
    setError(null);
    setLiveTranscript('');
    
    const recognition = initRecognition();
    if (recognition) {
        intendedListeningState.current = true;
        try {
            recognition.start();
            setIsListening(true);
        } catch (e) {
            console.error("Speech Recognition start error:", e);
            setIsListening(true);
        }
    } else {
        setError('O navegador não suporta o reconhecimento de voz. Por favor, use o campo de texto.');
    }
  }, [initRecognition]);

  const stop = useCallback(() => {
    intendedListeningState.current = false;
    setIsListening(false);
    if (recognitionRef.current) {
        try {
            recognitionRef.current.stop();
        } catch (e) {
            // Ignore
        }
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  useEffect(() => {
    return () => {
      // Cleanup cleanup
      intendedListeningState.current = false;
      if (recognitionRef.current) {
          recognitionRef.current.onend = null;
          try { 
              recognitionRef.current.stop(); 
          } catch(e) { }
      }
    };
  }, []);

  return { isListening, liveTranscript, error, start, stop, clearError };
}
