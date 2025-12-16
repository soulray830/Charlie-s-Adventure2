import React, { useState, useEffect } from 'react';
import { initializeGame, sendAction, saveGame, getSaveSlots } from './services/geminiService';
import { GameState, GameSection, SaveSlot } from './types';
import { parseGameResponse, parseStatusLine } from './utils/parser';
import { playSound, startCombatBGM, stopCombatBGM } from './utils/sound';
import StatusBar from './components/StatusBar';
import StoryPanel from './components/StoryPanel';
import InputPanel from './components/InputPanel';
import { Play, RotateCcw, Save, X, Box } from 'lucide-react';

const App: React.FC = () => {
  const [view, setView] = useState<'menu' | 'game'>('menu');
  const [modal, setModal] = useState<'none' | 'save' | 'inventory'>('none');
  const [saveSlots, setSaveSlots] = useState<SaveSlot[]>([]);

  const [gameState, setGameState] = useState<GameState>({
    name: 'Charlie', level: 1, currentXp: 0, maxXp: 100,
    health: 20, maxHealth: 20,
    stamina: 20, maxStamina: 20,
    attack: 2, defense: 0, critRate: '5%',
    weight: 0, maxWeight: 10,
    inventory: ['Empty'], location: 'Forest',
    mode: 'STORY'
  });

  const [currentSection, setCurrentSection] = useState<GameSection | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reliable High Quality Minecraft Landscape (Official Asset) - Used for Game Background
  const BG_GAME = "https://assets.nintendo.com/image/upload/ar_16:9,c_lpad,w_1240/b_white/f_auto/q_auto/ncom/software/switch/70010000000964/81e466951637dedd2c9b009f1df79a6d";
  
  // Dynamic GIF for Menu Background (Shader/Water Effect)
  const BG_MENU = "https://media.giphy.com/media/Vw3k4Cro1AcQE/giphy.gif";

  useEffect(() => {
    setSaveSlots(getSaveSlots());
  }, [modal, view]);

  // Handle Background Music for Combat
  useEffect(() => {
    if (view === 'game' && gameState.mode === 'COMBAT') {
      startCombatBGM();
    } else {
      stopCombatBGM();
    }
    
    // Cleanup on unmount
    return () => stopCombatBGM();
  }, [gameState.mode, view]);

  const handleStartGame = async (slotId: number | null) => {
    try {
      playSound('confirm');
      setView('game');
      setLoading(true);
      const text = await initializeGame(slotId);
      handleNewContent(text);
    } catch (err) {
      setError("连接断开。Connection Lost.");
      setView('menu');
    } finally {
      setLoading(false);
    }
  };

  const handleNewContent = (text: string) => {
    const parsed = parseGameResponse(text);
    setCurrentSection(parsed);
    if (parsed.statusRaw) {
      setGameState(prev => ({ ...prev, ...parseStatusLine(parsed.statusRaw) }));
    }
  };

  const handleAction = async (action: string) => {
    try {
      setLoading(true);
      setCurrentSection(prev => prev ? { ...prev, actions: [] } : null);
      const text = await sendAction(action);
      handleNewContent(text);
    } catch (err) {
      setError("Action Failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveToSlot = async (slotId: number) => {
    const success = await saveGame(slotId, gameState.location);
    if (success) {
      playSound('confirm');
      setModal('none');
      alert("Game Saved!");
    }
  };

  // --- Modals ---
  const InventoryModal = () => (
    <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-[#c6c6c6] border-4 border-black rounded w-full max-w-md p-4 text-[#3f3f3f] relative shadow-2xl">
        <button onClick={() => { playSound('click'); setModal('none'); }} className="absolute top-2 right-2 p-1 hover:bg-red-500 hover:text-white rounded transition-colors"><X/></button>
        <h2 className="text-xl font-pixel mb-4 flex items-center gap-2 text-stone-800 font-bold"><Box className="text-stone-700"/> Inventory ({gameState.weight}/{gameState.maxWeight})</h2>
        <div className="grid grid-cols-4 gap-2 bg-[#8b8b8b] p-2 border-2 border-white border-r-stone-600 border-b-stone-600">
           {gameState.inventory.map((item, idx) => (
             <div key={idx} className="aspect-square bg-[#8b8b8b] hover:bg-[#9b9b9b] border-2 border-stone-600 border-r-white border-b-white flex flex-col items-center justify-center p-1 transition-colors relative group">
                <div className="text-2xl mb-1 filter drop-shadow-sm">
                   {/* Simple icon mapping */}
                   {item.toLowerCase().includes('sword') ? '🗡️' : 
                    item.toLowerCase().includes('apple') ? '🍎' :
                    item.toLowerCase().includes('backpack') ? '🎒' :
                    item.toLowerCase().includes('diamond') ? '💎' : '📦'}
                </div>
                <div className="hidden group-hover:block absolute -bottom-8 bg-[#1e1e1e] text-white text-[10px] p-1 border border-purple-500 rounded z-10 whitespace-nowrap">
                    {item}
                </div>
             </div>
           ))}
           {/* Empty slots filler based on Max Weight */}
           {Array.from({length: Math.max(0, gameState.maxWeight - gameState.inventory.length)}).map((_, i) => (
              <div key={`empty-${i}`} className="aspect-square bg-[#8b8b8b] border-2 border-stone-600 border-r-white border-b-white opacity-50" />
           ))}
        </div>
      </div>
    </div>
  );

  const SaveModal = () => (
    <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-[#c6c6c6] border-4 border-black rounded w-full max-w-md p-6 text-stone-800 relative">
        <button onClick={() => { playSound('click'); setModal('none'); }} className="absolute top-2 right-2 p-1 hover:bg-red-500 hover:text-white rounded"><X/></button>
        <h2 className="text-xl font-pixel mb-6 flex items-center gap-2"><Save className="text-green-700"/> Select Save Slot</h2>
        <div className="space-y-4">
          {[0, 1, 2].map(id => {
            const slot = saveSlots.find(s => s.id === id);
            return (
              <button 
                key={id} 
                onClick={() => handleSaveToSlot(id)}
                className="w-full bg-[#8b8b8b] hover:bg-[#9b9b9b] p-4 border-4 border-white border-r-stone-600 border-b-stone-600 text-left group transition-all active:border-stone-600 active:border-r-white active:border-b-white"
              >
                <div className="font-pixel text-yellow-900 group-hover:text-yellow-950 font-bold">World {id + 1}</div>
                <div className="text-sm text-stone-700 font-pixel">{slot ? slot.summary : 'Empty World'}</div>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  );

  // --- Menu View ---
  if (view === 'menu') {
    return (
        <div className="min-h-screen flex flex-col items-center justify-center font-pixel p-4 relative overflow-hidden bg-cover bg-center bg-no-repeat" style={{backgroundImage: `url('${BG_MENU}')`}}>
             <div className="absolute inset-0 bg-black/40 backdrop-blur-[1px]"></div>
             
             <div className="z-10 text-center space-y-8 max-w-md w-full">
                 <div className="space-y-2 transform hover:scale-105 transition-transform duration-500">
                    <h1 className="text-5xl md:text-6xl text-white mb-2 drop-shadow-[0_4px_0_rgba(0,0,0,1)] tracking-widest stroke-black font-black" style={{textShadow: "4px 4px 0 #3f3f3f, 6px 6px 0 #000"}}>
                        MINECRAFT<br/>
                        <span className="text-4xl block mt-2 text-green-400" style={{textShadow: "2px 2px 0 #000"}}>ADVENTURE</span>
                    </h1>
                    <p className="text-stone-300 font-sans text-lg bg-black/60 inline-block px-4 py-1 rounded">Charlie's Journey</p>
                 </div>

                 <div className="flex flex-col gap-4 max-w-xs mx-auto">
                     {/* Load Slots if exist */}
                     {saveSlots.length > 0 && (
                       <div className="grid grid-cols-3 gap-2 mb-2">
                         {saveSlots.map(slot => (
                            <button key={slot.id} onClick={() => handleStartGame(slot.id)} className="bg-stone-700 hover:bg-stone-600 border-2 border-stone-500 p-2 text-xs text-white font-pixel">
                               Load {slot.id+1}
                            </button>
                         ))}
                       </div>
                     )}

                     <button 
                        onClick={() => handleStartGame(null)}
                        className="bg-[#727272] hover:bg-[#828282] text-white text-xl py-4 px-8 border-4 border-stone-900 border-t-[#a0a0a0] border-l-[#a0a0a0] active:border-t-stone-900 active:border-l-stone-900 active:border-b-[#a0a0a0] active:border-r-[#a0a0a0] transition-all font-pixel shadow-xl"
                     >
                        Play New Game
                     </button>
                 </div>
                 
                 <div className="text-white/80 text-sm mt-8 animate-pulse font-pixel bg-black/40 p-2 rounded">
                    爸爸为你做的游戏，希望你喜欢！
                 </div>
             </div>
        </div>
    );
  }

  // --- Game View ---
  return (
    <div className="flex flex-col h-screen overflow-hidden font-sans bg-cover bg-center bg-no-repeat" style={{backgroundImage: `url('${BG_GAME}')`}}>
      {/* Dark overlay for readability */}
      <div className="absolute inset-0 bg-black/85"></div>

      <div className="relative z-10 flex flex-col h-full">
        <StatusBar 
            state={gameState} 
            onOpenSave={() => setModal('save')} 
            onOpenInventory={() => setModal('inventory')}
            hint={currentSection?.hint || "欢迎来到冒险世界！点击我可以获得提示哦。"}
        />

        <div className="flex-1 flex flex-col relative overflow-hidden">
            <StoryPanel content={currentSection?.story || ''} isTyping={loading} />
            
            {loading && !currentSection && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/50 backdrop-blur-sm z-30">
                    <div className="text-center">
                        <div className="w-16 h-16 border-4 border-t-green-500 border-white/20 rounded-full animate-spin mb-4 mx-auto"></div>
                        <p className="font-pixel text-xl text-green-400">Loading Chunk...</p>
                    </div>
                </div>
            )}
        </div>

        <InputPanel 
            actions={currentSection?.actions || []}
            onAction={handleAction}
            disabled={loading}
            isCombat={gameState.mode === 'COMBAT'}
        />

        {modal === 'inventory' && <InventoryModal />}
        {modal === 'save' && <SaveModal />}
      </div>
    </div>
  );
};

export default App;