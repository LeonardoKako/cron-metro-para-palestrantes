'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  UserPlus, 
  ChevronUp, 
  ChevronDown, 
  Trash2, 
  Volume2, 
  VolumeX, 
  Maximize2, 
  Minimize2, 
  Plus, 
  Minus, 
  Clock, 
  User, 
  AlertTriangle, 
  Layers, 
  FileText, 
  X, 
  Tv, 
  Check, 
  PlayCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface Speaker {
  id: string;
  name: string;
  topic: string;
  initialSeconds: number;
  remainingSeconds: number;
  isCompleted: boolean;
}

// Web Audio API custom pleasant chime
const playAudioAlert = (type: 'ended' | 'warning' | 'click' | 'double_beep') => {
  if (typeof window === 'undefined') return;
  try {
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    if (type === 'click') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, audioCtx.currentTime);
      gainNode.gain.setValueAtTime(0.05, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.08);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.1);
    } else if (type === 'warning') {
      // Elegant warning beep
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, audioCtx.currentTime); // Note A5
      gainNode.gain.setValueAtTime(0.15, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.25);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.3);
    } else if (type === 'ended') {
      // Pleasant triad chord
      const now = audioCtx.currentTime;
      const osc2 = audioCtx.createOscillator();
      const osc3 = audioCtx.createOscillator();
      const gainNode2 = audioCtx.createGain();
      const gainNode3 = audioCtx.createGain();

      osc2.connect(gainNode2);
      gainNode2.connect(audioCtx.destination);
      osc3.connect(gainNode3);
      gainNode3.connect(audioCtx.destination);

      osc.type = 'triangle';
      osc2.type = 'triangle';
      osc3.type = 'triangle';

      osc.frequency.setValueAtTime(523.25, now); // C5
      osc2.frequency.setValueAtTime(659.25, now); // E5
      osc3.frequency.setValueAtTime(783.99, now); // G5

      gainNode.gain.setValueAtTime(0.1, now);
      gainNode2.gain.setValueAtTime(0.1, now);
      gainNode3.gain.setValueAtTime(0.1, now);

      gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
      gainNode2.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
      gainNode3.gain.exponentialRampToValueAtTime(0.001, now + 0.8);

      osc.start();
      osc2.start();
      osc3.start();

      osc.stop(now + 0.85);
      osc2.stop(now + 0.85);
      osc3.stop(now + 0.85);
    } else if (type === 'double_beep') {
      // Urgent double beep for overtime
      const now = audioCtx.currentTime;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1000, now);
      gainNode.gain.setValueAtTime(0.15, now);
      gainNode.gain.setValueAtTime(0.001, now + 0.15);
      
      const osc2 = audioCtx.createOscillator();
      const gainNode2 = audioCtx.createGain();
      osc2.connect(gainNode2);
      gainNode2.connect(audioCtx.destination);
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(1000, now + 0.25);
      gainNode2.gain.setValueAtTime(0.15, now + 0.25);
      gainNode2.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

      osc.start();
      osc2.start();
      osc.stop(now + 0.2);
      osc2.stop(now + 0.5);
    }
  } catch (err) {
    console.error('Audio synthesis failed', err);
  }
};

const DEFAULT_SPEAKERS: Speaker[] = [
  {
    id: 'sp-1',
    name: 'Dra. Amanda Oliveira',
    topic: 'Inteligência Artificial Aplicada ao Dia a Dia',
    initialSeconds: 900, // 15 min
    remainingSeconds: 900,
    isCompleted: false,
  },
  {
    id: 'sp-2',
    name: 'Prof. Marcos Souza',
    topic: 'Metodologias Ativas de Ensino',
    initialSeconds: 1200, // 20 min
    remainingSeconds: 1200,
    isCompleted: false,
  },
  {
    id: 'sp-3',
    name: 'Beatriz Vasconcelos',
    topic: 'Design de Experiência e Inclusão Digital',
    initialSeconds: 600, // 10 min
    remainingSeconds: 600,
    isCompleted: false,
  }
];

