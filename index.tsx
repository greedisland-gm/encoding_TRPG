import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import { 
  Settings, 
  Send, 
  RotateCcw, 
  Dices, 
  ChevronRight, 
  Save,
  MessageSquare,
  BookOpen
} from 'lucide-react';

// --- Constants & Types ---
const STORAGE_KEY_HISTORY = 'trpg_chat_history';
const STORAGE_KEY_PROMPT = 'trpg_system_prompt';
const DEFAULT_SYSTEM_PROMPT = `あなたは熟練したテーブルトークRPGのゲームマスター（GM）です。
プレイヤーの入力に対して、没入感のある物語の描写、NPCの対話、そして行動の結果を提供してください。
中世ファンタジーの世界観を基本とし、プレイヤーの行動に応じて適宜ダイスロール（D20など）を要求したり、結果を判定したりしてください。
出力は日本語で行い、Markdown形式を使用して読みやすく装飾してください。`;

interface Message {
  role: 'user' | 'model';
  content: string;
  id: string;
}

// --- App Component ---
const TRPGApp = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [systemPrompt, setSystemPrompt] = useState(DEFAULT_SYSTEM_PROMPT);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Initialize from Local Storage
  useEffect(() => {
    const savedPrompt = localStorage.getItem(STORAGE_KEY_PROMPT);
    if (savedPrompt) setSystemPrompt(savedPrompt);

    const savedHistory = localStorage.getItem(STORAGE_KEY_HISTORY);
    if (savedHistory) {
      try {
        setMessages(JSON.parse(savedHistory));
      } catch (e) {
        console.error("Failed to parse history", e);
      }
    }
  }, []);

  // Save to Local Storage whenever state changes
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(messages));
  }, [messages]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_PROMPT, systemPrompt);
  }, [systemPrompt]);

  // Scroll to bottom when messages update
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const handleSendMessage = async (customInput?: string) => {
    const textToSend = customInput || input;
    if (!textToSend.trim() || isLoading) return;

    const userMsg: Message = { 
      role: 'user', 
      content: textToSend, 
      id: Date.now().toString() 
    };
    
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput('');
    setIsLoading(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      // We reconstruct the contents for each turn to include the LATEST system prompt
      // This allows the system prompt to be truly dynamic during the session.
      const contents = newMessages.map(m => ({
        role: m.role,
        parts: [{ text: m.content }]
      }));

      const response = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: contents,
        config: {
          systemInstruction: systemPrompt,
          temperature: 0.9,
          topP: 0.95,
        },
      });

      const modelText = response.text || "申し訳ありません。マスターの思考が途切れました。";
      const modelMsg: Message = { 
        role: 'model', 
        content: modelText, 
        id: (Date.now() + 1).toString() 
      };
      
      setMessages(prev => [...prev, modelMsg]);
    } catch (error) {
      console.error("API Error:", error);
      setMessages(prev => [...prev, { 
        role: 'model', 
        content: "### システムエラー\n通信中に問題が発生しました。再度お試しください。", 
        id: (Date.now() + 1).toString() 
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRollDice = () => {
    const roll = Math.floor(Math.random() * 20) + 1;
    const rollText = `[ダイスロール] D20を振りました。出目: **${roll}**`;
    handleSendMessage(rollText);
  };

  const handleReset = () => {
    if (confirm("これまでの冒険の記録を消去して新しく始めますか？")) {
      setMessages([]);
      localStorage.removeItem(STORAGE_KEY_HISTORY);
    }
  };

  return (
    <div className="flex flex-col h-screen max-w-5xl mx-auto border-x border-zinc-800 bg-zinc-950 shadow-2xl overflow-hidden">
      {/* Header */}
      <header className="flex items-center justify-between p-4 border-b border-zinc-800 bg-zinc-900/50 backdrop-blur-md z-10">
        <div className="flex items-center gap-3">
          <BookOpen className="text-amber-500 w-6 h-6" />
          <h1 className="text-xl font-bold tracking-tight text-zinc-100">
            Gemini <span className="text-amber-500">TRPG</span> Master
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={handleReset}
            className="p-2 text-zinc-400 hover:text-red-400 transition-colors rounded-lg hover:bg-zinc-800"
            title="リセット"
          >
            <RotateCcw size={20} />
          </button>
          <button 
            onClick={() => setIsSettingsOpen(!isSettingsOpen)}
            className={`p-2 transition-all rounded-lg ${isSettingsOpen ? 'bg-amber-500/20 text-amber-500' : 'text-zinc-400 hover:text-white hover:bg-zinc-800'}`}
            title="設定"
          >
            <Settings size={20} />
          </button>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden relative">
        {/* Chat Area */}
        <div className="flex-1 flex flex-col min-w-0">
          <div 
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar"
          >
            {messages.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full text-zinc-500 text-center space-y-4">
                <Dices size={48} className="text-zinc-700 animate-pulse" />
                <div>
                  <p className="text-lg font-medium text-zinc-400">冒険を始めましょう</p>
                  <p className="text-sm">最初の行動を入力するか、状況を尋ねてください。</p>
                </div>
              </div>
            )}
            
            {messages.map((msg) => (
              <div 
                key={msg.id} 
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'} message-fade`}
              >
                <div className={`max-w-[90%] md:max-w-[80%] rounded-2xl p-4 ${
                  msg.role === 'user' 
                    ? 'bg-amber-600 text-white shadow-lg' 
                    : 'bg-zinc-900 border border-zinc-800 text-zinc-200'
                }`}>
                  <div className={`prose prose-invert prose-amber max-w-none ${msg.role === 'model' ? 'serif text-lg leading-relaxed' : 'text-sm'}`}>
                    {msg.content.split('\n').map((line, i) => (
                      <p key={i} className={line.trim() === '' ? 'h-2' : ''}>
                        {line}
                      </p>
                    ))}
                  </div>
                </div>
                <span className="text-[10px] text-zinc-600 mt-1 uppercase tracking-widest px-2">
                  {msg.role === 'user' ? 'Adventurer' : 'Game Master'}
                </span>
              </div>
            ))}

            {isLoading && (
              <div className="flex items-start gap-2 text-amber-500 italic animate-pulse serif">
                <ChevronRight size={20} />
                <span>マスターが物語を紡いでいます...</span>
              </div>
            )}
          </div>

          {/* Input Area */}
          <div className="p-4 bg-zinc-900/30 border-t border-zinc-800 backdrop-blur-sm">
            <div className="flex items-center gap-2 max-w-4xl mx-auto">
              <button 
                onClick={handleRollDice}
                disabled={isLoading}
                className="flex items-center gap-2 px-4 py-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl transition-all active:scale-95 disabled:opacity-50"
              >
                <Dices size={20} />
                <span className="hidden sm:inline font-semibold">D20</span>
              </button>
              <div className="flex-1 relative">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                  placeholder="行動を入力..."
                  disabled={isLoading}
                  className="w-full bg-zinc-800 text-zinc-100 px-4 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/50 border border-zinc-700 transition-all placeholder:text-zinc-600"
                />
              </div>
              <button
                onClick={() => handleSendMessage()}
                disabled={isLoading || !input.trim()}
                className="p-3 bg-amber-600 hover:bg-amber-500 text-white rounded-xl transition-all disabled:opacity-50 active:scale-95"
              >
                <Send size={20} />
              </button>
            </div>
          </div>
        </div>

        {/* Settings Sidebar */}
        {isSettingsOpen && (
          <aside className="absolute inset-0 md:relative md:inset-auto z-20 w-full md:w-80 bg-zinc-900 border-l border-zinc-800 p-6 flex flex-col gap-4 shadow-2xl transition-all">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 font-bold text-zinc-200">
                <Settings size={18} className="text-amber-500" />
                <span>システム設定</span>
              </div>
              <button 
                onClick={() => setIsSettingsOpen(false)}
                className="md:hidden p-1 text-zinc-500 hover:text-white"
              >
                <ChevronRight size={24} />
              </button>
            </div>
            
            <div className="flex-1 flex flex-col gap-2">
              <label className="text-xs font-semibold text-zinc-500 uppercase tracking-tighter">
                システムプロンプト (GMの性格・ルール)
              </label>
              <textarea
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                className="flex-1 w-full bg-zinc-950 text-zinc-300 p-3 rounded-lg border border-zinc-800 focus:border-amber-500/50 outline-none resize-none text-sm custom-scrollbar leading-relaxed"
                placeholder="GMへの命令を記述..."
              />
              <p className="text-[10px] text-zinc-600">
                ※ゲーム進行中に変更しても即座に反映されます。
              </p>
            </div>

            <button
              onClick={() => setIsSettingsOpen(false)}
              className="w-full py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg flex items-center justify-center gap-2 transition-colors font-medium"
            >
              <Save size={16} />
              設定を閉じる
            </button>
          </aside>
        )}
      </main>

      {/* Footer Info */}
      <footer className="px-4 py-1 text-[10px] text-zinc-700 flex justify-between bg-zinc-950 border-t border-zinc-900">
        <span>Powered by Gemini 3 Pro</span>
        <span>Local Storage Enabled</span>
      </footer>
    </div>
  );
};

const root = createRoot(document.getElementById('root')!);
root.render(<TRPGApp />);