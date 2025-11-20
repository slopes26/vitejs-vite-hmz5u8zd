import React, { useState, useEffect, useRef } from 'react';
import { 
  Mic, 
  MicOff, 
  ShieldAlert, 
  User, 
  Building, 
  Play, 
  MessageSquare,
  Zap,
  Activity,
  X,
  Briefcase,
  Target,
  FileText,
} from 'lucide-react';

// --- TYPESCRIPT FIXES ---
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

// --- KNOWLEDGE BASE ---

const SCRIPT_FLOW = {
  openers: [
    { 
      label: "Company Trigger", 
      text: "Hey [Name], I noticed [Company] has been growing quickly...",
      context: "Use when headcount is increasing."
    },
    { 
      label: "New Hire", 
      text: "I saw you just brought in a new Head of People...",
      context: "Use when a new leader joined recently."
    },
    { 
      label: "Multithread", 
      text: "I've been in touch with a few folks at [Company] and [Pain] came up...",
      context: "Use when you have inside info."
    },
    { 
      label: "Role-Based", 
      text: "I talk to a lot of HR directors who are focused on headcount planning...",
      context: "Fallback generic opener."
    }
  ],
  transitions: {
    "Company Trigger": "When companies grow quickly, teams usually run into challenges scaling their recruiting and onboarding processes.",
    "New Hire": "When a new People leader comes on, it’s often a signal that systems and processes are being reevaluated.",
    "Multithread": "When I hear [Pain] internally, it often points to a larger challenge across the organization.",
    "Role-Based": "When HR leaders focus on visibility, the challenge usually comes down to fragmented data or outdated tools."
  },
  discovery: [
    "From my research, it looks like you’re on [Current Provider], is that right?",
    "A lot of teams run one big system plus a few smaller ones, is that how it works there?",
    "How much time do you think your team spends pulling reports or jumping between tools each week?"
  ]
};

