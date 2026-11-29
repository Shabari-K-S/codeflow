import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Sparkles, ArrowRight } from 'lucide-react';
import { CODE_EXAMPLES, type CodeExample } from '../../data/examples';
import { useStore } from '../../stores/store';
import { useSessionStore } from '../../stores/sessionStore';
import './ExamplesModal.css';

interface ExamplesModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export function ExamplesModal({ isOpen, onClose }: ExamplesModalProps) {
    const { setCode, setLanguage, visualize } = useStore();
    const setCurrentSessionId = useSessionStore((s) => s.setCurrentSessionId);
    const [selectedLanguage, setSelectedLanguage] = useState<string>('all');

    useEffect(() => {
        if (!isOpen) return;
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleEscape);
        return () => window.removeEventListener('keydown', handleEscape);
    }, [isOpen, onClose]);

    const filteredExamples = CODE_EXAMPLES.filter((ex) => {
        const matchesLang = selectedLanguage === 'all' || ex.language === selectedLanguage;
        return matchesLang;
    });

    const handleSelectExample = (example: CodeExample) => {
        setCurrentSessionId(null);
        setLanguage(example.language);
        setCode(example.code);
        visualize();
        onClose();
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    className="examples-modal-backdrop"
                    onClick={onClose}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18 }}
                >
                    <motion.div
                        className="examples-modal"
                        onClick={(e) => e.stopPropagation()}
                        initial={{ opacity: 0, scale: 0.95, y: 10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 10 }}
                        transition={{ duration: 0.2, ease: 'easeOut' }}
                    >
                        <div className="examples-modal__header">
                            <div className="examples-modal__title-group">
                                <div className="examples-modal__icon">
                                    <Sparkles size={20} />
                                </div>
                                <div>
                                    <h3>Algorithm & Code Library</h3>
                                    <p>Load pre-configured algorithms with real-time AST flowchart tracing</p>
                                </div>
                            </div>
                            <button className="examples-modal__close-btn" onClick={onClose}>
                                <X size={18} />
                            </button>
                        </div>

                        {/* Filter Pills */}
                        <div className="examples-modal__filters">
                            <div className="filter-group">
                                <span className="filter-label">Language:</span>
                                {['all', 'javascript', 'python', 'c', 'java'].map((lang) => (
                                    <button
                                        key={lang}
                                        className={`filter-pill ${selectedLanguage === lang ? 'active' : ''}`}
                                        onClick={() => setSelectedLanguage(lang)}
                                    >
                                        {lang === 'all' ? 'All' : lang === 'javascript' ? 'JavaScript' : lang === 'python' ? 'Python' : lang === 'java' ? 'Java' : 'C'}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Example Cards Grid */}
                        <div className="examples-modal__grid">
                            {filteredExamples.map((ex) => (
                                <div
                                    key={ex.id}
                                    className="example-card"
                                    onClick={() => handleSelectExample(ex)}
                                >
                                    <div className="example-card__top">
                                        <span className={`lang-badge lang-badge--${ex.language}`}>
                                            {ex.language.toUpperCase()}
                                        </span>
                                        <span className="category-badge">{ex.category}</span>
                                    </div>

                                    <h4 className="example-card__name">{ex.name}</h4>
                                    <p className="example-card__desc">{ex.description}</p>

                                    <div className="example-card__footer">
                                        <span className="load-text">Load & Visualize</span>
                                        <ArrowRight size={14} className="arrow-icon" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