export default function Home() {
  const [mounted, setMounted] = useState(false);
  const [speakers, setSpeakers] = useState<Speaker[]>([]);
  const [activeSpeakerId, setActiveSpeakerId] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [audioEnabled, setAudioEnabled] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  
  // Real-time clock state for organizer references
  const [currentTime, setCurrentTime] = useState<Date>(new Date());

  // Input states for new speaker
  const [inputName, setInputName] = useState('');
  const [inputTopic, setInputTopic] = useState('');
  const [inputMinutes, setInputMinutes] = useState('15');
  const [inputSeconds, setInputSeconds] = useState('00');

  // Input states for direct custom timer (quick start timer)
  const [quickMinutes, setQuickMinutes] = useState('10');
  const [quickSeconds, setQuickSeconds] = useState('00');
  const [isQuickTimerActive, setIsQuickTimerActive] = useState(false);
  const [quickRemainingSeconds, setQuickRemainingSeconds] = useState(600);
  const [quickInitialSeconds, setQuickInitialSeconds] = useState(600);

  // Sound play guard to prevent spamming audio cues
  const lastAudioTriggeredRef = useRef<number | null>(null);

  // Initialize and load from local storage
  useEffect(() => {
    const savedSpeakers = localStorage.getItem('speaker_timer_speakers');
    const savedActiveId = localStorage.getItem('speaker_timer_active_id');
    const savedAudio = localStorage.getItem('speaker_timer_audio');
    
    setTimeout(() => {
      if (savedSpeakers) {
        try {
          setSpeakers(JSON.parse(savedSpeakers));
        } catch (e) {
          setSpeakers(DEFAULT_SPEAKERS);
        }
      } else {
        setSpeakers(DEFAULT_SPEAKERS);
      }

      if (savedActiveId && savedActiveId !== 'null') {
        setActiveSpeakerId(savedActiveId);
      }
      
      if (savedAudio !== null) {
        setAudioEnabled(savedAudio === 'true');
      }

      setMounted(true);
    }, 0);
  }, []);

  // Sync to local storage
  useEffect(() => {
    if (!mounted) return;
    localStorage.setItem('speaker_timer_speakers', JSON.stringify(speakers));
  }, [speakers, mounted]);

  useEffect(() => {
    if (!mounted) return;
    localStorage.setItem('speaker_timer_active_id', String(activeSpeakerId));
  }, [activeSpeakerId, mounted]);

  useEffect(() => {
    if (!mounted) return;
    localStorage.setItem('speaker_timer_audio', String(audioEnabled));
  }, [audioEnabled, mounted]);

  // Handle ticking Clock
  useEffect(() => {
    const clockTimer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(clockTimer);
  }, []);

  // Handle active countdown timer
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;

    if (isRunning) {
      interval = setInterval(() => {
        if (isQuickTimerActive) {
          setQuickRemainingSeconds((prev) => {
            const nextVal = prev - 1;
            // Chime when exactly reaching 0
            if (nextVal === 0 && audioEnabled) {
              playAudioAlert('ended');
            }
            // Warning chimes during overtime (every 30 seconds below 0)
            if (nextVal < 0 && nextVal % 30 === 0 && audioEnabled) {
              playAudioAlert('double_beep');
            }
            // Simple subtle warning tap when passing the 1-minute threshold
            if (nextVal === 60 && audioEnabled) {
              playAudioAlert('warning');
            }
            // Simple warning at 10 seconds
            if (nextVal === 10 && audioEnabled) {
              playAudioAlert('warning');
            }
            return nextVal;
          });
        } else if (activeSpeakerId !== null) {
          setSpeakers((prevSpeakers) => {
            return prevSpeakers.map((sp) => {
              if (sp.id === activeSpeakerId) {
                const nextVal = sp.remainingSeconds - 1;

                // Chime when exactly reaching 0
                if (nextVal === 0 && audioEnabled && lastAudioTriggeredRef.current !== 0) {
                  playAudioAlert('ended');
                  lastAudioTriggeredRef.current = 0;
                }
                // Warning sound at 1 minute (60 seconds)
                if (nextVal === 60 && audioEnabled && lastAudioTriggeredRef.current !== 60) {
                  playAudioAlert('warning');
                  lastAudioTriggeredRef.current = 60;
                }
                // Warning sound at 10 seconds
                if (nextVal === 10 && audioEnabled && lastAudioTriggeredRef.current !== 10) {
                  playAudioAlert('warning');
                  lastAudioTriggeredRef.current = 10;
                }
                // Alert audio during severe overtime (every 30 seconds into negative)
                if (nextVal < 0 && nextVal % 30 === 0 && audioEnabled) {
                  playAudioAlert('double_beep');
                }

                return {
                  ...sp,
                  remainingSeconds: nextVal
                };
              }
              return sp;
            });
          });
        }
      }, 1000);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRunning, activeSpeakerId, isQuickTimerActive, audioEnabled]);

  // Fullscreen support utilizing browser API if triggered
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const triggerBrowserFullscreen = async () => {
    try {
      const element = document.documentElement;
      if (!document.fullscreenElement) {
        await element.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch (err) {
      // Fallback if browser blocks or in an iframe environment
      setIsFullscreen(!isFullscreen);
    }
  };

  // Keyboard shortcut Esc to exit full screen overlay
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen]);

  // Current active speaker helper
  const activeSpeaker = useMemo(() => {
    if (isQuickTimerActive) {
      return {
        id: 'quick-start',
        name: 'Palestrante Rápido',
        topic: 'Cronômetro Direto e Avulso',
        initialSeconds: quickInitialSeconds,
        remainingSeconds: quickRemainingSeconds,
        isCompleted: false
      };
    }
    return speakers.find(s => s.id === activeSpeakerId) || null;
  }, [speakers, activeSpeakerId, isQuickTimerActive, quickRemainingSeconds, quickInitialSeconds]);

  // Time formatting helper
  const formatTime = (totalSeconds: number): { sign: string; h: string; m: string; s: string; formatted: string } => {
    const isNegative = totalSeconds < 0;
    const absSeconds = Math.abs(totalSeconds);
    
    const h = Math.floor(absSeconds / 3600);
    const m = Math.floor((absSeconds % 3600) / 60);
    const s = absSeconds % 60;

    const pad = (num: number) => String(num).padStart(2, '0');
    
    let formatted = '';
    if (h > 0) {
      formatted = `${isNegative ? '-' : ''}${pad(h)}:${pad(m)}:${pad(s)}`;
    } else {
      formatted = `${isNegative ? '-' : ''}${pad(m)}:${pad(s)}`;
    }

    return {
      sign: isNegative ? '-' : '',
      h: pad(h),
      m: pad(m),
      s: pad(s),
      formatted
    };
  };

  // Calculate stats for organizer summary card
  const stats = useMemo(() => {
    const totalCount = speakers.length;
    const totalDurationSeconds = speakers.reduce((acc, curr) => acc + curr.initialSeconds, 0);
    const totalRemainingSeconds = speakers.reduce((acc, curr) => acc + Math.max(0, curr.remainingSeconds), 0);
    
    return {
      totalCount,
      totalDurationFormatted: formatTime(totalDurationSeconds).formatted,
      totalRemainingFormatted: formatTime(totalRemainingSeconds).formatted,
    };
  }, [speakers]);

  // Play audio alarm on test click
  const testAlarm = () => {
    playAudioAlert('ended');
  };

  // Handler: Add new speaker
  const handleAddSpeaker = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputName.trim()) return;

    const mins = parseInt(inputMinutes, 10) || 0;
    const secs = parseInt(inputSeconds, 10) || 0;
    const totalSeconds = (mins * 60) + secs;

    if (totalSeconds <= 0) return;

    const newSpeaker: Speaker = {
      id: `sp-${Date.now()}`,
      name: inputName.trim(),
      topic: inputTopic.trim() || 'Apresentação Geral',
      initialSeconds: totalSeconds,
      remainingSeconds: totalSeconds,
      isCompleted: false,
    };

    setSpeakers((prev) => [...prev, newSpeaker]);
    
    // Auto active if none active
    if (!activeSpeakerId && !isQuickTimerActive) {
      setActiveSpeakerId(newSpeaker.id);
    }

    // Reset input fields
    setInputName('');
    setInputTopic('');
    if (audioEnabled) playAudioAlert('click');
  };

  // Preset button action helper for form creation
  const applyPreset = (minutes: number) => {
    setInputMinutes(String(minutes));
    setInputSeconds('00');
    if (audioEnabled) playAudioAlert('click');
  };

  // Select speaker from queue
  const selectSpeaker = (id: string) => {
    setIsRunning(false);
    setIsQuickTimerActive(false);
    setActiveSpeakerId(id);
    if (audioEnabled) playAudioAlert('click');
  };

  // Start standalone quick timer instantly (without registry)
  const startQuickTimer = () => {
    const mins = parseInt(quickMinutes, 10) || 0;
    const secs = parseInt(quickSeconds, 10) || 0;
    const totalSeconds = (mins * 60) + secs;

    if (totalSeconds <= 0) return;

    setIsRunning(false);
    setActiveSpeakerId(null);
    setQuickInitialSeconds(totalSeconds);
    setQuickRemainingSeconds(totalSeconds);
    setIsQuickTimerActive(true);
    
    // Trigger run instantly
    setTimeout(() => {
      setIsRunning(true);
    }, 100);

    if (audioEnabled) playAudioAlert('click');
  };

  // Controls
  const togglePlay = () => {
    if (!activeSpeaker) return;
    setIsRunning(!isRunning);
    if (audioEnabled) playAudioAlert('click');
  };

  const resetCurrentTimer = () => {
    setIsRunning(false);
    if (isQuickTimerActive) {
      setQuickRemainingSeconds(quickInitialSeconds);
    } else if (activeSpeakerId) {
      setSpeakers((prev) => 
        prev.map((sp) => {
          if (sp.id === activeSpeakerId) {
            return { ...sp, remainingSeconds: sp.initialSeconds, isCompleted: false };
          }
          return sp;
        })
      );
    }
    lastAudioTriggeredRef.current = null;
    if (audioEnabled) playAudioAlert('click');
  };

  // Fast adjust buttons (+/- mins)
  const adjustTime = (secDelta: number) => {
    if (!activeSpeaker) return;

    if (isQuickTimerActive) {
      setQuickRemainingSeconds(prev => prev + secDelta);
    } else if (activeSpeakerId) {
      setSpeakers(prev => 
        prev.map(sp => {
          if (sp.id === activeSpeakerId) {
            return {
              ...sp,
              remainingSeconds: sp.remainingSeconds + secDelta
            };
          }
          return sp;
        })
      );
    }
    if (audioEnabled) playAudioAlert('click');
  };

  // Complete speaker and move forward
  const completeSpeaker = (id: string) => {
    setSpeakers(prev => 
      prev.map(sp => {
        if (sp.id === id) {
          return { ...sp, isCompleted: true };
        }
        return sp;
      })
    );

    // If completed was current, pause and look for next speaker
    if (id === activeSpeakerId) {
      setIsRunning(false);
      const currentIndex = speakers.findIndex(s => s.id === id);
      const nextSpeaker = speakers.slice(currentIndex + 1).find(s => !s.isCompleted);
      
      if (nextSpeaker) {
        setActiveSpeakerId(nextSpeaker.id);
      } else {
        // No remaining standard speakers, unset active
        setActiveSpeakerId(null);
      }
    }
    if (audioEnabled) playAudioAlert('click');
  };

  // Mark speaker incomplete
  const uncompleteSpeaker = (id: string) => {
    setSpeakers(prev => 
      prev.map(sp => {
        if (sp.id === id) {
          return { ...sp, isCompleted: false };
        }
        return sp;
      })
    );
    if (audioEnabled) playAudioAlert('click');
  };

  // Delete speaker from queue
  const deleteSpeaker = (id: string) => {
    if (activeSpeakerId === id) {
      setIsRunning(false);
      setActiveSpeakerId(null);
    }
    setSpeakers(prev => prev.filter(sp => sp.id !== id));
    if (audioEnabled) playAudioAlert('click');
  };

  // Queue sorting: Move Up / Down
  const moveSpeaker = (index: number, direction: 'up' | 'down') => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === speakers.length - 1) return;

    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    const listCopy = [...speakers];
    const temp = listCopy[index];
    listCopy[index] = listCopy[targetIndex];
    listCopy[targetIndex] = temp;

    setSpeakers(listCopy);
    if (audioEnabled) playAudioAlert('click');
  };

  // Clear entire agenda database
  const clearAgenda = () => {
    if (window.confirm('Deseja realmente limpar toda a lista de palestrantes?')) {
      setIsRunning(false);
      setIsQuickTimerActive(false);
      setActiveSpeakerId(null);
      setSpeakers([]);
      if (audioEnabled) playAudioAlert('click');
    }
  };

  if (!mounted) {
    return (
      <div className="min-h-screen bg-[#0A0B0D] flex flex-col items-center justify-center p-6 text-slate-400 font-sans" id="app-loader">
        <Clock className="w-12 h-12 animate-spin text-amber-500 mb-4" />
        <p className="text-sm font-semibold tracking-wider uppercase text-slate-400">Carregando cronômetro para palestrantes...</p>
      </div>
    );
  }

  // Active state styling analysis (Green -> Amber Warning -> Crimson Alarm -> Pulsing Overtime)
  let stateTheme = {
    bg: 'bg-[#111318]',
    border: 'border-white/10',
    indicator: 'bg-emerald-500',
    text: 'text-slate-300',
    timerText: 'text-white drop-shadow-[0_0_35px_rgba(255,255,255,0.15)]',
    badge: 'bg-white/5 text-slate-300 border-white/10',
    badgeText: 'Fila de Evento',
    progress: 'bg-amber-500',
    glow: 'shadow-sm shadow-black/40'
  };

  if (activeSpeaker) {
    const remains = activeSpeaker.remainingSeconds;
    const initial = activeSpeaker.initialSeconds;
    const ratio = remains / initial;

    if (remains < 0) {
      // Overtime Crimson
      stateTheme = {
        bg: 'bg-[#1F1113] border-red-500/40 shadow-lg shadow-red-500/5',
        border: 'border-red-500/30',
        indicator: 'bg-red-500 animate-pulse',
        text: 'text-red-200',
        timerText: 'text-red-500 font-bold drop-shadow-[0_0_35px_rgba(239,68,68,0.2)] animate-timer-alert',
        badge: 'bg-red-500/20 text-red-400 border-red-500/30 animate-pulse',
        badgeText: 'TEMPO EXCEDIDO!',
        progress: 'bg-red-500',
        glow: 'shadow-red-500/10 ring-4 ring-red-500/5'
      };
    } else if (remains <= 30) {
      // Urgent Red Clock
      stateTheme = {
        bg: 'bg-[#1F1811] border-rose-500/40 shadow-md',
        border: 'border-rose-500/40',
        indicator: 'bg-rose-500 animate-ping',
        text: 'text-rose-200',
        timerText: 'text-rose-500 font-bold drop-shadow-[0_0_35px_rgba(244,63,94,0.25)]',
        badge: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
        badgeText: 'FIM DA PALESTRA IMINENTE',
        progress: 'bg-rose-500',
        glow: 'shadow-rose-500/5 ring-2 ring-rose-500/5'
      };
    } else if (remains <= 120) {
      // Warning Amber (< 2 mins)
      stateTheme = {
        bg: 'bg-[#1A1611]/80 border-amber-500/30',
        border: 'border-amber-500/30',
        indicator: 'bg-amber-500 animate-pulse',
        text: 'text-amber-200',
        timerText: 'text-amber-500 font-semibold drop-shadow-[0_0_35px_rgba(245,158,11,0.2)]',
        badge: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
        badgeText: 'Avisos finais (Menos de 2 minutos)',
        progress: 'bg-amber-500',
        glow: 'shadow-amber-500/10'
      };
    } else {
      // Normal Happy Amber Active Timer
      stateTheme = {
        bg: 'bg-[#111318] border-white/10',
        border: 'border-white/10',
        indicator: 'bg-emerald-500',
        text: 'text-slate-400',
        timerText: 'text-amber-400 drop-shadow-[0_0_35px_rgba(245,158,11,0.2)]',
        badge: 'bg-amber-500/10 text-amber-500 border-amber-500/20',
        badgeText: 'Palestra em Andamento',
        progress: 'bg-amber-500',
        glow: 'shadow-md shadow-black/30'
      };
    }
  }

  // Progress Bar Width Calculation
  const progressPercent = activeSpeaker 
    ? activeSpeaker.remainingSeconds < 0 
      ? 100 
      : Math.min(100, Math.max(0, (1 - activeSpeaker.remainingSeconds / activeSpeaker.initialSeconds) * 100))
    : 0;

  return (
    <div className="min-h-screen bg-[#0A0B0D] text-slate-100 flex flex-col relative overflow-x-hidden pb-12" id="root-layout">
      
      {/* Top Header Section with Real clock & indicators */}
      <header className="border-b border-white/10 bg-[#111318]/90 backdrop-blur-md sticky top-0 z-30 px-6 py-4" id="header-bar">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 flex items-center justify-center text-black shadow-md" id="header-logo">
              <Clock className="w-5.5 h-5.5 animate-pulse-slow text-black" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white leading-tight">Cronômetro para Palestrantes</h1>
              <p className="text-xs text-slate-400">Temporizador inteligente e intuitivo para controle de eventos</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            
            {/* Live digital clock */}
            <div className="bg-white/5 border border-white/10 rounded-xl px-4 py-1.5 flex items-center gap-2" id="realtime-clock">
              <Clock className="w-4 h-4 text-amber-500" />
              <span className="text-xs font-semibold text-slate-400 select-none">Hora do Evento:</span>
              <span className="font-mono text-sm font-bold text-slate-100">
                {currentTime.toLocaleTimeString('pt-BR')}
              </span>
            </div>

            {/* Total Schedule Summary Status */}
            <div className="hidden sm:flex bg-white/5 border border-white/10 rounded-xl px-4 py-1.5 items-center gap-2" id="summary-badge">
              <Layers className="w-4 h-4 text-amber-500" />
              <span className="text-xs text-slate-400 font-semibold">Total:</span>
              <span className="text-xs font-bold text-slate-100">
                {stats.totalCount} {stats.totalCount === 1 ? 'palestrante' : 'palestrantes'} | {stats.totalDurationFormatted}
              </span>
            </div>

            {/* Audio Toggle button */}
            <button
              onClick={() => {
                setAudioEnabled(!audioEnabled);
                playAudioAlert('click');
              }}
              className={`p-2.5 rounded-xl border transition-all ${
                audioEnabled 
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-500 hover:bg-amber-500/20' 
                  : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10'
              }`}
              title={audioEnabled ? 'Sinal sonoro ativo. Clique para desativar' : 'Sinal sonoro desativado. Clique para ativar'}
              id="audio-toggle-btn"
            >
              {audioEnabled ? <Volume2 className="w-4.5 h-4.5" /> : <VolumeX className="w-4.5 h-4.5" />}
            </button>

            {/* General Alarm test */}
            <button
              onClick={testAlarm}
              className="text-xs bg-white/5 hover:bg-white/10 text-slate-300 font-medium px-3.5 py-2.5 rounded-xl border border-white/10 transition-all"
              title="Testar sinalizador acústico nos alto-falantes"
              id="alarm-test-btn"
            >
              Testar Som
            </button>

          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-8" id="main-content-layout">
        
        {/* Empty status warning banner: if no speakers scheduled */}
        {speakers.length === 0 && !isQuickTimerActive && (
          <div className="mb-8 p-4 rounded-xl border border-amber-500/20 bg-amber-500/5 flex flex-col md:flex-row md:items-center justify-between gap-3" id="empty-warning">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
              <div>
                <span className="text-sm font-semibold text-amber-400">Agenda vazia!</span>
                <p className="text-xs text-slate-400">A fila de palestrantes está vazia. Adicione os palestrantes e seus respectivos tempos no painel lateral ou inicie um cronômetro avulso.</p>
              </div>
            </div>
            <button
              onClick={() => {
                setSpeakers(DEFAULT_SPEAKERS);
                if (DEFAULT_SPEAKERS.length > 0) {
                  setActiveSpeakerId(DEFAULT_SPEAKERS[0].id);
                }
              }}
              className="text-xs font-semibold px-4 py-2 bg-amber-500 hover:bg-amber-600 text-black font-bold rounded-lg self-start md:self-center transition-all shadow-sm"
              id="load-demo-btn"
            >
              Carregar Palestrantes de Teste
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8" id="dashboard-grid">
          
          {/* LEFT AREA: Currently Running Target Panel (7/12 Cols) */}
          <div className="lg:col-span-7 flex flex-col gap-6" id="left-column">
            
            {/* Massive Active Clock Panel */}
            <div className={`p-6 sm:p-8 rounded-3xl border transition-all ${stateTheme.bg} ${stateTheme.border} ${stateTheme.glow}`} id="active-timer-card">
              
              <div className="flex items-center justify-between border-b border-white/5 pb-5 mb-6" id="timer-card-title">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Palestrante em Painel</span>
                
                {activeSpeaker ? (
                  <span className={`text-xs px-2.5 py-1 rounded-full border font-medium ${stateTheme.badge}`} id="timer-state-badge">
                    {stateTheme.badgeText}
                  </span>
                ) : (
                  <span className="text-xs px-2.5 py-1 rounded-full bg-white/5 text-slate-450 border border-white/10" id="timer-state-badge-idle">
                    Aguardando Palestrante
                  </span>
                )}
              </div>

              {activeSpeaker ? (
                <div className="flex flex-col items-center text-center" id="active-speaker-presenter">
                  
                  {/* Speaker Details */}
                  <div className="mb-4 flex flex-col items-center text-center" id="presenter-meta">
                    <h2 className="text-xl sm:text-2xl font-bold text-slate-300 mb-2.5 flex items-center justify-center gap-2">
                      <User className="w-5 h-5 text-slate-400" />
                      {activeSpeaker.name}
                    </h2>
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 font-bold text-sm sm:text-base shadow-[0_0_15px_rgba(245,158,11,0.05)]" id="presenter-meta-topic">
                      <FileText className="w-4 h-4 text-amber-500/80" />
                      <span>{activeSpeaker.topic}</span>
                    </div>
                  </div>

                  {/* Gigantic Tabular Digital Clock display */}
                  <div className="relative py-4 pr-1 mb-2 select-none" id="massive-digits-display">
                    {/* Background glow to emulate projector screen premium looks */}
                    <div className="absolute -inset-10 bg-amber-500/5 blur-[100px] rounded-full pointer-events-none"></div>
                    
                    <span className={`font-mono text-7xl sm:text-8xl md:text-9xl tracking-tight leading-none ${stateTheme.timerText}`}>
                      {formatTime(activeSpeaker.remainingSeconds).formatted}
                    </span>
                    
                    {/* Visual Overtime flashing indicator */}
                    {activeSpeaker.remainingSeconds < 0 && (
                      <span className="absolute -top-1.5 -right-3 flex h-3.5 w-3.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-405 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-red-650"></span>
                      </span>
                    )}
                  </div>

                  {/* Horizontal Linear Progress Bar */}
                  <div className="w-full bg-white/5 h-1.5 rounded-full overflow-hidden mb-6 border border-white/5" id="progress-container">
                    <motion.div 
                      className={`h-full ${stateTheme.progress}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${progressPercent}%` }}
                      transition={{ duration: 0.5, ease: 'easeOut' }}
                      id="progress-bar-fill"
                    />
                  </div>

                  {/* Quick micro adjustment modifier layout */}
                  <div className="flex flex-wrap items-center justify-center gap-2 mb-6" id="quick-add-minutes-toolbar">
                    <span className="text-xs text-slate-450 font-semibold mr-1">Ajustar tempo rápido:</span>
                    <button
                      onClick={() => adjustTime(-60)}
                      disabled={isQuickTimerActive ? quickRemainingSeconds <= 60 : activeSpeaker.remainingSeconds <= 60 && activeSpeaker.remainingSeconds >= 0}
                      className="px-3 py-1.5 bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-bold rounded-lg border border-white/10 flex items-center gap-1 transition-all disabled:opacity-40 disabled:pointer-events-none"
                      title="Remover 1 Minuto"
                      id="sub-1-min"
                    >
                      <Minus className="w-3.5 h-3.5 text-slate-400" />
                      1m
                    </button>
                    <button
                      onClick={() => adjustTime(-300)}
                      disabled={isQuickTimerActive ? quickRemainingSeconds <= 300 : activeSpeaker.remainingSeconds <= 300 && activeSpeaker.remainingSeconds >= 0}
                      className="px-3 py-1.5 bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-bold rounded-lg border border-white/10 flex items-center gap-1 transition-all disabled:opacity-40 disabled:pointer-events-none"
                      title="Remover 5 Minutos"
                      id="sub-5-min"
                    >
                      <Minus className="w-3.5 h-3.5 text-slate-400" />
                      5m
                    </button>
                    <button
                      onClick={() => adjustTime(60)}
                      className="px-3 py-1.5 bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-bold rounded-lg border border-white/10 flex items-center gap-1 transition-all"
                      title="Adicionar 1 Minuto"
                      id="add-1-min"
                    >
                      <Plus className="w-3.5 h-3.5 text-slate-400" />
                      1m
                    </button>
                    <button
                      onClick={() => adjustTime(300)}
                      className="px-3 py-1.5 bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-bold rounded-lg border border-white/10 flex items-center gap-1 transition-all"
                      title="Adicionar 5 Minutos"
                      id="add-5-min"
                    >
                      <Plus className="w-3.5 h-3.5 text-slate-400" />
                      5m
                    </button>
                  </div>

                  {/* Primary Controller Actions row */}
                  <div className="flex flex-wrap items-center justify-center gap-4 border-t border-white/5 pt-6 w-full" id="timer-controls-buttons-bar">
                    
                    {/* Play / Pause button */}
                    <button
                      onClick={togglePlay}
                      className={`flex items-center gap-2 px-6 py-3.5 rounded-2xl font-bold transition-all shadow-md ${
                        isRunning 
                          ? 'bg-amber-600 hover:bg-amber-700 text-white' 
                          : 'bg-amber-500 hover:bg-amber-600 text-black shadow-[0_0_40px_rgba(245,158,11,0.25)]'
                      }`}
                      id="play-pause-btn"
                    >
                      {isRunning ? (
                        <>
                          <Pause className="w-5.5 h-5.5 text-white" />
                          <span>Pausar Cronômetro</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-5.5 h-5.5 text-black fill-current" />
                          <span>Iniciar Tempo</span>
                        </>
                      )}
                    </button>

                    {/* Reset State */}
                    <button
                      onClick={resetCurrentTimer}
                      className="flex items-center gap-2 px-5 py-3.5 bg-white/5 hover:bg-white/10 active:scale-95 text-slate-200 font-bold rounded-2xl border border-white/10 transition-all"
                      title="Reiniciar cronômetro para o tempo original"
                      id="reset-btn"
                    >
                      <RotateCcw className="w-4.5 h-4.5 text-slate-400" />
                      <span>Reiniciar</span>
                    </button>

                    {/* Exit Quick mode directly if in quick-start */}
                    {isQuickTimerActive && (
                      <button
                        onClick={() => {
                          setIsRunning(false);
                          setIsQuickTimerActive(false);
                          if (speakers.length > 0) {
                            setActiveSpeakerId(speakers[0].id);
                          }
                          if (audioEnabled) playAudioAlert('click');
                        }}
                        className="flex items-center gap-2 px-5 py-3.5 bg-white/5 hover:bg-red-500/10 hover:text-red-400 text-slate-400 font-bold rounded-2xl border border-white/10 transition-all"
                        title="Fechar temporizador avulso e voltar à fila"
                        id="abort-quick-btn"
                      >
                        <X className="w-4.5 h-4.5" />
                        <span>Fechar Avulso</span>
                      </button>
                    )}

                    {/* Direct Projection / Fullscreen mode casting trigger */}
                    <button
                      onClick={triggerBrowserFullscreen}
                      className="flex items-center gap-2 px-5 py-3.5 bg-white/10 hover:bg-white/20 active:scale-95 text-white font-bold rounded-2xl border border-white/15 transition-all"
                      title="Projetar o cronômetro em tela cheia na TV de retorno"
                      id="projection-trigger-btn"
                    >
                      <Tv className="w-4.5 h-4.5 text-slate-300" />
                      <span>Modo Projeção (Tela Inteira)</span>
                    </button>

                  </div>

                </div>
              ) : (
                
                // NO ACTIVE SPEAKER IDLE CANVAS
                <div className="flex flex-col items-center justify-center py-12 px-6 text-center" id="idle-timer-canvas">
                  <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-amber-500 mb-4 animate-pulse-slow" id="idle-badge">
                    <Clock className="w-8 h-8" />
                  </div>
                  <h3 className="text-lg font-bold text-white mb-1">Nenhum palestrante ativo</h3>
                  <p className="text-sm text-slate-400 max-w-sm mb-6 font-medium">
                    Selecione um palestrante da fila abaixo ou utilize o cronômetro direto de início rápido para cronometrar imediatamente sem agendar.
                  </p>

                  <div className="flex flex-col sm:flex-row items-center gap-3 w-full max-w-md justify-center" id="idle-actions">
                    {speakers.length > 0 && (
                      <button
                        onClick={() => {
                          // Find first uncompleted or first overall
                          const nextOne = speakers.find(s => !s.isCompleted) || speakers[0];
                          selectSpeaker(nextOne.id);
                        }}
                        className="w-full sm:w-auto px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-black font-bold rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
                        id="start-queue-seq"
                      >
                        <PlayCircle className="w-4.5 h-4.5 text-black" />
                        Ativar Fila de Palestras
                      </button>
                    )}
                    
                    <a 
                      href="#quick-start-panel" 
                      className="w-full sm:w-auto px-5 py-2.5 bg-white/5 hover:bg-white/10 text-slate-300 font-bold rounded-xl border border-white/10 transition-all text-center block text-sm"
                      id="scroll-to-quick-btn"
                    >
                      Usar Temporizador Avulso
                    </a>
                  </div>

                </div>
              )}

            </div>

            {/* QUICK START INSTANT COUNTER COMPONENT */}
            <div className="p-6 rounded-3xl border border-white/10 bg-[#111318]" id="quick-start-panel">
              <div className="flex items-center gap-2 border-b border-white/5 pb-4 mb-4" id="quick-start-header">
                <Clock className="w-5 h-5 text-amber-500 animate-pulse-slow" />
                <div>
                  <h3 className="font-bold text-white text-sm">Cronômetro Avulso (Início Rápido)</h3>
                  <p className="text-xs text-slate-400">Inicie um cronômetro na hora sem precisar cadastrar um palestrante</p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-end gap-3" id="quick-timer-form-row">
                
                <div className="flex-1 w-full" id="quick-duration-inputs">
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">
                    Definir Duração do Temporizador:
                  </label>
                  <div className="flex items-center gap-2" id="quick-number-box">
                    <div className="flex-1">
                      <div className="relative">
                        <input
                          type="number"
                          min="0"
                          max="180"
                          value={quickMinutes}
                          onChange={(e) => setQuickMinutes(e.target.value)}
                          className="w-full pl-3 pr-10 py-2 bg-[#0D0F14] border border-white/10 text-white rounded-xl focus:outline-none focus:border-amber-500/50 font-mono text-center font-bold"
                          placeholder="00"
                          id="quick-mins-input"
                        />
                        <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[10px] uppercase font-bold text-slate-400">min</span>
                      </div>
                    </div>
                    
                    <span className="text-slate-550 font-bold font-mono">:</span>

                    <div className="flex-1">
                      <div className="relative">
                        <input
                          type="number"
                          min="0"
                          max="59"
                          value={quickSeconds}
                          onChange={(e) => setQuickSeconds(e.target.value)}
                          className="w-full pl-3 pr-10 py-2 bg-[#0D0F14] border border-white/10 text-white rounded-xl focus:outline-none focus:border-amber-500/50 font-mono text-center font-bold"
                          placeholder="00"
                          id="quick-secs-input"
                        />
                        <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[10px] uppercase font-bold text-slate-400">seg</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 justify-start py-0.5" id="quick-presets">
                  <button
                    onClick={() => { setQuickMinutes('5'); setQuickSeconds('00'); if (audioEnabled) playAudioAlert('click'); }}
                    className="px-2.5 py-1.5 text-xs bg-white/5 border border-white/10 font-semibold text-slate-300 rounded-lg hover:bg-white/10 hover:text-white transition-all"
                    id="preset-q-5"
                  >
                    5 min
                  </button>
                  <button
                    onClick={() => { setQuickMinutes('10'); setQuickSeconds('00'); if (audioEnabled) playAudioAlert('click'); }}
                    className="px-2.5 py-1.5 text-xs bg-white/5 border border-white/10 font-semibold text-slate-300 rounded-lg hover:bg-white/10 hover:text-white transition-all"
                    id="preset-q-10"
                  >
                    10 min
                  </button>
                  <button
                    onClick={() => { setQuickMinutes('15'); setQuickSeconds('00'); if (audioEnabled) playAudioAlert('click'); }}
                    className="px-2.5 py-1.5 text-xs bg-white/5 border border-white/10 font-semibold text-slate-300 rounded-lg hover:bg-white/10 hover:text-white transition-all"
                    id="preset-q-15"
                  >
                    15 min
                  </button>
                </div>

                <button
                  type="button"
                  onClick={startQuickTimer}
                  disabled={(parseInt(quickMinutes, 10) || 0) + (parseInt(quickSeconds, 10) || 0) <= 0}
                  className="w-full sm:w-auto px-5 py-2.5 bg-white/10 hover:bg-white/20 text-white border border-white/10 font-bold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 disabled:opacity-40"
                  id="trigger-quick-countdown-btn"
                >
                  <Play className="w-4 h-4 fill-current text-white" />
                  Carregar Avulso
                </button>

              </div>
              
            </div>

          </div>

          {/* RIGHT AREA: Speaker Management Registry & Queue List (5/12 Cols) */}
          <div className="lg:col-span-5 flex flex-col gap-6" id="right-column">
            
            {/* ADD SPEAKER MODULE CARD */}
            <div className="p-6 rounded-3xl border border-white/10 bg-[#111318]" id="add-speaker-registry-card">
              
              <div className="flex items-center gap-2 border-b border-white/5 pb-4 mb-4" id="form-heading">
                <UserPlus className="w-5.5 h-5.5 text-amber-500" />
                <h3 className="font-bold text-white text-sm">Adicionar Novo Palestrante</h3>
              </div>

              <form onSubmit={handleAddSpeaker} className="space-y-4" id="registry-speaker-form">
                
                {/* Speaker Name */}
                <div id="form-group-name">
                  <label htmlFor="speaker-name-input" className="block text-xs font-semibold text-slate-400 mb-1.5">
                    Nome Completo do Palestrante:
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">
                      <User className="w-4.5 h-4.5" />
                    </span>
                    <input
                      id="speaker-name-input"
                      type="text"
                      required
                      placeholder="Ex: Dra. Juliana Menezes"
                      value={inputName}
                      onChange={(e) => setInputName(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 bg-[#0D0F14] border border-white/10 text-white rounded-xl focus:outline-none focus:border-amber-500/50 text-sm font-medium"
                    />
                  </div>
                </div>

                {/* Topic / Title */}
                <div id="form-group-topic">
                  <label htmlFor="speaker-topic-input" className="block text-xs font-semibold text-slate-400 mb-1.5">
                    Tema da Palestra ou Assunto:
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">
                      <FileText className="w-4.5 h-4.5" />
                    </span>
                    <input
                      id="speaker-topic-input"
                      type="text"
                      value={inputTopic}
                      onChange={(e) => setInputTopic(e.target.value)}
                      placeholder="Ex: O Impacto do Design na Experiência"
                      className="w-full pl-10 pr-4 py-2 bg-[#0D0F14] border border-white/10 text-white rounded-xl focus:outline-none focus:border-amber-500/50 text-sm font-medium"
                    />
                  </div>
                </div>

                {/* Duration Config (Minutes picker & Seconds picker) */}
                <div id="form-group-duration">
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">
                    Tempo de Apresentação:
                  </label>
                  
                  <div className="grid grid-cols-2 gap-3" id="duration-input-row">
                    <div>
                      <div className="relative">
                        <input
                          type="number"
                          min="0"
                          max="300"
                          required
                          value={inputMinutes}
                          onChange={(e) => setInputMinutes(e.target.value)}
                          className="w-full pl-3 pr-10 py-2 bg-[#0D0F14] border border-white/10 text-white rounded-xl focus:outline-none focus:border-amber-500/50 font-mono text-center font-bold text-sm"
                          placeholder="00"
                        />
                        <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[10px] uppercase font-bold text-slate-400">min</span>
                      </div>
                    </div>

                    <div>
                      <div className="relative">
                        <input
                          type="number"
                          min="0"
                          max="59"
                          required
                          value={inputSeconds}
                          onChange={(e) => setInputSeconds(e.target.value)}
                          className="w-full pl-3 pr-10 py-2 bg-[#0D0F14] border border-white/10 text-white rounded-xl focus:outline-none focus:border-amber-500/50 font-mono text-center font-bold text-sm"
                          placeholder="00"
                        />
                        <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[10px] uppercase font-bold text-slate-400">seg</span>
                      </div>
                    </div>
                  </div>

                  {/* Standard Duration Presets Shortcuts */}
                  <div className="mt-2.5 pt-1.5 border-t border-white/5 flex flex-wrap gap-1.5 justify-start" id="shortcut-presets-row">
                    <button
                      type="button"
                      onClick={() => applyPreset(5)}
                      className="px-2 py-1 bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-slate-300 rounded-md transition-all"
                    >
                      5 min (Pitch)
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPreset(15)}
                      className="px-2 py-1 bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-slate-300 rounded-md transition-all"
                    >
                      15 min
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPreset(20)}
                      className="px-2 py-1 bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-slate-300 rounded-md transition-all"
                    >
                      20 min
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPreset(30)}
                      className="px-2 py-1 bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-slate-300 rounded-md transition-all"
                    >
                      30 min
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPreset(45)}
                      className="px-2 py-1 bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-slate-300 rounded-md transition-all"
                    >
                      45 min
                    </button>
                  </div>

                </div>

                <button
                  type="submit"
                  disabled={!inputName.trim() || ((parseInt(inputMinutes, 10) || 0) + (parseInt(inputSeconds, 10) || 0) <= 0)}
                  className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-black font-bold rounded-xl transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
                  id="register-speaker-btn"
                >
                  <Plus className="w-4 h-4 text-black" />
                  <span>Cadastrar na Agenda</span>
                </button>

              </form>
            </div>

            {/* QUEUE & AGENDA REGISTER VIEW */}
            <div className="p-6 rounded-3xl border border-white/10 bg-[#111318]" id="agenda-list-card">
              
              <div className="flex items-center justify-between border-b border-white/5 pb-4 mb-4" id="agenda-header flex-row">
                <div className="flex items-center gap-2">
                  <Layers className="w-5 h-5 text-amber-500" />
                  <h3 className="font-bold text-white text-sm">Fila de Apresentações</h3>
                </div>
                {speakers.length > 0 && (
                  <button 
                    onClick={clearAgenda} 
                    className="text-[11px] font-bold text-rose-450 hover:text-rose-400 background-none border-none cursor-pointer transition-all"
                    id="clear-queue-anchor"
                  >
                    Limpar Fila
                  </button>
                )}
              </div>

              {speakers.length === 0 ? (
                <div className="text-center py-8 px-4 border border-dashed border-white/10 rounded-2xl text-slate-400 text-xs font-semibold bg-white/[0.02]" id="queue-empty-box">
                  Lista de palestrantes vazia. Cadastre os palestrantes usando o formulário acima.
                </div>
              ) : (
                <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1" id="speakers-queue-list">
                  <AnimatePresence initial={false}>
                    {speakers.map((sp, index) => {
                      const isActive = sp.id === activeSpeakerId && !isQuickTimerActive;
                      const isComplete = sp.isCompleted;

                      return (
                        <motion.div
                          key={sp.id}
                          layout
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          className={`p-3.5 rounded-2xl border transition-all flex items-start gap-3 relative ${
                            isActive 
                              ? 'bg-amber-500/10 border-amber-500/30 shadow-md shadow-black/20 ring-1 ring-amber-500/10' 
                              : isComplete 
                                ? 'bg-white/[0.03] border-white/5 opacity-40' 
                                : 'bg-[#0D0F14] border-white/10 hover:border-amber-500/20 text-slate-300'
                          }`}
                          id={`speaker-card-${sp.id}`}
                        >
                          
                          {/* Completion indicator check box */}
                          <button
                            onClick={() => isComplete ? uncompleteSpeaker(sp.id) : completeSpeaker(sp.id)}
                            className={`w-5.5 h-5.5 rounded-full border flex items-center justify-center flex-shrink-0 mt-0.5 transition-all ${
                              isComplete 
                                ? 'bg-emerald-500 border-emerald-500 text-white' 
                                : 'bg-white/5 border-white/20 text-transparent hover:border-white/40'
                            }`}
                            title={isComplete ? 'Marcar como não concluído' : 'Marcar como concluído'}
                            id={`complete-toggle-${sp.id}`}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>

                          {/* Info panel */}
                          <div className="flex-1 min-w-0" id={`info-panel-${sp.id}`}>
                            <div className="flex items-center gap-2 mb-0.5" id={`title-row-${sp.id}`}>
                              <h4 className={`text-sm font-bold truncate leading-tight ${isComplete ? 'line-through text-slate-500' : 'text-slate-100'}`}>
                                {sp.name}
                              </h4>
                              {isActive && (
                                <span className="bg-amber-500 text-black text-[9px] font-extrabold px-1.5 py-0.5 rounded-full select-none uppercase tracking-wider">
                                  No Ar
                                </span>
                              )}
                            </div>
                            
                            <p className="text-xs text-slate-450 truncate font-semibold mb-2">
                              {sp.topic}
                            </p>

                            <div className="flex items-center gap-3 text-[11px]" id={`meta-row-${sp.id}`}>
                              
                              {/* Original Total Preset time vs RealRemaining seconds */}
                              <span className="font-semibold text-slate-400 flex items-center gap-1">
                                <Clock className="w-3 h-3 text-slate-500" />
                                Tempo original: {formatTime(sp.initialSeconds).formatted}
                              </span>

                              <span className={`font-mono font-bold ${
                                isComplete 
                                  ? 'text-slate-500' 
                                  : sp.remainingSeconds < 0 
                                    ? 'text-red-500 animate-pulse' 
                                    : sp.remainingSeconds <= 60 
                                      ? 'text-rose-400' 
                                      : 'text-slate-300'
                              }`}>
                                Atual: {formatTime(sp.remainingSeconds).formatted}
                              </span>

                            </div>
                          </div>

                          {/* Quick side tools (Reordering & Delete) */}
                          <div className="flex flex-col items-center justify-center gap-1" id={`list-actions-${sp.id}`}>
                            
                            {/* Activate button: if not active and not completed */}
                            {!isActive && !isComplete && (
                              <button
                                onClick={() => selectSpeaker(sp.id)}
                                className="text-[10px] font-extrabold text-amber-500 hover:bg-amber-500/10 border border-amber-500/30 rounded px-1.5 py-0.5 leading-none transition-all"
                                title="Ativar cronômetro para este palestrante"
                                id={`set-active-${sp.id}`}
                              >
                                Ativar
                              </button>
                            )}

                            {/* Move Up/Down tools */}
                            <div className="flex items-center" id={`sorting-buttons-${sp.id}`}>
                              <button
                                onClick={() => moveSpeaker(index, 'up')}
                                disabled={index === 0}
                                className="p-1 rounded text-slate-400 hover:text-white disabled:opacity-20 disabled:pointer-events-none transition-all"
                                id={`move-up-${sp.id}`}
                              >
                                <ChevronUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => moveSpeaker(index, 'down')}
                                disabled={index === speakers.length - 1}
                                className="p-1 rounded text-slate-400 hover:text-white disabled:opacity-20 disabled:pointer-events-none transition-all"
                                id={`move-down-${sp.id}`}
                              >
                                <ChevronDown className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {/* Trash Delete button */}
                            <button
                              onClick={() => deleteSpeaker(sp.id)}
                              className="p-1 rounded text-slate-450 hover:text-rose-500 transition-all hover:bg-rose-950/20"
                              title="Excluir palestrante da agenda"
                              id={`delete-btn-${sp.id}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>

                          </div>

                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              )}

            </div>

          </div>

        </div>

      </main>

      {/* FULL-SCREEN OVERLAY FOR RETOUR DIODE / PROJECTOR VIEW CASTING */}
      <AnimatePresence>
        {isFullscreen && activeSpeaker && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className={`fixed inset-0 z-50 flex flex-col justify-between p-12 transition-all select-none ${
              activeSpeaker.remainingSeconds < 0 
                ? 'animate-bg-alert text-white' 
                : activeSpeaker.remainingSeconds <= 30 
                  ? 'bg-rose-950 text-rose-50 border-[16px] border-rose-600' 
                  : activeSpeaker.remainingSeconds <= 120 
                    ? 'bg-amber-950 text-amber-50 border-[16px] border-amber-500' 
                    : 'bg-slate-950 text-white'
            }`}
            id="fullscreen-projector-diode"
          >
            
            {/* Projector Header */}
            <div className="flex items-start justify-between w-full" id="projector-overlay-header">
              <div id="projector-logo">
                <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400 block mb-1">
                  CRONÔMETRO DE RETORNO DO PALESTRANTE
                </span>
                
                {/* Warning message depending on timer state to help speaker */}
                {activeSpeaker.remainingSeconds < 0 ? (
                  <span className="inline-block bg-red-600 text-white font-extrabold text-xs px-2.5 py-1 rounded-full uppercase tracking-wider animate-bounce">
                    TEMPO ESGOTADO! POR FAVOR, CONCLUA A PALESTRA.
                  </span>
                ) : activeSpeaker.remainingSeconds <= 30 ? (
                  <span className="inline-block bg-rose-600 text-white font-extrabold text-xs px-2.5 py-1 rounded-full uppercase tracking-wider animate-pulse">
                    FALTA MENOS DE 30 SEGUNDOS!
                  </span>
                ) : activeSpeaker.remainingSeconds <= 120 ? (
                  <span className="inline-block bg-amber-500 text-slate-950 font-extrabold text-xs px-2.5 py-1 rounded-full uppercase tracking-wider">
                    FALTA MENOS DE 2 MINUTOS!
                  </span>
                ) : (
                  <span className="inline-block bg-emerald-500 text-slate-950 font-extrabold text-xs px-2.5 py-1 rounded-full uppercase tracking-wider">
                    FALTA {formatTime(activeSpeaker.remainingSeconds).m} MINUTOS
                  </span>
                )}
              </div>

              {/* Event Clock Mirror */}
              <div className="text-right" id="projector-clock-mirror">
                <span className="text-xs text-slate-400 font-bold block mb-1">HORA REAL</span>
                <span className="font-mono text-xl font-bold tracking-wider opacity-90 text-slate-200">
                  {currentTime.toLocaleTimeString('pt-BR')}
                </span>
              </div>
            </div>

            {/* Massively Gigantic Central digital stopwatch readout */}
            <div className="flex-1 flex flex-col items-center justify-center text-center my-6" id="projector-digits-view">
              
              <div className="mb-6 max-w-5xl text-center" id="projector-speaker-text">
                <span className="text-[10px] sm:text-xs font-black tracking-widest text-slate-400 uppercase block mb-1">
                  PALESTRANTE ATIVO
                </span>
                <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-white tracking-tight mb-1">
                  {activeSpeaker.name}
                </h2>
                <div className="h-0.5 w-16 bg-amber-500/30 mx-auto my-3.5 rounded"></div>
                <p className="text-xl sm:text-3xl md:text-4xl font-extrabold text-amber-400 drop-shadow-[0_0_20px_rgba(245,158,11,0.3)] leading-snug">
                  {activeSpeaker.topic}
                </p>
              </div>

              <div id="projector-watch-digits">
                {/* Monospace layout so clock coordinates don't wiggle */}
                <span className={`font-mono text-[14vw] sm:text-[16vw] font-black leading-none tracking-tighter block tabular-nums drop-shadow-lg ${
                  activeSpeaker.remainingSeconds < 0 ? 'animate-timer-alert' : ''
                }`}>
                  {formatTime(activeSpeaker.remainingSeconds).formatted}
                </span>
              </div>

              {/* Visual linear loading bar helper */}
              <div className="w-full max-w-4xl bg-white/10 h-4 rounded-full overflow-hidden mt-6" id="projector-progressbar">
                <div 
                  className={`h-full transition-all ${
                    activeSpeaker.remainingSeconds < 0 
                      ? 'bg-red-500' 
                      : activeSpeaker.remainingSeconds <= 30 
                        ? 'bg-rose-500' 
                        : activeSpeaker.remainingSeconds <= 120 
                          ? 'bg-amber-500' 
                          : 'bg-emerald-400'
                  }`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

            </div>

            {/* Projector Floating Footer tools (Interactive but clean) */}
            <div className="flex items-center justify-between w-full border-t border-white/15 pt-6" id="projector-footer">
              <div className="flex gap-2" id="projector-overlay-quick-controls">
                
                {/* Micro play pauses */}
                <button
                  onClick={togglePlay}
                  className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-all border border-white/5 active:scale-95"
                  title="Play / Pause"
                >
                  {isRunning ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
                </button>

                {/* Adjustments */}
                <button
                  onClick={() => adjustTime(-300)}
                  disabled={isQuickTimerActive ? quickRemainingSeconds <= 300 : activeSpeaker.remainingSeconds <= 300 && activeSpeaker.remainingSeconds >= 0}
                  className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-all text-xs border border-white/5 font-bold active:scale-95 disabled:opacity-40 disabled:pointer-events-none"
                  title="Remover 5 minutos"
                >
                  -5 min
                </button>
                <button
                  onClick={() => adjustTime(-60)}
                  disabled={isQuickTimerActive ? quickRemainingSeconds <= 60 : activeSpeaker.remainingSeconds <= 60 && activeSpeaker.remainingSeconds >= 0}
                  className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-all text-xs border border-white/5 font-bold active:scale-95 disabled:opacity-40 disabled:pointer-events-none"
                  title="Remover 1 minuto"
                >
                  -1 min
                </button>
                <button
                  onClick={() => adjustTime(60)}
                  className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-all text-xs border border-white/5 font-bold active:scale-95"
                  title="Adicionar 1 minuto"
                >
                  +1 min
                </button>
                <button
                  onClick={() => adjustTime(300)}
                  className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-all text-xs border border-white/5 font-bold active:scale-95"
                  title="Adicionar 5 minutos"
                >
                  +5 min
                </button>
                <button
                  onClick={resetCurrentTimer}
                  className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-all border border-white/5 active:scale-95"
                  title="Reiniciar tempo"
                >
                  <RotateCcw className="w-4.5 h-4.5" />
                </button>
              </div>

              <div id="projector-exit-box">
                <button
                  onClick={triggerBrowserFullscreen}
                  className="flex items-center gap-2 px-5 py-2.5 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-xl transition-all border border-white/15 active:scale-95"
                  id="projector-exit-btn"
                >
                  <Minimize2 className="w-4 h-4 text-slate-200" />
                  <span>Sair do Modo de Retorno (Esc)</span>
                </button>
              </div>
            </div>

          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
