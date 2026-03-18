'use client';

import { useState, useCallback } from 'react';
import { AGENTS, USER_AGENT, EMPTY_SEATS, AgentId } from '@/lib/agents';
import { Message, ActionMode } from '@/lib/types';
import Seat from '@/components/Seat';
import ChatOverlay from '@/components/ChatOverlay';
import ActionPanel from '@/components/ActionPanel';
import ChatInput from '@/components/ChatInput';

function generateId() {
  return Math.random().toString(36).slice(2, 10);
}

function now() {
  const d = new Date();
  return d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0');
}

async function streamAgentResponse(
  agentId: string,
  chatHistory: { role: string; content: string }[],
  topic: string,
  onChunk: (text: string) => void,
): Promise<string> {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ agentId, messages: chatHistory, topic }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`API error: ${err}`);
  }

  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let fullText = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const chunk = decoder.decode(value);
    const lines = chunk.split('\n').filter((l) => l.startsWith('data: '));

    for (const line of lines) {
      const data = line.slice(6);
      if (data === '[DONE]') continue;
      try {
        const parsed = JSON.parse(data);
        fullText += parsed.text;
        onChunk(fullText);
      } catch {
        // skip malformed chunks
      }
    }
  }

  return fullText;
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [topic, setTopic] = useState('New Discussion');
  const [chatExpanded, setChatExpanded] = useState(false);
  const [activeMode, setActiveMode] = useState<ActionMode>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [dmTarget, setDmTarget] = useState<string | null>(null);
  const [activeSeat, setActiveSeat] = useState<string | null>(null);
  const [typingAgent, setTypingAgent] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [inputPlaceholder, setInputPlaceholder] = useState('Type a message or @mention an agent...');

  const addMessage = useCallback((msg: Omit<Message, 'id'>) => {
    setMessages((prev) => [...prev, { ...msg, id: generateId() }]);
  }, []);

  // Build chat history for Claude API from messages
  const buildChatHistory = useCallback((forAgent: string, userQuestion: string) => {
    const recentMessages = messages.slice(-10);
    const history: { role: string; content: string }[] = [];

    for (const msg of recentMessages) {
      if (msg.type === 'system') continue;
      const agent = msg.agentId === 'user' ? USER_AGENT : AGENTS[msg.agentId];
      if (!agent) continue;
      history.push({
        role: msg.agentId === forAgent ? 'assistant' : 'user',
        content: `[${agent.name}]: ${msg.text.replace(/<[^>]*>/g, '')}`,
      });
    }

    history.push({ role: 'user', content: userQuestion });
    return history;
  }, [messages]);

  const handleAskTable = useCallback(async (question: string) => {
    if (isProcessing) return;
    setIsProcessing(true);

    // Set topic if it's the first real message
    if (messages.filter((m) => m.type !== 'system').length === 0) {
      setTopic(question.length > 40 ? question.slice(0, 40) + '...' : question);
    }

    addMessage({ agentId: 'user', text: question, timestamp: now(), type: 'message' });

    // Coordinator introduces
    setTypingAgent('coordinator');
    const coordHistory = buildChatHistory('coordinator', `The user asks: "${question}". Briefly acknowledge this question and say you'll ask each analyst to weigh in. Keep it to 1-2 sentences.`);
    const coordIntroId = generateId();
    setMessages((prev) => [...prev, { id: coordIntroId, agentId: 'coordinator', text: '', timestamp: now(), type: 'message' }]);

    await streamAgentResponse('coordinator', coordHistory, topic, (text) => {
      setMessages((prev) => prev.map((m) => m.id === coordIntroId ? { ...m, text } : m));
    });
    setTypingAgent(null);

    // Each analyst responds
    const analysts: AgentId[] = ['current', 'history', 'strategic'];
    for (const analystId of analysts) {
      setTypingAgent(analystId);
      const history = buildChatHistory(analystId, `Topic: "${question}". Provide your analysis from your specific perspective. Be concise and substantive (2-3 paragraphs).`);
      const msgId = generateId();
      setMessages((prev) => [...prev, { id: msgId, agentId: analystId, text: '', timestamp: now(), type: 'message' }]);

      await streamAgentResponse(analystId, history, topic, (text) => {
        setMessages((prev) => prev.map((m) => m.id === msgId ? { ...m, text } : m));
      });
      setTypingAgent(null);
    }

    // Coordinator synthesizes
    setTypingAgent('coordinator');
    const synthHistory = buildChatHistory('coordinator', `All analysts have contributed. Provide a SYNTHESIS integrating their perspectives. Key takeaway first, then convergence/divergence points, then watchpoints. Be concise but thorough.`);
    const synthId = generateId();
    setMessages((prev) => [...prev, { id: synthId, agentId: 'coordinator', text: '', timestamp: now(), type: 'synthesis' }]);

    await streamAgentResponse('coordinator', synthHistory, topic, (text) => {
      setMessages((prev) => prev.map((m) => m.id === synthId ? { ...m, text } : m));
    });
    setTypingAgent(null);
    setIsProcessing(false);
  }, [isProcessing, messages, addMessage, buildChatHistory, topic]);

  const handleDm = useCallback(async (question: string) => {
    if (isProcessing || !dmTarget) return;
    setIsProcessing(true);

    addMessage({ agentId: 'user', text: question, timestamp: now(), type: 'dm' });

    setTypingAgent(dmTarget);
    const history = buildChatHistory(dmTarget, question);
    const msgId = generateId();
    setMessages((prev) => [...prev, { id: msgId, agentId: dmTarget!, text: '', timestamp: now(), type: 'dm' }]);

    await streamAgentResponse(dmTarget, history, topic, (text) => {
      setMessages((prev) => prev.map((m) => m.id === msgId ? { ...m, text } : m));
    });
    setTypingAgent(null);
    setIsProcessing(false);
  }, [isProcessing, dmTarget, addMessage, buildChatHistory, topic]);

  const handlePoll = useCallback(async () => {
    if (isProcessing) return;
    setIsProcessing(true);

    addMessage({ agentId: 'user', text: 'Poll initiated', timestamp: now(), type: 'system' });

    const analysts: AgentId[] = ['current', 'history', 'strategic'];
    const pollResults: { agentId: string; answer: string }[] = [];

    for (const analystId of analysts) {
      setTypingAgent(analystId);
      const history = buildChatHistory(analystId, `Based on the current discussion, provide a one-line assessment. Format: "[Risk/Position] - [one sentence reason]". Be specific and concise.`);

      let fullText = '';
      await streamAgentResponse(analystId, history, topic, (text) => { fullText = text; });
      pollResults.push({ agentId: analystId, answer: fullText.replace(/<[^>]*>/g, '').trim() });
      setTypingAgent(null);
    }

    addMessage({ agentId: 'coordinator', text: 'Poll results:', timestamp: now(), type: 'poll', pollResults });
    setIsProcessing(false);
  }, [isProcessing, addMessage, buildChatHistory, topic]);

  const handleExport = useCallback(async () => {
    const res = await fetch('/api/export', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, topic }),
    });

    const blob = await res.blob();
    const filename = res.headers.get('Content-Disposition')?.match(/filename="(.+)"/)?.[1] || 'roundtable.docx';

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);

    addMessage({ agentId: 'user', text: `Exported: ${filename}`, timestamp: now(), type: 'system' });
  }, [messages, topic, addMessage]);

  const handleAction = useCallback((action: ActionMode) => {
    if (isPaused && action !== 'pause') return;

    switch (action) {
      case 'ask':
        setActiveMode('ask');
        setDmTarget(null);
        setInputPlaceholder('Ask the entire table a question...');
        break;
      case 'dm':
        setActiveMode('dm');
        if (!dmTarget) {
          addMessage({ agentId: 'user', text: 'Click an agent to start a direct message', timestamp: now(), type: 'system' });
        }
        setInputPlaceholder(dmTarget ? `Message ${AGENTS[dmTarget]?.name} directly...` : 'Select an agent first...');
        break;
      case 'poll':
        setActiveMode(null);
        handlePoll();
        break;
      case 'pause':
        setIsPaused(!isPaused);
        addMessage({ agentId: 'user', text: isPaused ? 'Discussion resumed' : 'Discussion paused', timestamp: now(), type: 'system' });
        break;
      case 'export':
        setActiveMode(null);
        if (messages.length > 0) handleExport();
        break;
      case 'newtopic':
        setActiveMode(null);
        setMessages([]);
        setTopic('New Discussion');
        setDmTarget(null);
        setActiveSeat(null);
        setInputPlaceholder('Set the topic for the roundtable...');
        break;
    }
  }, [isPaused, dmTarget, addMessage, handlePoll, handleExport, messages.length]);

  const handleSeatClick = useCallback((agentId: string) => {
    setActiveSeat(agentId);
    if (activeMode === 'dm') {
      setDmTarget(agentId);
      setInputPlaceholder(`Message ${AGENTS[agentId]?.name} directly...`);
    }
  }, [activeMode]);

  const handleSend = useCallback((text: string) => {
    if (activeMode === 'dm' && dmTarget) {
      handleDm(text);
    } else {
      handleAskTable(text);
    }
  }, [activeMode, dmTarget, handleDm, handleAskTable]);

  return (
    <div className="h-screen bg-gray-50 relative overflow-hidden">
      {/* Header */}
      <div className="fixed top-0 left-0 right-0 flex items-center justify-between px-7 py-3 bg-white/85 backdrop-blur-md border-b border-gray-200 z-50">
        <h1 className="text-base font-semibold tracking-wide">
          <span className="text-amber-500">&#9670;</span> Geopolitics Roundtable
        </h1>
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <div className={`w-2 h-2 rounded-full ${isPaused ? 'bg-red-500' : 'bg-green-500'}`} />
          {isPaused ? 'Paused' : 'Session Active'}
        </div>
      </div>

      {/* Roundtable */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="relative w-[700px] h-[700px]">
          {/* Connection lines */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none z-[1]" viewBox="0 0 700 700">
            {[
              [350, 210, 350, 100], [470, 240, 530, 170], [490, 350, 600, 350], [470, 460, 530, 530],
              [350, 490, 350, 600], [230, 460, 170, 530], [210, 350, 100, 350], [230, 240, 170, 170],
            ].map(([x1, y1, x2, y2], i) => (
              <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#d0d3dc" strokeWidth="1.5" opacity="0.35" />
            ))}
          </svg>

          {/* Table surface */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[380px] h-[380px] rounded-full bg-gradient-to-b from-white to-gray-100 border-2 border-gray-200 shadow-lg" />

          {/* Chat overlay */}
          <ChatOverlay
            messages={messages}
            topic={topic}
            expanded={chatExpanded}
            onToggle={() => setChatExpanded(!chatExpanded)}
            typingAgent={typingAgent}
          />

          {/* Agent seats */}
          {Object.values(AGENTS).map((agent) => (
            <Seat
              key={agent.id}
              agent={agent}
              position={agent.position}
              isActive={activeSeat === agent.id}
              onClick={() => handleSeatClick(agent.id)}
            />
          ))}

          {/* User seat */}
          <Seat agent={{ ...USER_AGENT, systemPrompt: '', shortName: 'You' }} position={USER_AGENT.position} />

          {/* Empty seats */}
          {EMPTY_SEATS.map((pos) => (
            <Seat key={`empty-${pos}`} isEmpty position={pos} />
          ))}
        </div>
      </div>

      {/* Pause overlay */}
      {isPaused && (
        <div className="fixed inset-0 bg-white/75 backdrop-blur-sm z-40 flex items-center justify-center">
          <div className="text-red-500 bg-white px-8 py-4 rounded-xl border-2 border-red-500 text-base font-bold uppercase tracking-widest shadow-lg">
            &#9208; Discussion Paused
          </div>
        </div>
      )}

      {/* Action panel */}
      <ActionPanel activeMode={activeMode} isPaused={isPaused} onAction={handleAction} />

      {/* Input */}
      <ChatInput
        placeholder={inputPlaceholder}
        dmTarget={dmTarget}
        onSend={handleSend}
        onClearDm={() => { setDmTarget(null); setInputPlaceholder('Type a message or @mention an agent...'); }}
        disabled={isPaused || isProcessing}
      />
    </div>
  );
}
