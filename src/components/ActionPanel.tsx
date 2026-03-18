'use client';

import { ActionMode } from '@/lib/types';

interface ActionPanelProps {
  activeMode: ActionMode;
  isPaused: boolean;
  onAction: (action: ActionMode) => void;
}

const ACTIONS: { id: ActionMode; icon: string; label: string }[] = [
  { id: 'ask', icon: '\uD83D\uDCE3', label: 'Ask the Table' },
  { id: 'dm', icon: '\uD83D\uDCAC', label: 'Direct Message' },
  { id: 'poll', icon: '\u2611\uFE0F', label: 'Poll the Table' },
  { id: 'pause', icon: '\u23F8\uFE0F', label: 'Pause' },
  { id: 'export', icon: '\uD83D\uDCC4', label: 'Export' },
  { id: 'newtopic', icon: '\u2795', label: 'New Topic' },
];

export default function ActionPanel({ activeMode, isPaused, onAction }: ActionPanelProps) {
  return (
    <div className="fixed bottom-6 left-6 flex flex-col gap-2 z-50">
      {ACTIONS.map((action) => {
        const isActive = activeMode === action.id;
        const isPausedBtn = action.id === 'pause' && isPaused;

        return (
          <button
            key={action.id}
            onClick={() => onAction(action.id)}
            className={`
              group relative w-12 h-12 rounded-[14px] border-[1.5px] flex items-center justify-center
              text-lg transition-all duration-200 shadow-sm
              ${isPausedBtn
                ? 'bg-red-500 border-red-500 text-white shadow-red-200'
                : isActive
                  ? 'bg-blue-500 border-blue-500 text-white shadow-blue-200'
                  : 'bg-white border-gray-200 text-gray-800 hover:bg-blue-500 hover:border-blue-500 hover:text-white hover:scale-105 hover:shadow-md'
              }
            `}
          >
            {action.icon}
            <span className="
              absolute left-[calc(100%+10px)] top-1/2 -translate-y-1/2
              bg-gray-800 text-white text-[11px] font-medium px-2.5 py-1 rounded-md
              whitespace-nowrap opacity-0 -translate-x-1.5
              group-hover:opacity-100 group-hover:translate-x-0
              transition-all duration-200 pointer-events-none
            ">
              {action.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
