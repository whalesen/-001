
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Sparkles, Info, Wind, Award, RefreshCw, Target, ChevronLeft, BookOpen, Sun, ShieldAlert, Heart, Camera as CameraIcon } from 'lucide-react';
import { GameState, HandData, GameMode } from './types';
import SkyCanvas from './components/SkyCanvas';
import { getHealingMessage } from './services/geminiService';

declare const Hands: any;
declare const Camera: any;

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>(GameState.LOBBY);
  const [gameMode, setGameMode] = useState<GameMode>('ADVENTURE');
  const [score, setScore] = useState(0);
  const [health, setHealth] = useState(100);
  const [healingMessage, setHealingMessage] = useState<string>('');
  const [handData, setHandData] = useState<HandData>({ landmarks: [], isVisible: false, velocity: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState(60);
  const [feedback, setFeedback] = useState<{text: string, x: number, y: number} | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const handsRef = useRef<any>(null);
  const timerRef = useRef<number | null>(null);

  const initHands = useCallback(async () => {
    setIsLoading(true);
    setCameraError(null);

    // 鲁棒性：检查库是否加载
    const waitForLibs = async (retry = 0): Promise<boolean> => {
      if (typeof Hands !== 'undefined' && typeof Camera !== 'undefined') return true;
      if (retry > 15) return false;
      await new Promise(r => setTimeout(r, 600));
      return waitForLibs(retry + 1);
    };

    const libsReady = await waitForLibs();
    if (!libsReady) {
      setCameraError("基础视觉库加载超时。请检查网络连接，或尝试刷新页面。");
      setIsLoading(false);
      return;
    }

    try {
      if (!handsRef.current) {
        handsRef.current = new Hands({
          locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
        });
        
        handsRef.current.setOptions({
          maxNumHands: 1,
          modelComplexity: 1,
          minDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5
        });

        handsRef.current.onResults((results: any) => {
          if (results.multiHandLandmarks?.length > 0) {
            setHandData({ landmarks: results.multiHandLandmarks[0], isVisible: true, velocity: 0 });
          } else {
            setHandData(prev => ({ ...prev, isVisible: false }));
          }
        });
      }

      if (videoRef.current) {
        const camera = new Camera(videoRef.current, {
          onFrame: async () => {
            if (handsRef.current && videoRef.current) {
              await handsRef.current.send({ image: videoRef.current });
            }
          },
          width: 640,
          height: 480
        });
        await camera.start();
      }
      setIsLoading(false);
    } catch (err: any) {
      console.error("Camera Init Error:", err);
      setCameraError("摄像头连接失败。请确保：1. 已授权权限；2. 浏览器不是通过本地 file:// 协议打开；3. 没有其他软件在使用摄像头。");
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    initHands();
    return () => { if (timerRef.current) window.clearInterval(timerRef.current); };
  }, [initHands]);

  useEffect(() => {
    if (gameState === GameState.PLAYING && timeLeft > 0) {
      timerRef.current = window.setInterval(() => {
        setTimeLeft(prev => prev - 1);
      }, 1000);
    } else if (timeLeft === 0 && gameState === GameState.PLAYING) {
      handleFinish();
    }
    return () => { if (timerRef.current) window.clearInterval(timerRef.current); };
  }, [gameState, timeLeft]);

  const startGame = (mode: GameMode) => {
    setGameMode(mode);
    setScore(0);
    setHealth(100);
    setTimeLeft(60);
    setGameState(GameState.PLAYING);
    setHealingMessage('');
  };

  const handleFinish = async () => {
    setGameState(GameState.FINISHED);
    const msg = await getHealingMessage(score, gameMode);
    setHealingMessage(msg);
  };

  const onStarCollected = useCallback((points: number, type?: string) => {
    setScore(prev => prev + points);
    if (type) {
      setFeedback({ text: type, x: 0, y: 0 });
      setTimeout(() => setFeedback(null), 800);
    }
  }, []);

  return (
    <div className="relative min-h-screen text-white overflow-hidden flex flex-col font-sans bg-[#0a0a1a]">
      <SkyCanvas 
        handData={handData} 
        onStarCollected={onStarCollected} 
        isPlaying={gameState === GameState.PLAYING} 
        mode={gameMode}
        onHealthChange={(h) => {
          setHealth(h);
          if (h <= 0) handleFinish();
        }}
      />

      <video ref={videoRef} className="hidden" playsInline muted autoPlay />

      <header className="relative z-10 p-8 flex justify-between items-center bg-gradient-to-b from-black/60 to-transparent">
        <div className="flex items-center space-x-4">
          {gameState === GameState.PLAYING && (
            <button onClick={() => setGameState(GameState.LOBBY)} className="p-3 bg-white/10 hover:bg-white/20 rounded-2xl border border-white/10 transition-all">
              <ChevronLeft className="w-6 h-6" />
            </button>
          )}
          <div>
            <h1 className="text-2xl font-serif tracking-widest text-blue-50">逐光之境</h1>
            <p className="text-[10px] text-blue-300/60 uppercase tracking-tighter font-medium">Soulful Motion &bull; Zen Experience</p>
          </div>
        </div>

        {gameState === GameState.PLAYING && (
          <div className="flex space-x-12 animate-in slide-in-from-top duration-700">
            {gameMode === 'MIST_CLEAR' && (
              <div className="text-center">
                <p className="text-[10px] uppercase tracking-widest text-amber-400 opacity-80">火种纯度</p>
                <div className="flex items-center justify-center space-x-2">
                  <Heart className={`w-5 h-5 ${health < 40 ? 'text-red-500 animate-pulse' : 'text-amber-300'}`} fill="currentColor" />
                  <p className={`text-3xl font-serif ${health < 40 ? 'text-red-400' : 'text-amber-50'}`}>{health}%</p>
                </div>
              </div>
            )}
            <div className="text-center">
              <p className="text-[10px] uppercase tracking-widest text-blue-300 opacity-80">能量</p>
              <p className="text-3xl font-serif text-white">{score}</p>
            </div>
            <div className="text-center">
              <p className="text-[10px] uppercase tracking-widest text-blue-300 opacity-80">剩余</p>
              <p className="text-3xl font-serif text-blue-100">{timeLeft}s</p>
            </div>
          </div>
        )}
      </header>

      <main className="flex-grow flex items-center justify-center relative z-20 px-6">
        {isLoading && (
          <div className="text-center space-y-6">
             <RefreshCw className="w-14 h-14 animate-spin mx-auto text-blue-400 opacity-40" />
             <div className="space-y-2">
                <p className="text-xl tracking-[0.3em] font-light animate-pulse text-blue-100">正在唤醒星空...</p>
                <p className="text-xs text-blue-300/40">若长时间无响应，请确保已授予摄像头权限</p>
             </div>
          </div>
        )}

        {cameraError && !isLoading && (
          <div className="bg-red-500/10 backdrop-blur-3xl p-12 rounded-[3rem] border border-red-500/20 text-center max-w-lg space-y-8 animate-in zoom-in duration-300">
            <div className="bg-red-500/20 w-20 h-20 rounded-full flex items-center justify-center mx-auto">
              <CameraIcon className="w-10 h-10 text-red-400" />
            </div>
            <div className="space-y-3">
              <h3 className="text-2xl font-serif text-red-100">星空未能被唤醒</h3>
              <p className="text-sm text-red-100/60 leading-relaxed px-4">{cameraError}</p>
            </div>
            <button onClick={initHands} className="px-10 py-4 bg-red-500/30 hover:bg-red-500/50 rounded-2xl transition-all font-bold border border-red-500/30">尝试重新召唤</button>
          </div>
        )}

        {!isLoading && !cameraError && gameState === GameState.LOBBY && (
          <div className="max-w-4xl w-full grid grid-cols-1 md:grid-cols-2 gap-12 animate-in zoom-in duration-1000">
            <div className="bg-white/[0.03] backdrop-blur-3xl p-14 rounded-[4rem] border border-white/5 flex flex-col justify-center space-y-10 shadow-2xl">
              <h2 className="text-6xl font-serif leading-[1.2] text-white">光之守护者，<br/><span className="text-blue-200">欢迎归来</span></h2>
              <p className="text-xl text-blue-100/50 font-light leading-relaxed">每一次轻柔的舞动，都是在安抚内心的喧嚣。驱散暗影，寻找那抹最纯净的晨光。</p>
              <button onClick={() => setGameState(GameState.INSTRUCTIONS)} className="w-fit px-10 py-4 bg-white/5 hover:bg-white/10 rounded-2xl flex items-center space-x-4 border border-white/10 transition-all group">
                <BookOpen className="w-6 h-6 text-blue-300 group-hover:scale-110 transition-transform" />
                <span className="tracking-widest">启程指引</span>
              </button>
            </div>
            
            <div className="space-y-5">
              {[
                { id: 'MIST_CLEAR', title: '明灯守护', desc: '快速挥动手势净化暗影，守住最后的火种', icon: Sun, color: 'from-amber-500/30' },
                { id: 'SEQUENCE', title: '星序律动', desc: '循序渐进地触碰星辰，重塑专注之力', icon: Target, color: 'from-emerald-500/30' },
                { id: 'ADVENTURE', title: '星空漫步', desc: '在无尽虚空中自由探索，采集流浪星光', icon: Sparkles, color: 'from-blue-500/30' }
              ].map((m) => (
                <button key={m.id} onClick={() => startGame(m.id as GameMode)} className="w-full group bg-white/5 hover:bg-white/[0.08] backdrop-blur-2xl border border-white/[0.02] hover:border-white/10 p-7 rounded-[2.5rem] transition-all flex items-center space-x-8 text-left">
                  <div className={`p-5 rounded-3xl bg-gradient-to-br ${m.color} to-transparent border border-white/5 group-hover:scale-110 transition-transform shadow-xl`}><m.icon className="w-9 h-9" /></div>
                  <div><h3 className="text-2xl font-bold tracking-widest text-white/90">{m.title}</h3><p className="text-sm text-white/40 mt-1.5 font-light">{m.desc}</p></div>
                </button>
              ))}
            </div>
          </div>
        )}

        {gameState === GameState.INSTRUCTIONS && (
          <div className="max-w-2xl w-full bg-black/60 backdrop-blur-3xl p-16 rounded-[4rem] border border-white/5 space-y-12 animate-in fade-in zoom-in duration-500">
             <h2 className="text-4xl font-serif text-center tracking-[0.4em] text-amber-100">指引之章</h2>
             <div className="space-y-8">
                <div className="flex items-start space-x-8 p-8 bg-white/[0.03] rounded-3xl border border-white/5">
                  <Wind className="w-12 h-12 text-blue-400 shrink-0" />
                  <div className="space-y-2">
                    <h4 className="text-xl font-bold">净化与吸收</h4>
                    <p className="text-blue-100/50 text-base leading-relaxed">暗影靠近火种时，需【快速大幅度】挥动。净化后的碎片会自动回归核心，为其补充能量。</p>
                  </div>
                </div>
                <div className="flex items-start space-x-8 p-8 bg-white/[0.03] rounded-3xl border border-white/5">
                  <Target className="w-12 h-12 text-emerald-400 shrink-0" />
                  <div className="space-y-2">
                    <h4 className="text-xl font-bold">逻辑与秩序</h4>
                    <p className="text-blue-100/50 text-base leading-relaxed">按照 1 至 6 的序列触碰星环。耐心是守护者最珍贵的品质，错误的顺序无法唤醒星辰。</p>
                  </div>
                </div>
             </div>
             <button onClick={() => setGameState(GameState.LOBBY)} className="w-full py-6 bg-white text-indigo-950 font-bold rounded-3xl hover:bg-blue-50 transition-all text-xl uppercase tracking-[0.3em] shadow-2xl">接受试炼</button>
          </div>
        )}

        {gameState === GameState.FINISHED && (
          <div className="max-w-2xl w-full p-20 bg-black/40 backdrop-blur-3xl border border-white/5 rounded-[5rem] text-center space-y-14 animate-in slide-in-from-bottom duration-1000">
            <Award className="w-28 h-28 mx-auto text-amber-200 drop-shadow-[0_0_30px_rgba(251,191,36,0.4)] animate-bounce" />
            <div className="space-y-5">
              <h2 className="text-4xl font-serif text-blue-200 uppercase tracking-[0.4em]">试炼归航</h2>
              <p className="text-9xl font-serif text-white tracking-tighter">{score}</p>
            </div>
            <div className="relative p-12 bg-white/[0.03] rounded-[3.5rem] border border-white/5">
              <div className="absolute -top-5 left-1/2 -translate-x-1/2 px-8 py-2 bg-amber-400 text-indigo-950 text-xs font-bold rounded-full uppercase tracking-widest shadow-xl">先祖的低语</div>
              <p className="text-2xl font-light italic text-blue-50 leading-relaxed leading-loose">{healingMessage || "正在倾听星空的回响..."}</p>
            </div>
            <button onClick={() => setGameState(GameState.LOBBY)} className="px-20 py-6 bg-white text-indigo-950 rounded-full font-bold transition-all hover:scale-105 text-2xl shadow-2xl">重返星河</button>
          </div>
        )}

        {feedback && (
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none text-amber-200 font-serif text-6xl animate-out fade-out slide-out-to-top-32 duration-1000">
            {feedback.text}
          </div>
        )}
      </main>

      {!cameraError && gameState === GameState.PLAYING && !handData.isVisible && (
        <div className="fixed bottom-16 left-1/2 -translate-x-1/2 bg-red-500/20 backdrop-blur-3xl border border-red-500/30 px-12 py-5 rounded-full text-red-100 animate-pulse shadow-2xl">
          <Info className="inline w-6 h-6 mr-3" />
          <span className="text-base tracking-[0.2em] font-medium">请唤醒你的手势，点亮星空</span>
        </div>
      )}
    </div>
  );
};

export default App;
