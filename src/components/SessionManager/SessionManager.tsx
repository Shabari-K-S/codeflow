import { useState, useEffect } from 'react';
import { useSessionStore, type SavedSession } from '../../stores/sessionStore';
import { useStore } from '../../stores/store';
import { X, Save, Trash2, Play } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import './SessionManager.css';

interface SessionManagerProps {
    isOpen: boolean;
    onClose: () => void;
}

export function SessionManager({ isOpen, onClose }: SessionManagerProps) {
    const { sessions, deleteSession, loadSession, currentSessionId, setCurrentSessionId } = useSessionStore();
    const { loadSessionState } = useStore();
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        if (!isOpen) return;
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleEscape);
        return () => window.removeEventListener('keydown', handleEscape);
    }, [isOpen, onClose]);

    const handleLoad = (id: string) => {
        const session = loadSession(id);
        if (session) {
            loadSessionState(session.code, session.language, session.breakpoints);
            setCurrentSessionId(id);
            onClose();
        }
    };

    const handleDelete = (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        if (confirm('Are you sure you want to delete this session?')) {
            deleteSession(id);
        }
    };

    const filteredSessions = sessions.filter((s: SavedSession) =>
        s.name.toLowerCase().includes(searchTerm.toLowerCase())
    ).sort((a: SavedSession, b: SavedSession) => b.updatedAt - a.updatedAt);

    const containerVariants = {
        hidden: { opacity: 0 },
        show: {
            opacity: 1,
            transition: {
                staggerChildren: 0.05
            }
        }
    };

    const itemVariants = {
        hidden: { opacity: 0, x: -20 },
        show: { opacity: 1, x: 0 }
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    className="session-manager-overlay"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={onClose}
                >
                    <motion.div
                        className="session-manager-modal"
                        initial={{ scale: 0.95, opacity: 0, y: 20 }}
                        animate={{ scale: 1, opacity: 1, y: 0 }}
                        exit={{ scale: 0.95, opacity: 0, y: 20 }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="session-manager-header">
                            <h2>Saved Sessions</h2>
                            <button className="close-btn" onClick={onClose}>
                                <X size={20} />
                            </button>
                        </div>

                        <div className="session-search">
                            <input
                                type="text"
                                placeholder="Search sessions..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                autoFocus
                            />
                        </div>

                        <motion.div
                            className="session-list"
                            variants={containerVariants}
                            initial="hidden"
                            animate="show"
                        >
                            {filteredSessions.length === 0 ? (
                                <div className="empty-state">
                                    <p>No sessions found.</p>
                                </div>
                            ) : (
                                filteredSessions.map((session: SavedSession) => (
                                    <motion.div
                                        key={session.id}
                                        variants={itemVariants}
                                        className={`session-item ${currentSessionId === session.id ? 'active' : ''}`}
                                        onClick={() => handleLoad(session.id)}
                                        layoutId={session.id}
                                    >
                                        <div className="session-info">
                                            <h3>{session.name}</h3>
                                            <div className="session-meta">
                                                <span className="language-tag">{session.language}</span>
                                                <span className="date">
                                                    {new Date(session.updatedAt).toLocaleDateString()}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="session-actions">
                                            <button
                                                className="load-btn"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleLoad(session.id);
                                                }}
                                                title="Load Session"
                                            >
                                                <Play size={16} fill="currentColor" />
                                            </button>
                                            <button
                                                className="delete-btn"
                                                onClick={(e) => handleDelete(session.id, e)}
                                                title="Delete Session"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </motion.div>
                                ))
                            )}
                        </motion.div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}

export function SaveSessionModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
    const [name, setName] = useState('');
    const { createSession, updateSession, currentSessionId, sessions } = useSessionStore();
    const { code, language, breakpoints } = useStore();

    useEffect(() => {
        if (!isOpen) {
            setName('');
            return;
        }
        const currentSession = currentSessionId
            ? sessions.find((s: SavedSession) => s.id === currentSessionId)
            : undefined;
        setName(currentSession?.name ?? '');

        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleEscape);
        return () => window.removeEventListener('keydown', handleEscape);
    }, [isOpen, currentSessionId, sessions, onClose]);

    const handleSave = () => {
        const trimmedName = name.trim();
        if (!trimmedName) return;

        // Check if updating existing current session
        if (currentSessionId) {
            const currentSession = sessions.find((s: SavedSession) => s.id === currentSessionId);
            if (currentSession && currentSession.name === trimmedName) {
                updateSession(currentSessionId, code, language, Array.from(breakpoints));
                setName('');
                onClose();
                return;
            }
        }

        createSession(trimmedName, code, language, Array.from(breakpoints));
        setName('');
        onClose();
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    className="session-manager-overlay"
                    onClick={onClose}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                >
                    <motion.div
                        className="session-manager-modal save-modal"
                        onClick={e => e.stopPropagation()}
                        initial={{ scale: 0.9, opacity: 0, y: 20 }}
                        animate={{ scale: 1, opacity: 1, y: 0 }}
                        exit={{ scale: 0.9, opacity: 0, y: 20 }}
                    >
                        <div className="session-manager-header">
                            <h2>Save Session</h2>
                            <button className="close-btn" onClick={onClose}>
                                <X size={20} />
                            </button>
                        </div>
                        <div className="save-form">
                            <div className="save-icon-container">
                                <motion.div
                                    initial={{ scale: 0 }}
                                    animate={{ scale: 1 }}
                                    transition={{ delay: 0.2, type: "spring" }}
                                >
                                    <Save size={48} strokeWidth={1} />
                                </motion.div>
                            </div>
                            <input
                                type="text"
                                placeholder="Enter session name..."
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                autoFocus
                                onKeyDown={(e) => e.key === 'Enter' && handleSave()}
                            />
                            <div className="modal-actions">
                                <button onClick={onClose} className="cancel-btn">Cancel</button>
                                <button onClick={handleSave} className="save-btn" disabled={!name.trim()}>
                                    Save Session
                                </button>
                            </div>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
