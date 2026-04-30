import React, { useState, useCallback, useRef } from 'react';
import { Mic, Square, Settings, Palette, Download, LayoutDashboard, Sparkles, Send, ExternalLink } from 'lucide-react';
import { useSpeechRecognition } from './hooks/useSpeechRecognition';
import { extractVisualConcepts } from './services/conceptService';
import { WhiteboardArea, VisualNode } from './components/WhiteboardArea';
import { motion, AnimatePresence } from 'motion/react';

const SPACING_X = 220;
const SPACING_Y = 240;
const MAX_COLS = 5;

const getPosForIndex = (index: number, mode: 'class' | 'story') => {
  const row = Math.floor(index / MAX_COLS);
  const isEvenRow = row % 2 === 0;
  const colIndex = index % MAX_COLS;
  const col = isEvenRow ? colIndex : (MAX_COLS - 1) - colIndex;
  
  if (mode === 'class') {
      return {
        x: col * SPACING_X + 60, // padding left
        y: row * SPACING_Y + 60  // padding top
      };
  } else {
      // organic wavy
      return {
        x: col * SPACING_X + 60 + Math.sin(index * 1.5) * 20,
        y: row * SPACING_Y + 60 + Math.cos(index * 2) * 20
      };
  }
}

export default function App() {
  const [nodes, setNodes] = useState<VisualNode[]>([]);
  const [mode, setMode] = useState<'class' | 'story'>('class');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [isProcessing, setIsProcessing] = useState(false);
  const [textInput, setTextInput] = useState('');
  const seqCounter = useRef(0);
  
  const handleSentence = useCallback(async (text: string) => {
    if (!text.trim()) return;
    
    setIsProcessing(true);
    const concepts = extractVisualConcepts(text, mode);
    setIsProcessing(false);
    
    if (concepts && concepts.length > 0) {
      concepts.forEach(async (concept: any) => {
         const idx = seqCounter.current;
         seqCounter.current += 1;
         const pos = getPosForIndex(idx, mode);
         const id = Math.random().toString(36).substring(2, 11);

         const newNode: VisualNode = {
           id,
           label: concept.label,
           iconName: concept.iconName,
           x: pos.x,
           y: pos.y,
           nodeMode: mode
         };

         setNodes(prev => [...prev, newNode]);

         try {
             const prompt = `${concept.label}, minimalist, flat design, white background`;
             const cacheKey = `cache_img_${concept.label.toLowerCase().replace(/[^a-z0-9]/g, '')}_v1`;
             const { generateAndCacheImage } = await import('./services/imageService');
             const base64 = await generateAndCacheImage(prompt, cacheKey);
             setNodes(prev => prev.map(n => n.id === id ? { ...n, imageBase64: base64 } : n));
         } catch (e) {
             console.error("Erro Puter image:", e);
         }
      });
    }
  }, [mode]);

  const { isListening, liveTranscript, error, start, stop, clearError } = useSpeechRecognition(handleSentence);

  const handleClear = () => {
      setNodes([]);
      seqCounter.current = 0;
  };

  const submitText = (e: React.FormEvent) => {
      e.preventDefault();
      if (!textInput.trim() || isProcessing) return;
      handleSentence(textInput.trim());
      setTextInput('');
  };

  return (
    <div className={`w-screen h-screen font-sans relative overflow-hidden flex flex-col select-none transition-colors duration-500 ${theme === 'dark' ? 'bg-black text-white' : 'bg-[#f5f5f5] text-black'}`}>
      
      {/* Header */}
      <header className="absolute top-0 left-0 w-full p-8 flex justify-between items-center z-50 pointer-events-none">
        <div className="flex items-center gap-3">
            <div className="w-3 h-3 bg-red-600 rounded-full animate-pulse"></div>
            <span className="tracking-[0.3em] font-bold text-sm uppercase">Live • AI Visualizer</span>
        </div>

        <div className="flex gap-4 items-center text-xs tracking-widest uppercase opacity-60">
            <a 
                href={window.location.href} 
                target="_blank" 
                rel="noopener noreferrer" 
                className={`flex items-center gap-2 px-4 py-2 rounded-full border bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20 pointer-events-auto transition-all font-bold`}
                title="Melhor experiência com microfone (abre em nova aba)"
            >
                <ExternalLink size={14} className="text-emerald-400" />
                TESTAR EM NOVA ABA (LIVE)
            </a>
            <div className="w-[1px] h-4 bg-white/10" />
            {isListening ? (
                <span className="opacity-100 font-bold text-red-500 flex items-center gap-2">
                    <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                    GRAVANDO
                </span>
            ) : (
                <span>PRONTO</span>
            )}
            <button onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')} className={`w-10 h-10 rounded-full border ${theme === 'dark' ? 'border-white/20 hover:bg-white/10' : 'border-black/20 hover:bg-black/10'} flex items-center justify-center transition-colors pointer-events-auto`} title="Alternar Tema">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
            </button>
            <button onClick={handleClear} className={`w-10 h-10 rounded-full border ${theme === 'dark' ? 'border-white/20 hover:bg-white/10' : 'border-black/20 hover:bg-black/10'} flex items-center justify-center transition-colors pointer-events-auto`} title="Limpar Quadro">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path></svg>
            </button>
        </div>
      </header>

      <AnimatePresence>
      </AnimatePresence>

      {/* Main Canvas Area */}
      <main className="flex-1 relative flex items-center justify-center p-20 z-0">
          {nodes.length === 0 && !isListening ? (
              <div className="flex flex-col items-center justify-center text-center max-w-md mx-auto opacity-50">
                  <div className={`w-16 h-16 rounded-full border ${theme === 'dark' ? 'border-white/20 hover:bg-white/10' : 'border-black/20 hover:bg-black/10'} flex items-center justify-center mb-6 transition-colors`} onClick={start} style={{cursor:'pointer'}}>
                      <Mic size={24} className={theme === 'dark' ? "text-white/60" : "text-black/60"} />
                  </div>
                  <h2 className={`text-xl font-light tracking-widest uppercase mb-3 ${theme === 'dark' ? 'text-white/90' : 'text-black/90'}`}>Quadro Mágico</h2>
                  <p className={`text-xs font-mono leading-relaxed uppercase tracking-widest ${theme === 'dark' ? 'text-white/40' : 'text-black/40'}`}>
                      Clique em Iniciar e comece a falar.
                  </p>
              </div>
          ) : (
              <WhiteboardArea 
                  nodes={nodes} 
                  globalMode={mode} 
                  theme={theme}
                  onDeleteNode={(id) => setNodes(prev => prev.filter(n => n.id !== id))}
                  onUndo={() => {
                      setNodes(prev => prev.slice(0, -1));
                      if (seqCounter.current > 0) seqCounter.current -= 1;
                  }}
              />
          )}
      </main>

      {/* Subtle UI Elements */}
      <div className="absolute bottom-8 right-8 text-[10px] font-mono opacity-20 text-right z-40 pointer-events-none">
        LATENCY: {isProcessing ? '425' : '142'}MS<br/>
        ENGINE: SKETCH_V2.4<br/>
        SOURCE: SYSTEM_AUDIO_STREAM
      </div>
      
      <div className="absolute top-1/2 left-4 -translate-y-1/2 flex flex-col gap-8 opacity-20 z-40 pointer-events-none">
        <div className={`w-0.5 h-12 ${theme === 'dark' ? 'bg-white' : 'bg-black'}`}></div>
        <div className={`w-0.5 h-4 ${theme === 'dark' ? 'bg-white' : 'bg-black'}`}></div>
        <div className={`w-0.5 h-4 ${theme === 'dark' ? 'bg-white' : 'bg-black'}`}></div>
        <div className={`w-0.5 h-4 ${theme === 'dark' ? 'bg-white' : 'bg-black'}`}></div>
      </div>

      {/* Live Transcription & Controls Footer */}
      <footer className={`absolute bottom-0 left-0 w-full p-12 flex flex-col items-center gap-8 z-50 pointer-events-none transition-colors duration-500 ${theme === 'dark' ? 'bg-gradient-to-t from-black via-black/80 to-transparent' : 'bg-gradient-to-t from-[#f5f5f5] via-[#f5f5f5]/80 to-transparent'}`}>
          
          {/* Transcription Bar */}
          <AnimatePresence>
            {(liveTranscript || isProcessing) && (
              <motion.div 
                 initial={{ opacity: 0, y: 10 }}
                 animate={{ opacity: 1, y: 0 }}
                 exit={{ opacity: 0, y: 10 }}
                 className="w-full max-w-3xl text-center"
              >
                  <p className="text-2xl font-light tracking-tight pointer-events-auto">
                      <span className={theme === 'dark' ? "text-white drop-shadow-[0_0_15px_rgba(255,255,255,0.4)]" : "text-black drop-shadow-[0_0_15px_rgba(0,0,0,0.1)]"}>
                          {liveTranscript || "Interpretando dados..."}
                      </span>
                      {isProcessing && !liveTranscript && (
                          <span className={`italic ml-2 text-xl ${theme === 'dark' ? 'text-white/50' : 'text-black/50'}`}>gerando conceito visual...</span>
                      )}
                      <span className={`inline-block w-1 h-6 ml-2 align-middle opacity-80 animate-pulse ${theme === 'dark' ? 'bg-white' : 'bg-black'}`}></span>
                  </p>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex flex-col items-center gap-4 w-full pointer-events-auto">
              {/* Text Input */}
              <form onSubmit={submitText} className="relative w-full max-w-md">
                  <input
                      type="text"
                      value={textInput}
                      onChange={(e) => setTextInput(e.target.value)}
                      placeholder="Ou digite sua ideia aqui..."
                      className={`w-full backdrop-blur-xl rounded-full pl-6 pr-12 py-3 text-sm focus:outline-none transition-colors ${theme === 'dark' ? 'bg-white/5 border border-white/10 text-white placeholder-white/30 focus:border-white/30 focus:bg-white/10' : 'bg-black/5 border border-black/10 text-black placeholder-black/30 focus:border-black/30 focus:bg-black/10'}`}
                  />
                  <button 
                      type="submit" 
                      disabled={!textInput.trim() || isProcessing} 
                      className={`absolute right-1 top-1/2 -translate-y-1/2 p-2 rounded-full transition-colors disabled:opacity-30 disabled:hover:bg-transparent ${theme === 'dark' ? 'hover:bg-white/10 text-white/60 hover:text-white' : 'hover:bg-black/10 text-black/60 hover:text-black'}`}
                  >
                      <Send size={16} />
                  </button>
              </form>

              {/* Control Bar */}
              <div className="flex flex-col items-center gap-3">
                  {error && (
                      <div className={`px-4 py-1 rounded-full text-[10px] uppercase tracking-tighter ${theme === 'dark' ? 'bg-red-500/10 text-red-400 border border-red-500/20' : 'bg-red-100 text-red-600 border border-red-200'} animate-fade-in flex items-center gap-2`}>
                          <span>{error}</span>
                          <button onClick={clearError} className="opacity-60 hover:opacity-100 italic transition-all">OK</button>
                      </div>
                  )}
                  <div className={`flex items-center gap-2 backdrop-blur-xl px-6 py-3 rounded-full ${theme === 'dark' ? 'bg-white/5 border border-white/10' : 'bg-black/5 border border-black/10'}`}>
                      
                      {isListening ? (
                          <button onClick={stop} className={`px-5 py-2 rounded-full text-xs font-bold uppercase tracking-widest transition-colors ${theme === 'dark' ? 'bg-white text-black hover:bg-gray-200' : 'bg-black text-white hover:bg-gray-800'}`}>
                              Parar Live
                          </button>
                      ) : (
                          <button onClick={start} className={`px-5 py-2 rounded-full text-xs font-bold uppercase tracking-widest transition-colors flex items-center gap-2 ${theme === 'dark' ? 'bg-white text-black hover:bg-gray-200' : 'bg-black text-white hover:bg-gray-800'}`}>
                              <Mic size={14} />
                              Iniciar Live
                          </button>
                      )}
                      
                      <div className={`w-px h-6 mx-2 ${theme === 'dark' ? 'bg-white/20' : 'bg-black/20'}`}></div>
                      
                      <button 
                        onClick={() => setMode('class')}
                        className={`px-4 py-2 text-xs uppercase tracking-widest transition-opacity flex items-center gap-2 ${mode === 'class' ? 'opacity-100 border-b' : 'opacity-60 hover:opacity-100'} ${theme === 'dark' ? 'border-white' : 'border-black'}`}
                      >
                          <div className={`w-2 h-2 rounded-full ${mode === 'class' ? (theme === 'dark' ? 'bg-white' : 'bg-black') : (theme === 'dark' ? 'border border-white' : 'border border-black')}`}></div>
                          Modo Aula
                      </button>
                      
                      <button 
                        onClick={() => setMode('story')}
                        className={`px-4 py-2 text-xs uppercase tracking-widest transition-opacity flex items-center gap-2 ${mode === 'story' ? 'opacity-100 border-b' : 'opacity-60 hover:opacity-100'} ${theme === 'dark' ? 'border-white' : 'border-black'}`}
                      >
                          <div className={`w-2 h-2 rounded-full ${mode === 'story' ? (theme === 'dark' ? 'bg-white' : 'bg-black') : (theme === 'dark' ? 'border border-white' : 'border border-black')}`}></div>
                          Storytelling
                      </button>
                  </div>
              </div>
          </div>
      </footer>
    </div>
  );
}
