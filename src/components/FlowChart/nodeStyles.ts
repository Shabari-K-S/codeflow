export interface NodePaletteEntry {
    bg: string;
    inactiveBg: string;
    border: string;
    accent: string;
    glow: string;
    text: string;
    icon: string;
}

export const NODE_PALETTE: Record<string, NodePaletteEntry> = {
    start: {
        bg: '#065f46',
        inactiveBg: '#064e3b',
        border: '#10b981',
        accent: '#34d399',
        glow: 'rgba(16, 185, 129, 0.4)',
        text: '#6ee7b7',
        icon: '▶',
    },
    end: {
        bg: '#991b1b',
        inactiveBg: '#7f1d1d',
        border: '#ef4444',
        accent: '#f87171',
        glow: 'rgba(239, 68, 68, 0.4)',
        text: '#fca5a5',
        icon: '■',
    },
    decision: {
        bg: '#92400e',
        inactiveBg: '#451a03',
        border: '#f59e0b',
        accent: '#fbbf24',
        glow: 'rgba(245, 158, 11, 0.45)',
        text: '#fde68a',
        icon: '◇',
    },
    loop: {
        bg: '#1e40af',
        inactiveBg: '#172554',
        border: '#3b82f6',
        accent: '#60a5fa',
        glow: 'rgba(59, 130, 246, 0.45)',
        text: '#93c5fd',
        icon: '↻',
    },
    function: {
        bg: '#6b21a8',
        inactiveBg: '#3b0764',
        border: '#a855f7',
        accent: '#c084fc',
        glow: 'rgba(168, 85, 247, 0.45)',
        text: '#e9d5ff',
        icon: 'ƒ',
    },
    call: {
        bg: '#1e3a8a',
        inactiveBg: '#1e293b',
        border: '#60a5fa',
        accent: '#38bdf8',
        glow: 'rgba(96, 165, 250, 0.4)',
        text: '#bae6fd',
        icon: '➔',
    },
    return: {
        bg: '#9d174d',
        inactiveBg: '#500724',
        border: '#ec4899',
        accent: '#f472b6',
        glow: 'rgba(236, 72, 153, 0.4)',
        text: '#fbcfe8',
        icon: '↵',
    },
    process: {
        bg: '#1e3a5f',
        inactiveBg: '#1e293b',
        border: '#64748b',
        accent: '#38bdf8',
        glow: 'rgba(56, 189, 248, 0.3)',
        text: '#7dd3fc',
        icon: '▸',
    },
    input: {
        bg: '#0c4a6e',
        inactiveBg: '#1e293b',
        border: '#38bdf8',
        accent: '#38bdf8',
        glow: 'rgba(56, 189, 248, 0.35)',
        text: '#7dd3fc',
        icon: '⇥',
    },
    output: {
        bg: '#065f46',
        inactiveBg: '#064e3b',
        border: '#34d399',
        accent: '#34d399',
        glow: 'rgba(52, 211, 153, 0.35)',
        text: '#6ee7b7',
        icon: '⇤',
    },
    default: {
        bg: '#1e3a5f',
        inactiveBg: '#1e293b',
        border: '#64748b',
        accent: '#38bdf8',
        glow: 'rgba(56, 189, 248, 0.3)',
        text: '#7dd3fc',
        icon: '▸',
    }
};

export function getNodeStyle(type: string): NodePaletteEntry {
    return NODE_PALETTE[type] || NODE_PALETTE.default;
}