const OBJECTION_DATA: any = {
  "generic": {
    "send_email": {
      label: "Send Info / Email",
      triggerPhrases: ["send me an email", "send info", "just email me", "forward that", "send the deck", "send me the deck"],
      response: "I certainly can, but to ensure I don't clutter your inbox with irrelevant PDFs, I usually ask just two quick questions to see if this is even a fit. Is that fair?"
    },
    "no_budget": {
      label: "No Budget / Freeze",
      triggerPhrases: ["no budget", "too expensive", "can't afford", "spending freeze", "cutting costs"],
      response: "I understand. Most of our partners didn't have a budget line item initially. They found that the ROI generated in month 1 actually paid for the implementation. If we could show similar math, would you be open to seeing how?"
    },
    "busy": {
      label: "Busy / Bad Time",
      triggerPhrases: ["bad time", "in a meeting", "busy right now", "call me later", "running out the door", "not a good time"],
      response: "I figured you would be. I'll be brief—I'm not looking for a meeting today, just 30 seconds to tell you why I called so you can decide if it's worth a chat later. Clock starts now?"
    },
    "not_interested": {
      label: "Not Interested",
      triggerPhrases: ["not interested", "take me off list", "don't need this", "happy with what we have", "we are good"],
      response: "Fair enough. Usually, people say that because they think I'm selling a generic HR tool. I'm actually calling about automating the manual work that slows your team down. Does that change things?"
    },
    // --- COMPETITOR BATTLECARDS ---
    "comp_adp": {
      label: "Competitor: ADP",
      triggerPhrases: ["we use adp", "using adp", "have adp"],
      response: "ADP is built through 100+ acquisitions. We hear admin often have to make the same change in 5 different places (like titles). Do you find yourself manually updating data across modules?"
    },
    "comp_ukg": {
      label: "Competitor: UKG / Ultipro",
      triggerPhrases: ["we use ukg", "using ukg", "have ukg", "ultipro"],
      response: "UKG is big, but with 32 acquisitions, data is often siloed. We hear transferring employees between entities creates huge manual work. Is offboarding/onboarding a headache for you?"
    },
    "comp_workday": {
      label: "Competitor: Workday",
      triggerPhrases: ["we use workday", "using workday", "have workday"],
      response: "Workday is powerful (17 acquisitions) but expensive. We hear you need a certified admin just to build a simple workflow. Are you able to make changes yourself, or do you have to submit a ticket?"
    },
    "comp_paylocity": {
      label: "Competitor: Paylocity",
      triggerPhrases: ["paylocity", "paycom"],
      response: "They are decent for payroll, but 'custom' often means 'impossible'. Can you build custom permission profiles yourself, or do you have to fill out a form and wait for support?"
    },
    "comp_dayforce": {
      label: "Competitor: Dayforce",
      triggerPhrases: ["dayforce", "ceridian"],
      response: "We hear customer service is a challenge and implementations can take 12-24 months. Have you had any issues with support tickets remaining open for weeks?"
    },
    "comp_oracle": {
      label: "Competitor: Oracle",
      triggerPhrases: ["oracle", "peoplesoft"],
      response: "Oracle (140 acquisitions) is strong on compliance, but the user experience is often cited as difficult. Do your employees find it intuitive, or do you get a lot of basic 'how-to' questions?"
    }
  },
  // --- STRATEGIC PERSONAS (ATL) ---
  "HR_Exec": {
    "pain_point_strategic": {
      label: "Strategic Focus (ATL)",
      triggerPhrases: ["strategic initiatives", "culture", "retention", "growth", "planning"],
      response: "Exactly. If we could automate 80% of the admin work so your team can focus on those retention strategies, would that be worth a conversation?"
    },
    "no_budget": {
      response: "Totally get it. This is designed to drive efficiency, not be a cost center. We've seen teams reduce admin work by 90% by connecting HR and Finance. If I can show you an attribution model, would you have 5 mins?"
    }
  },
  "C_Suite": {
    "pain_point_risk": {
      label: "Risk & Compliance",
      triggerPhrases: ["compliance", "risk", "lawsuit", "audit", "global"],
      response: "That's exactly where we help. We allow you to run compliance on autopilot across all 50 states and globally. If we could help you mitigate risk without hiring more legal ops, is that relevant?"
    },
    "no_budget": {
      response: "Understood. CFOs usually partner with us because we allow you to consolidate systems—replacing payroll, device management, and expense tools with one fixed cost. If we can prove net-neutral cost or savings, is it worth a look?"
    }
  },
  // --- TACTICAL PERSONAS (BTL) ---
  "HR_Director": {
    "pain_point_reporting": {
      label: "Reporting Challenges",
      triggerPhrases: ["reporting", "data", "analytics", "excel", "manual reports", "spreadsheets"],
      response: "I hear that constantly. A lot of Directors tell me they have to export to Excel just to get a clear view of headcount. If you could pull that report in real-time without asking an analyst, how much time would that save?"
    },
    "comp_adp": {
      response: "I hear that regarding ADP often. Specifically, does your team spend hours manually updating titles in multiple systems when someone gets promoted? We automate that entirely."
    }
  },
  "HR_Admin": {
    "pain_point_manual": {
      label: "Manual Work / Admin",
      triggerPhrases: ["manual work", "too much admin", "busy work", "onboarding is slow", "paperwork", "data entry"],
      response: "That's the 'admin trap.' We've helped teams like yours automate the onboarding paperwork so you can focus on the actual people. If we could cut your onboarding setup time from 2 hours to 10 minutes, would that help?"
    }
  }
};

// --- COMPONENTS ---

const SetupScreen = ({ onStart }: { onStart: (data: any) => void }) => {
  const [title, setTitle] = useState('HR_Exec');
  const [company, setCompany] = useState('');

  return (
    <div className="flex flex-col items-center justify-center h-full bg-slate-900 text-white p-6 animate-fade-in">
      <div className="max-w-md w-full bg-slate-800 rounded-xl shadow-2xl border border-slate-700 p-8">
        <div className="flex items-center justify-center mb-6 text-emerald-400">
          <ShieldAlert size={48} />
        </div>
        <h1 className="text-2xl font-bold text-center mb-2">ObjectionDeflector AI</h1>
        <p className="text-slate-400 text-center mb-8 text-sm">
          Configure your prospect context to load specific Battlecards.
        </p>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1 uppercase tracking-wider">Prospect Title</label>
            <select 
              value={title} 
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-slate-900 border border-slate-600 rounded-lg p-3 text-white focus:ring-2 focus:ring-emerald-500 outline-none"
            >
              <optgroup label="Strategic (ATL)">
                <option value="HR_Exec">HR Executive (CHRO / VP HR)</option>
                <option value="C_Suite">C-Suite (CEO / CFO / COO)</option>
              </optgroup>
              <optgroup label="Tactical (BTL)">
                <option value="HR_Director">HR Director</option>
                <option value="HR_Admin">HR Admin / Generalist / Recruiter</option>
              </optgroup>
            </select>
          </div>
          
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1 uppercase tracking-wider">Prospect Company</label>
            <input 
              type="text" 
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="e.g. Acme Corp"
              className="w-full bg-slate-900 border border-slate-600 rounded-lg p-3 text-white focus:ring-2 focus:ring-emerald-500 outline-none"
            />
          </div>

          <button 
            onClick={() => onStart({ title, company })}
            className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-4 rounded-lg transition-all flex items-center justify-center gap-2 mt-4 shadow-lg shadow-emerald-900/20"
          >
            <Play size={20} />
            Start Session
          </button>
        </div>
      </div>
    </div>
  );
};

