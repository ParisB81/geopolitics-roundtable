'use client';

import { useEffect, useRef } from 'react';
import { Message } from '@/lib/types';
import { AGENTS, USER_AGENT } from '@/lib/agents';

interface ChatOverlayProps {
  messages: Message[];
  topic: string;
  expanded: boolean;
  onToggle: () => void;
  typingAgent?: string | null;
}

export default function ChatOverlay({ messages, topic, expanded, onToggle, typingAgent }: ChatOverlayProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typingAgent]);

  const getAgent = (id: string) => {
    if (id === 'user') return USER_AGENT;
    return AGENTS[id];
  };

  return (
    <>
      {/* Backdrop */}
      {expanded && (
        <div
          className="fixed inset-0 bg-black/15 backdrop-blur-sm z-[44]"
          onClick={onToggle}
        />
      )}

      {/* Chat panel */}
      <div
        onClick={expanded ? undefined : onToggle}
        className={`
          transition-all duration-[450ms] ease-[cubic-bezier(0.4,0,0.2,1)]
          ${expanded
            ? 'fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100vw-140px)] h-[calc(100vh-120px)] rounded-2xl z-[45] bg-white shadow-2xl border border-gray-200'
            : 'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[340px] h-[340px] rounded-full overflow-hidden z-[4] cursor-pointer'
          }
        `}
      >
        {/* Expand/collapse hint */}
        <button
          onClick={(e) => { e.stopPropagation(); onToggle(); }}
          className={`
            absolute z-10 rounded-md flex items-center justify-center text-gray-500 transition-opacity
            ${expanded
              ? 'top-5 right-6 w-8 h-8 text-sm bg-black/5 opacity-100 hover:bg-black/10'
              : 'top-2 right-2 w-6 h-6 text-xs bg-black/5 opacity-0 group-hover:opacity-100 hover:opacity-100'
            }
          `}
          style={{ opacity: expanded ? 1 : undefined }}
          onMouseEnter={(e) => { if (!expanded) (e.target as HTMLElement).style.opacity = '1'; }}
          onMouseLeave={(e) => { if (!expanded) (e.target as HTMLElement).style.opacity = '0'; }}
        >
          {expanded ? '\u2715' : '\u26F6'}
        </button>

        {/* Inner content */}
        <div
          className={`
            absolute flex flex-col overflow-hidden
            transition-all duration-[450ms] ease-[cubic-bezier(0.4,0,0.2,1)]
            ${expanded ? 'inset-0 p-5' : 'top-9 left-9 right-9 bottom-9'}
          `}
        >
          {/* Header */}
          <div className={`flex items-center justify-between shrink-0 border-b border-gray-200 ${expanded ? 'pb-3 px-1' : 'pb-1.5 px-2.5'}`}>
            <div className={`font-bold uppercase tracking-wider text-gray-800 ${expanded ? 'text-[15px]' : 'text-[11px]'}`}>
              Discussion
            </div>
            <div className={`text-gray-500 bg-gray-100 rounded-lg truncate ${expanded ? 'text-xs px-3 py-1 max-w-none' : 'text-[9px] px-2 py-0.5 max-w-[120px]'}`}>
              {topic}
            </div>
          </div>

          {/* Messages */}
          <div className={`flex-1 overflow-y-auto flex flex-col ${expanded ? 'gap-1 py-3 px-1' : 'gap-px py-1.5 px-1'}`}>
            {messages.map((msg) => {
              if (msg.type === 'system') {
                return (
                  <div key={msg.id} className="flex justify-center py-1">
                    <span className={`text-gray-500 bg-gray-100 rounded-lg border border-gray-200 ${expanded ? 'text-[11px] px-3 py-1' : 'text-[9px] px-2 py-0.5'}`}>
                      {msg.text}
                    </span>
                  </div>
                );
              }

              const agent = getAgent(msg.agentId);
              if (!agent) return null;

              const isSynthesis = msg.type === 'synthesis';
              const isDm = msg.type === 'dm';

              return (
                <div
                  key={msg.id}
                  className={`
                    flex animate-fade-in
                    ${expanded ? 'gap-3 py-2 px-1' : 'gap-2 py-1 px-0.5'}
                    ${isDm ? 'bg-blue-50/60 rounded-lg px-2' : ''}
                  `}
                >
                  {/* Color bar */}
                  <div
                    className={`rounded-sm shrink-0 ${expanded ? 'w-1' : 'w-[3px]'}`}
                    style={{ backgroundColor: agent.color }}
                  />

                  {/* Content */}
                  <div className={`flex-1 min-w-0 ${isSynthesis ? `bg-amber-50 border border-amber-200 rounded-md ${expanded ? 'p-3' : 'p-1.5'}` : ''}`}>
                    <div className={`font-bold flex items-center ${expanded ? 'text-[13px] gap-1.5 mb-1' : 'text-[10px] gap-1 mb-0.5'}`} style={{ color: agent.color }}>
                      <span className={expanded ? 'text-xs' : 'text-[9px]'}>{agent.icon}</span>
                      {agent.name}
                      {isDm && (
                        <span className={`bg-blue-100 text-blue-600 rounded-md font-medium ml-1 ${expanded ? 'text-[10px] px-2 py-0.5' : 'text-[8px] px-1.5 py-px'}`}>
                          DM
                        </span>
                      )}
                      <span className={`text-gray-400 font-normal ml-auto ${expanded ? 'text-[11px]' : 'text-[9px]'}`}>
                        {msg.timestamp}
                      </span>
                    </div>
                    {isSynthesis && (
                      <div className={`uppercase tracking-widest font-bold text-amber-500 ${expanded ? 'text-[10px] mb-1' : 'text-[8px] mb-0.5'}`}>
                        &#9670; Synthesis
                      </div>
                    )}
                    <div
                      className={`text-gray-800 ${expanded ? 'text-sm leading-relaxed' : 'text-[11px] leading-snug'}`}
                      dangerouslySetInnerHTML={{ __html: msg.text }}
                    />
                    {/* Poll results */}
                    {msg.type === 'poll' && msg.pollResults && (
                      <div className={`flex flex-col ${expanded ? 'gap-1.5 mt-2' : 'gap-1 mt-1'}`}>
                        {msg.pollResults.map((pr) => {
                          const prAgent = getAgent(pr.agentId);
                          return (
                            <div key={pr.agentId} className={`flex items-center bg-gray-100 border border-gray-200 rounded-xl ${expanded ? 'gap-2 px-3 py-1.5 text-xs' : 'gap-1 px-2 py-0.5 text-[10px]'}`}>
                              <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: prAgent?.color }} />
                              <span className="text-gray-500">{prAgent?.shortName}:</span>
                              <span className="font-semibold">{pr.answer}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Typing indicator */}
            {typingAgent && (
              <div className={`flex items-center ${expanded ? 'gap-3 py-2' : 'gap-2 py-1'}`}>
                <div className={`rounded-sm shrink-0 ${expanded ? 'w-1 h-5' : 'w-[3px] h-4'}`} style={{ backgroundColor: getAgent(typingAgent)?.color }} />
                <div className="flex items-center gap-1">
                  <div className="flex gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-gray-400 animate-bounce [animation-delay:0s]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-gray-400 animate-bounce [animation-delay:0.15s]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-gray-400 animate-bounce [animation-delay:0.3s]" />
                  </div>
                  <span className={`text-gray-500 ml-1 ${expanded ? 'text-xs' : 'text-[10px]'}`}>
                    {getAgent(typingAgent)?.name} is thinking...
                  </span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>
      </div>
    </>
  );
}
