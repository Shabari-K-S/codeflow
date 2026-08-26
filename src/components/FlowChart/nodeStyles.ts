export const NODE_PALETTE: Record<string, { bg: string; border: string; glow: string; text: string; icon: string }> = {
    start: {
        bg: '#064e3b',
        border: '#10b981',
        glow: 'rgba(16, 185, 129, 0.4)',
        text: '#6ee7b7',
        icon: '▶',
    },
    end: {
        bg: '#7f1d1d',
        border: '#ef4444',
        glow: 'rgba(239, 68, 68, 0.4)',
        text: '#fca5a5',
        icon: '■',
    },
    decision: {
        bg: '#78350f',
        border: '#f59e0b',
        glow: 'rgba(245, 158, 11, 0.45)',
        text: '#fde68a',
        icon: '◇',
    },
    loop: {
        bg: '#1e3a8a',
        border: '#3b82f6',
        glow: 'rgba(59, 130, 246, 0.45)',
        text: '#93c5fd',
        icon: '↻',
    },
    function: {
        bg: '#581c87',
        border: '#a855f7',
        glow: 'rgba(168, 85, 247, 0.45)',
        text: '#d8b4fe',
        icon: 'ƒ(x)',
    },
    call: {
        bg: '#1e293b',
        border: '#60a5fa',
        glow: 'rgba(96, 165, 250, 0.4)',
        text: '#93c5fd',
        icon: '➔',
    },
    return: {
        bg: '#831843',
        border: '#ec4899',
        glow: 'rgba(236, 72, 153, 0.4)',
        text: '#fbcfe8',
        icon: '↵',
    },
    process: {
        bg: '#1e293b',
        border: '#475569',
        glow: 'rgba(56, 189, 248, 0.3)',
        text: '#e2e8f0',
        icon: '•',
    },
    default: {
        bg: '#1e293b',
        border: '#475569',
        glow: 'rgba(56, 189, 248, 0.3)',
        text: '#e2e8f0',
        icon: '•',
    }
};

export function getNodeStyle(type: string) {
    return NODE_PALETTE[type] || NODE_PALETTE.default;
}