const LiveTranscript = ({ transcript, isListening }: { transcript: string, isListening: boolean }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [transcript]);

  return (
    <div className="flex flex-col h-full bg-slate-900 rounded-xl border border-slate-700 overflow-hidden">
      <div className="p-3 bg-slate-800 border-b border-slate-700 flex justify-between items-center">
        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
          <Activity size={14} className={isListening ? "text-red-500 animate-pulse" : "text-slate-600"} />
          Live Transcript
        </span>
        <span className="text-xs text-slate-500">{transcript.length} chars</span>
      </div>
      <div ref={scrollRef} className="flex-1 p-4 overflow-y-auto font-mono text-sm text-slate-300 space-y-2">
        {transcript ? (
          <p className="leading-relaxed whitespace-pre-wrap">{transcript}</p>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-slate-600 opacity-60">
             <p className="text-xs italic">Waiting for audio...</p>
          </div>
        )}
        {isListening && (
          <div className="flex gap-1 mt-2 items-center">
            <div className="text-xs text-slate-500 mr-2">Listening</div>
            <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
            <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
            <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
          </div>
        )}
      </div>
    </div>
  );
};

const BattleCard = ({ objectionKey, prospectData, onDismiss }: { objectionKey: string, prospectData: any, onDismiss: () => void }) => {
  const genericObjection = OBJECTION_DATA['generic'][objectionKey];
  const specificObjection = OBJECTION_DATA[prospectData.title]?.[objectionKey];
  
  const displayResponse = specificObjection?.response || genericObjection?.response;
  const displayLabel = specificObjection?.label || genericObjection?.label || "Objection Detected";

  if (!displayResponse) return null;

  return (
    <div className="animate-slide-in-right bg-slate-800 border-l-4 border-emerald-500 rounded-r-lg shadow-xl p-5 mb-4 relative group">
      <button 
        onClick={onDismiss}
        className="absolute top-2 right-2 text-slate-500 hover:text-white opacity-0 group-hover:opacity-100 transition-opacity bg-slate-700 rounded-full p-1"
      >
        <X size={14} />
      </button>
      
      <div className="flex items-center gap-2 mb-3">
        <span className="bg-red-500/20 text-red-400 text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wide border border-red-500/20">
          Detected
        </span>
        <h3 className="font-bold text-white text-lg">{displayLabel}</h3>
      </div>
      
      <div className="bg-slate-900/60 p-4 rounded border border-slate-700/50 mb-2 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-1 h-full bg-emerald-500/20"></div>
        <p className="text-emerald-100 font-medium text-lg leading-snug">
          "{displayResponse}"
        </p>
      </div>
      
      <div className="flex gap-2 mt-3">
        <div className="text-xs text-slate-500 flex items-center gap-1">
          <Briefcase size={12} />
          Target: <span className="text-slate-300">{prospectData.title.replace(/_/g, ' ')}</span>
        </div>
      </div>
    </div>
  );
};

