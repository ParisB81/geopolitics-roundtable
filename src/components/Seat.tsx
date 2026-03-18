'use client';

import { Agent } from '@/lib/agents';

interface SeatProps {
  agent?: Agent & { isUser?: boolean };
  isEmpty?: boolean;
  position: number;
  isActive?: boolean;
  onClick?: () => void;
}

// Positions around the circle (percentage-based for responsiveness)
const SEAT_POSITIONS: Record<number, { top: string; left: string }> = {
  0: { top: '4%', left: '50%' },
  1: { top: '15%', left: '82%' },
  2: { top: '47%', left: '94%' },
  3: { top: '78%', left: '82%' },
  4: { top: '90%', left: '50%' },
  5: { top: '78%', left: '18%' },
  6: { top: '47%', left: '6%' },
  7: { top: '15%', left: '18%' },
};

export default function Seat({ agent, isEmpty, position, isActive, onClick }: SeatProps) {
  const pos = SEAT_POSITIONS[position];

  if (isEmpty) {
    return (
      <div
        className="absolute -translate-x-1/2 -translate-y-1/2 text-center w-20"
        style={{ top: pos.top, left: pos.left }}
      >
        <div className="w-16 h-16 mx-auto rounded-full border-[2.5px] border-dashed border-gray-300 opacity-40" />
        <div className="mt-1.5 text-[11px] text-gray-400 font-medium">Empty</div>
      </div>
    );
  }

  if (!agent) return null;

  return (
    <div
      className="absolute -translate-x-1/2 -translate-y-1/2 text-center w-20 z-[3]"
      style={{ top: pos.top, left: pos.left }}
    >
      <div
        onClick={onClick}
        className={`
          w-16 h-16 mx-auto rounded-full flex items-center justify-center text-white text-[26px]
          shadow-md transition-all duration-200
          ${onClick ? 'cursor-pointer hover:scale-110 hover:shadow-lg' : ''}
          ${isActive ? 'scale-115 shadow-xl ring-4 ring-black/10' : ''}
        `}
        style={{ backgroundColor: agent.color }}
      >
        {agent.icon}
      </div>
      <div className="mt-1.5 text-[11px] font-semibold text-gray-800 leading-tight">
        {agent.shortName?.split(' ').length > 1 ? (
          <>
            {agent.shortName.split(' ').slice(0, -1).join(' ')}
            <br />
            {agent.shortName.split(' ').slice(-1)}
          </>
        ) : (
          agent.shortName
        )}
      </div>
    </div>
  );
}
