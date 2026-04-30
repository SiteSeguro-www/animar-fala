import React, { useEffect, useRef, useState } from 'react';
import * as LucideIcons from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export type VisualNode = {
  id: string;
  label: string;
  iconName: string;
  x: number;
  y: number;
  nodeMode: 'class' | 'story';
  imageBase64?: string;
};

export type DrawingStroke = {
  id: string;
  tool: 'pen' | 'arrow' | 'circle' | 'eraser';
  path: string;
  color: string;
  strokeWidth: number;
  animated?: boolean;
};

export type TextNote = {
  id: string;
  x: number;
  y: number;
  text: string;
};

export function WhiteboardArea({ 
    nodes, 
    globalMode,
    theme,
    onDeleteNode,
    onUndo
}: { 
    nodes: VisualNode[], 
    globalMode: 'class' | 'story',
    theme: 'dark' | 'light',
    onDeleteNode: (id: string) => void,
    onUndo: () => void
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [activeTool, setActiveTool] = useState<'pan' | 'pen' | 'arrow' | 'circle' | 'eraser' | 'text'>('pan');
  const [customColor, setCustomColor] = useState<string | null>(null);
  const [strokes, setStrokes] = useState<DrawingStroke[]>([]);
  const [texts, setTexts] = useState<TextNote[]>([]);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  
  const isDragging = useRef(false);
  const dragStart = useRef({ x: 0, y: 0 });
  
  const dragStartCoords = useRef({ x: 0, y: 0 });
  const isDrawing = useRef(false);
  const currentStrokeId = useRef<string>('');

  // Auto-fit view when nodes change
  useEffect(() => {
    if (nodes.length > 0 && containerRef.current) {
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        nodes.forEach(node => {
            if (node.x < minX) minX = node.x;
            if (node.y < minY) minY = node.y;
            if (node.x + 120 > maxX) maxX = node.x + 120;
            if (node.y + 160 > maxY) maxY = node.y + 160;
        });

        // Add extra padding around the bounds
        minX -= 60;
        minY -= 60;
        maxX += 60;
        maxY += 60;
        
        const cw = containerRef.current.clientWidth;
        const ch = containerRef.current.clientHeight;
        
        const contentW = maxX - minX;
        const contentH = maxY - minY;
        
        if (contentW > 0 && contentH > 0) {
            // Calculate necessary scale to fit, capped between 0.3x and 1x
            const sX = cw / contentW;
            const sY = ch / contentH;
            const newScale = Math.min(Math.max(0.3, Math.min(sX, sY)), 1);
            
            const cx = minX + contentW / 2;
            const cy = minY + contentH / 2;
            
            setScale(newScale);
            setPosition({
                x: cw / 2 - cx * newScale,
                y: ch / 2 - cy * newScale
            });
        }
    }
  }, [nodes.length]);

  const getCanvasCoords = (e: React.PointerEvent) => {
    if (!containerRef.current) return { x: 0, y: 0 };
    const rect = containerRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left - position.x) / scale;
    const y = (e.clientY - rect.top - position.y) / scale;
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('.no-drag')) return;
    
    if (e.button === 0 || e.button === 1) { // Left or middle click
      if (activeTool === 'pan') {
          isDragging.current = true;
          dragStart.current = { x: e.clientX - position.x, y: e.clientY - position.y };
          target.setPointerCapture(e.pointerId);
          if (containerRef.current) containerRef.current.style.cursor = 'grabbing';
      } else if (activeTool === 'pen' || activeTool === 'arrow' || activeTool === 'circle' || activeTool === 'eraser') {
          isDrawing.current = true;
          const { x, y } = getCanvasCoords(e);
          const id = Math.random().toString(36).substring(2, 9);
          currentStrokeId.current = id;
          dragStartCoords.current = { x, y };
          target.setPointerCapture(e.pointerId);
          
          const defaultColor = theme === 'dark' ? (globalMode === 'story' ? '#ffeca8' : '#ffffff') : '#000000';
          const strokeColor = customColor || defaultColor;
          
          setStrokes(prev => [...prev, {
              id,
              tool: activeTool,
              path: `M ${x} ${y}`,
              color: activeTool === 'eraser' ? (theme === 'dark' ? '#000000' : '#f5f5f5') : strokeColor,
              strokeWidth: activeTool === 'eraser' ? 40 : (globalMode === 'story' ? 4 : 3)
          }]);
      } else if (activeTool === 'text') {
          if (target.closest('.text-note')) return; // handled by input
          
          e.preventDefault();

          // If we are currently editing, just close the edit instead of creating a new one immediately
          if (editingTextId) {
              setEditingTextId(null);
              setTexts(prev => prev.filter(t => t.id !== editingTextId || t.text.trim() !== ''));
              return;
          }

          const { x, y } = getCanvasCoords(e);
          const newId = Math.random().toString(36).substring(2, 9);
          setTexts(prev => [...prev, { id: newId, x, y, text: '' }]);
          setEditingTextId(newId);
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (activeTool === 'pan' && isDragging.current) {
        setPosition({
            x: e.clientX - dragStart.current.x,
            y: e.clientY - dragStart.current.y
        });
    } else if (isDrawing.current) {
        const { x, y } = getCanvasCoords(e);
        setStrokes(prev => prev.map(stroke => {
            if (stroke.id === currentStrokeId.current) {
                if (stroke.tool === 'pen' || stroke.tool === 'eraser') {
                    return { ...stroke, path: stroke.path + ` L ${x} ${y}` };
                } else if (stroke.tool === 'arrow') {
                    const start = dragStartCoords.current;
                    const end = { x, y };
                    const angle = Math.atan2(end.y - start.y, end.x - start.x);
                    const headlen = 20;
                    
                    const p1x = end.x - headlen * Math.cos(angle - Math.PI / 6);
                    const p1y = end.y - headlen * Math.sin(angle - Math.PI / 6);
                    const p2x = end.x - headlen * Math.cos(angle + Math.PI / 6);
                    const p2y = end.y - headlen * Math.sin(angle + Math.PI / 6);
                    
                    return { ...stroke, path: `M ${start.x} ${start.y} L ${end.x} ${end.y} M ${end.x} ${end.y} L ${p1x} ${p1y} M ${end.x} ${end.y} L ${p2x} ${p2y}` };
                } else if (stroke.tool === 'circle') {
                    const start = dragStartCoords.current;
                    const end = { x, y };
                    const rx = Math.abs(end.x - start.x) / 2;
                    const ry = Math.abs(end.y - start.y) / 2;
                    
                    if (rx < 1 || ry < 1) return stroke;

                    const cx = (start.x + end.x) / 2;
                    const cy = (start.y + end.y) / 2;

                    return { ...stroke, path: `M ${cx}, ${cy - ry} A ${rx},${ry} 0 1,1 ${cx}, ${cy + ry} A ${rx},${ry} 0 1,1 ${cx}, ${cy - ry}` };
                }
            }
            return stroke;
        }));
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    const target = e.target as HTMLElement;
    if (target.hasPointerCapture && target.hasPointerCapture(e.pointerId)) {
        target.releasePointerCapture(e.pointerId);
    }
    
    if (activeTool === 'pan' && isDragging.current) {
        isDragging.current = false;
        if (containerRef.current) containerRef.current.style.cursor = '';
    } else if (isDrawing.current) {
        isDrawing.current = false;
        currentStrokeId.current = '';
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
      // Allow trackpad panning by default, zoom via pinch/ctrl
      if (e.ctrlKey || e.metaKey || e.shiftKey) {
          e.preventDefault();
          const targetScale = Math.min(Math.max(0.2, scale - e.deltaY * 0.01), 3);
          setScale(targetScale);
      } else {
        setPosition(p => ({
            x: p.x - e.deltaX,
            y: p.y - e.deltaY
        }));
      }
  };

  return (
    <div 
      ref={containerRef} 
      className={`relative w-full h-full overflow-hidden rounded-3xl border ${theme === 'dark' ? 'bg-black/10 border-white/10' : 'bg-transparent border-black/10'} ${activeTool === 'pan' ? 'cursor-grab' : activeTool === 'text' ? 'cursor-text' : 'cursor-crosshair'}`}
      style={{ isolation: 'isolate' }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onWheel={handleWheel}
    >
      <div 
        className="absolute inset-0 origin-top-left will-change-transform" 
        style={{ 
            transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
            transition: isDragging.current || isDrawing.current ? 'none' : 'transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1)'
        }}
      >
        {/* Draw connections lines behind the nodes */}
        <svg className="absolute top-0 left-0 w-[10000px] h-[10000px] pointer-events-none" style={{ zIndex: 0 }}>
            <AnimatePresence>
            {nodes.map((node, i) => {
                if (i === 0) return null;
                const prev = nodes[i - 1];
                
                // Calculate center points based on node size
                const prevHasImage = !!prev.imageBase64;
                const nodeHasImage = !!node.imageBase64;
                
                // Node container is 160px wide
                const x1 = prev.x + 80;
                const y1 = prev.y + (prevHasImage ? 70 : 41);
                
                const x2 = node.x + 80;
                const y2 = node.y + (nodeHasImage ? 70 : 41);
                
                let d = "";
                const isStory = node.nodeMode === 'story';
                
                if (isStory) {
                    const dist = Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
                    const curveOffset = Math.min(150, dist / 2);
                    const cx1 = x1 + (x2 - x1) / 4;
                    const cy1 = y1 + curveOffset;
                    const cx2 = x1 + (x2 - x1) * 0.75;
                    const cy2 = y2 - curveOffset;
                    d = `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`;
                } else {
                    const midX = x1 + (x2 - x1) / 2;
                    d = `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
                }

                return (
                    <motion.g 
                        key={`path-${prev.id}-${node.id}`} 
                        className="draw-path"
                        initial={{ opacity: 0, pathLength: 0 }}
                        animate={{ opacity: 1, pathLength: 1 }}
                        exit={{ opacity: 0 }}
                    >
                        {/* Glow for story mode */}
                        {isStory && (
                             <path 
                                 d={d} 
                                 fill="none" 
                                 stroke={theme === 'dark' ? "rgba(255, 230, 160, 0.2)" : "rgba(180, 150, 50, 0.1)"} 
                                 strokeWidth="12" 
                                 strokeLinecap="round"
                             />
                        )}
                        {/* Shadow path for visibility */}
                        <path 
                            d={d} 
                            fill="none" 
                            stroke={theme === 'dark' ? "rgba(0,0,0,0.5)" : "rgba(255,255,255,0.5)"} 
                            strokeWidth={isStory ? "6" : "5"} 
                            strokeLinecap="round"
                        />
                        <path 
                            d={d} 
                            fill="none" 
                            stroke={isStory ? (theme === 'dark' ? "#ffeca8" : "#d97706") : (theme === 'dark' ? "#ffffff" : "#000000")} 
                            strokeWidth={isStory ? "4" : "2"} 
                            strokeDasharray={isStory ? "none" : "10,12"} 
                            strokeLinecap="round"
                            className={isStory ? "" : "animate-[dash_30s_linear_infinite]"}
                        />
                        {/* Circle at node center */}
                        <circle cx={x2} cy={y2} r={isStory ? "8" : "5"} fill={isStory ? (theme === 'dark' ? "#ffeca8" : "#d97706") : (theme === 'dark' ? "rgba(255,255,255,0.6)" : "rgba(0,0,0,0.4)")} />
                    </motion.g>
                );
            })}
            </AnimatePresence>
        </svg>

        {/* Drawing Strokes */}
        <svg className="absolute top-0 left-0 overflow-visible pointer-events-none" style={{ zIndex: 1 }}>
            {strokes.map(stroke => (
                <path
                    key={stroke.id}
                    d={stroke.path}
                    fill="none"
                    stroke={stroke.color}
                    strokeWidth={stroke.strokeWidth}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    pathLength={stroke.tool === 'arrow' || stroke.tool === 'circle' ? 1 : undefined}
                    className={stroke.tool === 'arrow' || stroke.tool === 'circle' ? "draw-loop" : ""}
                    style={{
                        pointerEvents: 'none'
                    }}
                />
            ))}
        </svg>

        {/* Text Notes */}
        {texts.map(textNote => (
            <div 
                key={textNote.id}
                className="absolute text-note"
                style={{
                  left: textNote.x,
                  top: textNote.y,
                  transform: 'translate(-50%, -50%)',
                  zIndex: 2,
                  pointerEvents: activeTool === 'text' || activeTool === 'pan' ? 'auto' : 'none'
                }}
                onPointerDown={e => e.stopPropagation()}
            >
                {editingTextId === textNote.id ? (
                     <input 
                         ref={el => { if (el) setTimeout(() => el.focus(), 10) }}
                         autoFocus
                         placeholder="Escreva algo..."
                         className={`bg-transparent outline-none text-center font-sans font-bold text-xl ${globalMode === 'story' ? (theme === 'dark' ? 'text-[#ffeca8] drop-shadow-[0_0_8px_rgba(255,230,160,0.5)]' : 'text-amber-600') : (theme === 'dark' ? 'text-white' : 'text-black')} border-b-2 ${theme === 'dark' ? 'border-white/50' : 'border-black/50'} px-2 min-w-[120px]`}
                         value={textNote.text}
                         onChange={(e) => setTexts(prev => prev.map(t => t.id === textNote.id ? { ...t, text: e.target.value } : t))}
                         onBlur={() => {
                             setEditingTextId(prev => prev === textNote.id ? null : prev);
                             if (!textNote.text.trim()) {
                                 setTexts(prev => prev.filter(t => t.id !== textNote.id));
                             }
                         }}
                         onKeyDown={(e) => {
                             if (e.key === 'Enter') {
                                 e.preventDefault();
                                 setEditingTextId(null);
                                 if (!textNote.text.trim()) {
                                    setTexts(prev => prev.filter(t => t.id !== textNote.id));
                                 }
                             }
                         }}
                     />
                ) : (
                     <div 
                         className={`whitespace-nowrap font-sans font-bold text-xl px-2 ${globalMode === 'story' ? (theme === 'dark' ? 'text-[#ffeca8] drop-shadow-[0_0_8px_rgba(255,230,160,0.5)]' : 'text-amber-600') : (theme === 'dark' ? 'text-white' : 'text-black')} ${activeTool === 'text' ? 'cursor-text' : 'cursor-default'}`}
                         onPointerDown={() => {
                             if (activeTool === 'text') {
                                 setEditingTextId(textNote.id);
                             }
                         }}
                         onDoubleClick={() => setEditingTextId(textNote.id)}
                     >
                         {textNote.text}
                     </div>
                )}
            </div>
        ))}

        <AnimatePresence>
        {nodes.map((node, index) => {
          const isStory = node.nodeMode === 'story';
          const IconComponent = (LucideIcons as any)[node.iconName] || LucideIcons.Lightbulb;

          return (
            <motion.div
              layout
              key={node.id}
              initial={isStory ? { opacity: 0, scale: 0, rotate: -15, y: 20 } : { opacity: 0, scale: 0.5, y: -10 }}
              animate={isStory ? { opacity: 1, scale: 1, rotate: 0, y: 0 } : { opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0, rotate: 15 }}
              transition={isStory ? { type: "spring", bounce: 0.5, duration: 1 } : { duration: 0.4, ease: "easeOut" }}
              className="absolute flex flex-col items-center justify-center p-4 bg-transparent group"
              style={{ 
                  left: node.x, 
                  top: node.y,
                  width: '160px',
                  zIndex: 10 + index 
              }}
            >
              {/* Delete Button */}
              <button 
                  onClick={() => onDeleteNode(node.id)}
                  className="absolute top-2 right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity no-drag shadow-lg z-50 hover:bg-red-400"
                  aria-label="Deletar nó"
              >
                 <LucideIcons.X size={12} strokeWidth={3} />
              </button>

              <div 
                 className={`flex items-center justify-center transition-all ${
                     isStory 
                        ? (theme === 'dark' ? 'bg-black text-[#ffeca8] shadow-[0_0_40px_rgba(255,230,160,0.15)] rounded-[30%_70%_70%_30%/30%_30%_70%_70%]' : 'bg-white text-amber-600 shadow-[0_4px_20px_rgba(0,0,0,0.05)] rounded-[30%_70%_70%_30%/30%_30%_70%_70%]') 
                        : (theme === 'dark' ? 'bg-black text-white border-2 border-white/20 shadow-[4px_4px_0_rgba(255,255,255,0.1)] rounded-xl' : 'bg-white text-black border-2 border-black/20 shadow-[4px_4px_0_rgba(0,0,0,0.1)] rounded-xl')
                 } ${node.imageBase64 ? 'overflow-hidden p-0 border-0 ring-2 ring-white/10' : 'p-4 mb-3'}`}
                 style={{ width: node.imageBase64 ? '140px' : '82px', height: node.imageBase64 ? '140px' : '82px', marginBottom: node.imageBase64 ? '12px' : '0' }}
              >
                 {node.imageBase64 ? (
                      <img 
                          src={node.imageBase64} 
                          alt={node.label} 
                          className="w-full h-full object-cover" 
                      />
                 ) : (
                      <div 
                         className={`draw-anim-icon w-full h-full flex items-center justify-center [&>svg]:w-[80%] [&>svg]:h-[80%] ${isStory && theme === 'dark' ? '[&>svg]:drop-shadow-[0_0_8px_rgba(255,230,160,0.5)]' : ''}`}
                      >
                         <IconComponent size={40} strokeWidth={1.5} />
                      </div>
                 )}
              </div>
              <div 
                 className={`text-center tracking-widest font-semibold max-w-[140px] break-words uppercase ${
                     isStory 
                        ? (theme === 'dark' ? 'font-sans text-xs text-[#ffeca8]/90' : 'font-sans text-xs text-amber-700/90') 
                        : (theme === 'dark' ? 'font-mono text-[10px] text-white/70 bg-white/10 px-2 py-1' : 'font-mono text-[10px] text-black/70 bg-black/5 px-2 py-1')
                 }`}
              >
                {node.label}
              </div>
            </motion.div>
          );
        })}
        </AnimatePresence>
      </div>

      {/* Floating View Toolbar */}
      <div className={`absolute top-6 right-6 flex flex-col gap-3 backdrop-blur-md p-2 rounded-2xl border shadow-2xl z-50 no-drag pointer-events-auto ${theme === 'dark' ? 'bg-white/10 border-white/20' : 'bg-black/5 border-black/10'}`}>
         <button onClick={() => setScale(s => Math.min(3, s + 0.2))} className={`w-10 h-10 flex items-center justify-center rounded-xl transition-colors ${theme === 'dark' ? 'bg-white/5 hover:bg-white/20 text-white' : 'bg-black/5 hover:bg-black/10 text-black'}`} title="Zoom In (+)">
            <LucideIcons.ZoomIn size={18} />
         </button>
         <button onClick={() => setScale(s => Math.max(0.2, s - 0.2))} className={`w-10 h-10 flex items-center justify-center rounded-xl transition-colors ${theme === 'dark' ? 'bg-white/5 hover:bg-white/20 text-white' : 'bg-black/5 hover:bg-black/10 text-black'}`} title="Zoom Out (-)">
            <LucideIcons.ZoomOut size={18} />
         </button>
         <button onClick={() => { setScale(1); setPosition({x:0, y:0}) }} className={`w-10 h-10 flex items-center justify-center rounded-xl transition-colors ${theme === 'dark' ? 'bg-white/5 hover:bg-white/20 text-white' : 'bg-black/5 hover:bg-black/10 text-black'}`} title="Reset View">
            <LucideIcons.Maximize size={18} />
         </button>
         <div className={`w-full h-px my-1 ${theme === 'dark' ? 'bg-white/10' : 'bg-black/10'}`}></div>
         <button onClick={() => {
             if (texts.length > 0) setTexts(prev => prev.slice(0, -1));
             else if (strokes.length > 0) setStrokes(prev => prev.slice(0, -1));
             else onUndo();
         }} disabled={nodes.length === 0 && strokes.length === 0 && texts.length === 0} className={`w-10 h-10 flex items-center justify-center rounded-xl transition-colors disabled:opacity-30 ${theme === 'dark' ? 'bg-white/5 hover:bg-white/20 text-white disabled:hover:bg-white/5' : 'bg-black/5 hover:bg-black/10 text-black disabled:hover:bg-black/5'}`} title="Desfazer">
            <LucideIcons.Undo2 size={18} />
         </button>
      </div>

      {/* Drawing Toolbar */}
      <div className={`absolute left-6 top-1/2 -translate-y-1/2 flex gap-4 z-50 no-drag pointer-events-auto items-start`}>
          <div className={`flex flex-col gap-2 backdrop-blur-md p-2 rounded-2xl border shadow-2xl ${theme === 'dark' ? 'bg-white/10 border-white/20' : 'bg-black/5 border-black/10'}`}>
             <button 
                 onClick={() => setActiveTool('pan')} 
                 className={`w-12 h-12 flex items-center justify-center rounded-xl transition-colors ${activeTool === 'pan' ? (theme === 'dark' ? 'bg-white text-black' : 'bg-black text-white') : (theme === 'dark' ? 'bg-white/5 text-white hover:bg-white/20' : 'bg-black/5 text-black hover:bg-black/10')}`} 
                 title="Mover (Pan)"
             >
                <LucideIcons.Hand size={20} />
             </button>
             <button 
                 onClick={() => setActiveTool('pen')} 
                 className={`w-12 h-12 flex items-center justify-center rounded-xl transition-colors ${activeTool === 'pen' ? (theme === 'dark' ? 'bg-white text-black' : 'bg-black text-white') : (theme === 'dark' ? 'bg-white/5 text-white hover:bg-white/20' : 'bg-black/5 text-black hover:bg-black/10')}`} 
                 title="Caneta/Pincel Livre"
             >
                <LucideIcons.PenTool size={20} />
             </button>
             <button 
                 onClick={() => setActiveTool('arrow')} 
                 className={`w-12 h-12 flex items-center justify-center rounded-xl transition-colors ${activeTool === 'arrow' ? (theme === 'dark' ? 'bg-white text-black' : 'bg-black text-white') : (theme === 'dark' ? 'bg-white/5 text-white hover:bg-white/20' : 'bg-black/5 text-black hover:bg-black/10')}`} 
                 title="Desenhar Seta"
             >
                <LucideIcons.MoveUpRight size={20} />
             </button>
             <button 
                 onClick={() => setActiveTool('circle')} 
                 className={`w-12 h-12 flex items-center justify-center rounded-xl transition-colors ${activeTool === 'circle' ? (theme === 'dark' ? 'bg-white text-black' : 'bg-black text-white') : (theme === 'dark' ? 'bg-white/5 text-white hover:bg-white/20' : 'bg-black/5 text-black hover:bg-black/10')}`} 
                 title="Desenhar Círculo"
             >
                <LucideIcons.Circle size={20} />
             </button>
             <button 
                 onClick={() => setActiveTool('text')} 
                 className={`w-12 h-12 flex items-center justify-center rounded-xl transition-colors ${activeTool === 'text' ? (theme === 'dark' ? 'bg-white text-black' : 'bg-black text-white') : (theme === 'dark' ? 'bg-white/5 text-white hover:bg-white/20' : 'bg-black/5 text-black hover:bg-black/10')}`} 
                 title="Texto"
             >
                <LucideIcons.Type size={20} />
             </button>
             <button 
                 onClick={() => setActiveTool('eraser')} 
                 className={`w-12 h-12 flex items-center justify-center rounded-xl transition-colors ${activeTool === 'eraser' ? (theme === 'dark' ? 'bg-white text-black' : 'bg-black text-white') : (theme === 'dark' ? 'bg-white/5 text-white hover:bg-white/20' : 'bg-black/5 text-black hover:bg-black/10')}`} 
                 title="Borracha"
             >
                <LucideIcons.Eraser size={20} />
             </button>
             <div className={`w-full h-px my-1 ${theme === 'dark' ? 'bg-white/10' : 'bg-black/10'}`}></div>
             <button 
                 onClick={() => { setStrokes([]); setTexts([]); }} 
                 className={`w-12 h-12 flex items-center justify-center rounded-xl transition-colors ${theme === 'dark' ? 'bg-white/5 text-white hover:bg-red-500 hover:text-white' : 'bg-black/5 text-black hover:bg-red-500 hover:text-white'}`} 
                 title="Limpar Desenhos e Textos"
             >
                <LucideIcons.Trash2 size={20} />
             </button>
          </div>

          {/* Color Palette (only visible when drawing tools are selected) */}
          <AnimatePresence>
             {(activeTool === 'pen' || activeTool === 'arrow' || activeTool === 'circle') && (
                 <motion.div 
                     initial={{ opacity: 0, x: -10 }}
                     animate={{ opacity: 1, x: 0 }}
                     exit={{ opacity: 0, x: -10 }}
                     className={`flex flex-col gap-2 backdrop-blur-md p-2 rounded-2xl border shadow-2xl ${theme === 'dark' ? 'bg-white/10 border-white/20' : 'bg-black/5 border-black/10'}`}
                 >
                     {(['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#a855f7', theme === 'dark' ? '#ffffff' : '#000000'] as string[]).map(color => (
                         <button
                             key={color}
                             onClick={() => setCustomColor(color)}
                             className={`w-8 h-8 rounded-full shadow-inner transition-transform hover:scale-110 ${customColor === color || (!customColor && color === (theme === 'dark' ? '#ffffff' : '#000000')) ? 'ring-2 ring-offset-2' : ''} ${theme === 'dark' ? 'ring-white ring-offset-black' : 'ring-black ring-offset-[#f5f5f5]'}`}
                             style={{ backgroundColor: color }}
                             title="Escolher cor"
                         />
                     ))}
                 </motion.div>
             )}
          </AnimatePresence>
      </div>

      {/* Zoom Indicator */}
      <div className={`absolute bottom-6 right-6 text-[10px] font-mono tracking-widest pointer-events-none ${theme === 'dark' ? 'text-white/40' : 'text-black/40'}`}>
         ZOOM: {Math.round(scale * 100)}%
      </div>
    </div>
  );
}