const ScriptTab = ({ prospectData }: { prospectData: any }) => {
  const [selectedOpener, setSelectedOpener] = useState(SCRIPT_FLOW.openers[0]);
  
  // Fix: Add index signature or use specific keys
  const transitions: { [key: string]: string } = SCRIPT_FLOW.transitions;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Opener Section */}
      <div className="bg-slate-800 rounded-lg p-5 border border-slate-700 shadow-sm">
        <div className="flex justify-between items-center mb-3">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
            <span className="bg-slate-700 text-slate-300 w-5 h-5 rounded-full flex items-center justify-center text-[10px]">1</span>
            Permission Opener
          </h3>
          <span className="text-[10px] text-emerald-400 bg-emerald-900/30 px-2 py-0.5 rounded border border-emerald-900/50">Select Context</span>
        </div>
        
        <div className="flex flex-wrap gap-2 mb-4">
          {SCRIPT_FLOW.openers.map((op, idx) => (
            <button 
              key={idx}
              onClick={() => setSelectedOpener(op)}
              className={`px-3 py-2 rounded-lg text-xs font-bold transition-all border ${selectedOpener.label === op.label ? 'bg-emerald-600 text-white border-emerald-500 shadow-lg shadow-emerald-900/20' : 'bg-slate-700 text-slate-400 border-slate-600 hover:bg-slate-600 hover:text-slate-200'}`}
            >
              {op.label}
            </button>
          ))}
        </div>
        
        <div className="bg-slate-900/50 p-4 rounded border border-slate-700 relative">
            <p className="text-white text-lg font-medium leading-snug">
            "{selectedOpener.text
                .replace("[Name]", "Jane")
                .replace("[Company]", prospectData?.company || "their company")
                .replace("[Pain]", "compliance issues")}"
            </p>
            <div className="absolute -top-2 -right-2 bg-slate-700 text-slate-300 text-[10px] px-2 py-1 rounded shadow-sm">
                Context: {selectedOpener.context}
            </div>
        </div>
      </div>

      {/* Transition Section */}
      <div className="bg-slate-800 rounded-lg p-5 border border-slate-700 shadow-sm">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
          <span className="bg-slate-700 text-slate-300 w-5 h-5 rounded-full flex items-center justify-center text-[10px]">2</span>
          Priority Drop (Transition)
        </h3>
        <div className="relative pl-4 border-l-4 border-emerald-500/50 py-2">
            <p className="text-emerald-100/90 text-lg font-medium leading-snug">
            "{transitions[selectedOpener.label] || transitions["Company Trigger"]}"
            </p>
        </div>
      </div>

      {/* Discovery Section */}
      <div className="bg-slate-800 rounded-lg p-5 border border-slate-700 shadow-sm">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
          <span className="bg-slate-700 text-slate-300 w-5 h-5 rounded-full flex items-center justify-center text-[10px]">3</span>
          Discovery (Identify Gap)
        </h3>
        <ul className="space-y-3">
          {SCRIPT_FLOW.discovery.map((q, i) => (
            <li key={i} className="flex gap-3 text-sm text-slate-300 group items-start hover:bg-slate-700/30 p-2 rounded transition-colors cursor-pointer">
              <span className="text-emerald-600 font-bold pt-0.5">{i+1}.</span>
              <span className="group-hover:text-white transition-colors leading-relaxed">{q.replace("[Current Provider]", "their current system")}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

const SuggestionPill = ({ label, onClick, color = "slate" }: { label: string, onClick: () => void, color?: string }) => (
  <button 
    onClick={onClick}
    className={`
      px-3 py-2 rounded-lg text-xs font-bold transition-all border whitespace-nowrap flex-1 text-center
      ${color === 'red' 
        ? 'bg-red-900/20 text-red-400 border-red-900/50 hover:bg-red-900/40 hover:text-red-200 hover:border-red-500/50' 
        : 'bg-slate-800 text-slate-400 border-slate-700 hover:border-slate-500 hover:text-slate-200 hover:bg-slate-700'}
    `}
  >
    {label}
  </button>
);

const App = () => {
  const [sessionActive, setSessionActive] = useState(false);
  const [prospectData, setProspectData] = useState<any>(null);
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [activeObjections, setActiveObjections] = useState<string[]>([]);
  const [recognition, setRecognition] = useState<any>(null);
  const [activeTab, setActiveTab] = useState('script'); 

  // Auto-switch to battlecards tab if objection detected
  useEffect(() => {
    if (activeObjections.length > 0) {
      setActiveTab('battlecards');
    }
  }, [activeObjections]);

  // --- SPEECH RECOGNITION LOGIC ---
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (SpeechRecognition) {
      const recog = new SpeechRecognition();
      recog.continuous = true;
      recog.interimResults = true;
      recog.lang = 'en-US';

      recog.onstart = () => setIsListening(true);
      recog.onend = () => {
        if (sessionActive) {
           setIsListening(false); 
        }
      };

      recog.onresult = (event: any) => {
        let finalTranscript = '';
        let interimTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }

        const newText = finalTranscript || interimTranscript;
        if (newText) {
          const cleanedNewText = newText.trim();
          if (cleanedNewText) {
             setTranscript(prev => {
               if (prev.endsWith(cleanedNewText)) return prev;
               const combined = prev + " " + cleanedNewText;
               return combined.slice(-3000); 
             });
             analyzeText(cleanedNewText.toLowerCase());
          }
        }
      };

      setRecognition(recog);
    } else {
      console.warn("Browser does not support Web Speech API");
    }
  }, [sessionActive]);

  // --- ANALYSIS ENGINE ---
  const analyzeText = (text: string) => {
    const genericObjections = OBJECTION_DATA['generic'];
    const personaObjections = prospectData ? OBJECTION_DATA[prospectData.title] : {};

    const checkMatches = (dataSet: any) => {
      if (!dataSet) return;
      Object.keys(dataSet).forEach(key => {
        const phrases = dataSet[key].triggerPhrases;
        if (phrases && phrases.some((phrase: string) => text.includes(phrase))) {
          triggerObjection(key);
        }
      });
    };

    if (personaObjections) checkMatches(personaObjections);
    checkMatches(genericObjections);
  };

  const triggerObjection = (key: string) => {
    setActiveObjections(prev => {
      const filtered = prev.filter(k => k !== key);
      return [key, ...filtered].slice(0, 5); 
    });
  };

  const handleStart = (data: any) => {
    setProspectData(data);
    setSessionActive(true);
    setTranscript("");
    setActiveObjections([]);
    
    setTimeout(() => {
      if (recognition) {
        try {
          recognition.start();
        } catch (e) {
          console.error("Recog start error", e);
        }
      }
    }, 100);
  };

  const handleStop = () => {
    setIsListening(false);
    if (recognition) recognition.stop();
  };
  
  const handleMicToggle = () => {
      if (isListening) {
          handleStop();
      } else {
          if (recognition) {
              try { recognition.start(); } catch(e) { console.log(e) }
          }
      }
  }

  if (!sessionActive) {
    return <SetupScreen onStart={handleStart} />;
  }

  return (
    <div className="flex flex-col h-screen bg-slate-950 text-slate-200 font-sans overflow-hidden">
      {/* Header */}
      <header className="bg-slate-900 border-b border-slate-800 p-4 flex justify-between items-center shadow-md z-10">
        <div className="flex items-center gap-4">
          <div className="bg-gradient-to-br from-emerald-500 to-emerald-700 p-2 rounded-lg shadow-lg shadow-emerald-900/50">
            <Zap size={24} className="text-white" />
          </div>
          <div>
            <h1 className="font-bold text-white text-lg leading-none tracking-tight">ObjectionDeflector AI</h1>
            <div className="flex items-center gap-2 text-xs text-slate-400 mt-1">
              <span className="flex items-center gap-1 bg-slate-800 px-2 py-0.5 rounded border border-slate-700 text-emerald-400">
                <User size={10} /> {prospectData.title.replace(/_/g, ' ')}
              </span>
              <span className="flex items-center gap-1 bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
                <Building size={10} /> {prospectData.company || "Unknown Corp"}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button 
            onClick={() => setTranscript('')}
            className="text-xs text-slate-500 hover:text-white transition-colors font-medium"
          >
            Clear Transcript
          </button>
          <button 
            onClick={handleMicToggle}
            className={`
              flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-all shadow-lg
              ${isListening 
                ? 'bg-red-500/10 text-red-500 hover:bg-red-500/20 border border-red-500/50 animate-pulse' 
                : 'bg-emerald-600 text-white hover:bg-emerald-500 border border-emerald-500'}
            `}
          >
            {isListening ? <><MicOff size={16} /> Pause Listening</> : <><Mic size={16} /> Start Listening</>}
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 flex overflow-hidden">
        
        {/* Left: Live Feed */}
        <div className="w-[380px] flex flex-col border-r border-slate-800 bg-slate-950/50">
          <div className="p-4 flex-1 overflow-hidden flex flex-col gap-4">
            <LiveTranscript transcript={transcript} isListening={isListening} />
            
            <div className="bg-slate-900 p-4 rounded-xl border border-slate-700 shadow-inner">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2">
                  <Target size={12} /> Manual Triggers (Competitors)
                </h3>
              </div>
              <div className="grid grid-cols-2 gap-2 mb-4">
                {["comp_adp", "comp_ukg", "comp_workday", "comp_paylocity", "comp_dayforce", "comp_oracle"].map(key => (
                  <SuggestionPill 
                    key={key} 
                    label={OBJECTION_DATA['generic'][key].label.replace("Competitor: ", "")} 
                    onClick={() => triggerObjection(key)}
                    color="red"
                  />
                ))}
              </div>
              
               <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2 mb-2">
                  <ShieldAlert size={12} /> Common Objections
                </h3>
              <div className="grid grid-cols-2 gap-2">
                 {["no_budget", "send_email", "busy", "not_interested"].map(key => (
                  <SuggestionPill 
                    key={key} 
                    label={OBJECTION_DATA['generic'][key].label} 
                    onClick={() => triggerObjection(key)}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Intelligent Prompter */}
        <div className="flex-1 bg-slate-950 p-6 overflow-y-auto relative flex flex-col scroll-smooth">
          {/* Tabs */}
          <div className="flex gap-6 mb-6 border-b border-slate-800">
            <button 
              onClick={() => setActiveTab('script')}
              className={`flex items-center gap-2 pb-3 px-2 text-sm font-bold transition-all relative ${activeTab === 'script' ? 'text-emerald-500' : 'text-slate-500 hover:text-slate-300'}`}
            >
              <FileText size={18} /> Script Prompter
              {activeTab === 'script' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-emerald-500 rounded-t-full"></div>}
            </button>
            <button 
              onClick={() => setActiveTab('battlecards')}
              className={`flex items-center gap-2 pb-3 px-2 text-sm font-bold transition-all relative ${activeTab === 'battlecards' ? 'text-emerald-500' : 'text-slate-500 hover:text-slate-300'}`}
            >
              <MessageSquare size={18} /> 
              Battlecards
              {activeObjections.length > 0 && (
                <span className="bg-red-500 text-white text-[10px] px-1.5 py-0.5 rounded-full ml-1 animate-bounce shadow-lg shadow-red-900/50">{activeObjections.length}</span>
              )}
              {activeTab === 'battlecards' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-emerald-500 rounded-t-full"></div>}
            </button>
          </div>

          <div className="max-w-3xl mx-auto w-full h-full">
            {activeTab === 'script' ? (
              <ScriptTab prospectData={prospectData} />
            ) : (
              <div className="space-y-6 pb-10">
                {activeObjections.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-[60vh] text-slate-600 opacity-50">
                    <div className="w-24 h-24 rounded-full bg-slate-900 border-4 border-slate-800 flex items-center justify-center mb-6 animate-pulse">
                      <Activity size={40} className="text-slate-700" />
                    </div>
                    <p className="text-xl font-medium text-slate-500">No Objections Detected</p>
                    <p className="text-sm text-center mt-2 text-slate-600 max-w-xs">
                      Listening for triggers like "ADP", "too expensive", "send me an email"...
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between items-center mb-2">
                      <h2 className="text-sm font-bold text-slate-400 uppercase tracking-wider">Active Cards</h2>
                      <button onClick={() => setActiveObjections([])} className="text-xs text-slate-500 hover:text-white hover:underline transition-all">Dismiss All</button>
                    </div>
                    <div className="flex flex-col-reverse">
                        {activeObjections.map((key, index) => (
                        <BattleCard 
                            key={`${key}-${index}`} 
                            objectionKey={key} 
                            prospectData={prospectData}
                            onDismiss={() => setActiveObjections(prev => prev.filter((_, i) => i !== index))} 
                        />
                        ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
      
      <style>{`
        @keyframes fade-in {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes slide-in-right {
          from { opacity: 0; transform: translateX(20px); }
          to { opacity: 1; transform: translateX(0); }
        }
        .animate-fade-in { animation: fade-in 0.5s ease-out forwards; }
        .animate-slide-in-right { animation: slide-in-right 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        
        /* Custom Scrollbar */
        ::-webkit-scrollbar {
          width: 8px;
        }
        ::-webkit-scrollbar-track {
          background: #0f172a; 
        }
        ::-webkit-scrollbar-thumb {
          background: #334155; 
          border-radius: 4px;
        }
        ::-webkit-scrollbar-thumb:hover {
          background: #475569; 
        }
      `}</style>
    </div>
  );
};

export default App;