import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useStore } from '../stores/store';
import { PlaybackControls } from './Controls/PlaybackControls';
import { SessionManager, SaveSessionModal } from './SessionManager/SessionManager';
import { ExamplesModal } from './Examples/ExamplesModal';
import { GitHubIcon } from './GitHubIcon';
import {
    Play,
    SquareActivity,
    CheckCircle2,
    Footprints,
    AlertCircle,
    ChevronDown,
    FolderOpen,
    Save,
    Sparkles
} from 'lucide-react';
import './Header.css';

export function Header() {
    const navigate = useNavigate();
    const { code, language, setLanguage, visualize, execute, flowGraph, trace, runError } = useStore();
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const [isSessionManagerOpen, setIsSessionManagerOpen] = useState(false);
    const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
    const [isExamplesOpen, setIsExamplesOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!isDropdownOpen) return;
        const handleOutsideClick = (e: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
                setIsDropdownOpen(false);
            }
        };
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setIsDropdownOpen(false);
        };
        document.addEventListener('mousedown', handleOutsideClick);
        window.addEventListener('keydown', handleEscape);
        return () => {
            document.removeEventListener('mousedown', handleOutsideClick);
            window.removeEventListener('keydown', handleEscape);
        };
    }, [isDropdownOpen]);

    const handleVisualize = () => {
        visualize();
    };

    const getLangShortName = (lang: string) => {
        switch (lang) {
            case 'javascript': return 'JS';
            case 'python': return 'PY';
            case 'c': return 'C';
            case 'java': return 'Java';
            default: return 'JS';
        }
    };

    const getLangFullName = (lang: string) => {
        switch (lang) {
            case 'javascript': return 'JavaScript';
            case 'python': return 'Python';
            case 'c': return 'C';
            case 'java': return 'Java';
            default: return 'JavaScript';
        }
    };

    const getLangIcon = (lang: string) => {
        switch (lang) {
            case 'javascript': return '🟨';
            case 'python': return '🐍';
            case 'c': return '🔵';
            case 'java': return '☕';
            default: return '🟨';
        }
    };

    return (
        <>
            <header className="header">
                {/* LEFT SECTION: Brand & File Controls */}
                <div className="header__left">
                    <div className="header__brand" onClick={() => navigate('/')} title="Back to Home">
                        <motion.div
                            className="header__logo"
                            whileHover={{ rotate: 360 }}
                            transition={{ duration: 0.5 }}
                        >
                            🌊
                        </motion.div>
                        <h1 className="header__title">
                            Code<span className="header__title-accent">Flow</span>
                        </h1>
                        <span className="header__version">v1.1</span>
                    </div>

                    <div className="header__divider"></div>

                    <div className="header__file-controls">
                        <button
                            className="action-btn action-btn--examples"
                            onClick={() => setIsExamplesOpen(true)}
                            title="Browse Algorithm Library & Examples"
                        >
                            <Sparkles size={15} />
                            <span className="action-btn__text">Examples</span>
                        </button>
                        <button
                            className="action-btn action-btn--secondary"
                            onClick={() => setIsSessionManagerOpen(true)}
                            title="Manage Saved Sessions"
                        >
                            <FolderOpen size={15} />
                            <span className="action-btn__text desktop-only">Sessions</span>
                        </button>
                        <button
                            className="action-btn action-btn--secondary"
                            onClick={() => setIsSaveModalOpen(true)}
                            title="Save Current Session"
                        >
                            <Save size={15} />
                            <span className="action-btn__text desktop-only">Save</span>
                        </button>
                    </div>
                </div>

                {/* CENTER SECTION: Playback Controls (Adaptive) */}
                <div className="header__center">
                    <PlaybackControls />
                </div>

                {/* RIGHT SECTION: Controls & Status */}
                <div className="header__right">
                    <div className="header__controls">
                        {/* Language Selector */}
                        <div className="language-selector" ref={dropdownRef}>
                            <button
                                className="language-dropdown-trigger"
                                onClick={() => setIsDropdownOpen((prev) => !prev)}
                                title="Change programming language"
                            >
                                <span className="language-icon">{getLangIcon(language)}</span>
                                <span className="language-name language-name--full">{getLangFullName(language)}</span>
                                <span className="language-name language-name--short">{getLangShortName(language)}</span>
                                <ChevronDown size={13} className={`dropdown-arrow ${isDropdownOpen ? 'open' : ''}`} />
                            </button>

                            {isDropdownOpen && (
                                <div className="language-dropdown-menu">
                                    <button
                                        className={`language-option ${language === 'javascript' ? 'active' : ''}`}
                                        onClick={() => {
                                            setLanguage('javascript');
                                            setIsDropdownOpen(false);
                                        }}
                                    >
                                        <span className="language-icon">🟨</span>
                                        <span>JavaScript</span>
                                    </button>
                                    <button
                                        className={`language-option ${language === 'python' ? 'active' : ''}`}
                                        onClick={() => {
                                            setLanguage('python');
                                            setIsDropdownOpen(false);
                                        }}
                                    >
                                        <span className="language-icon">🐍</span>
                                        <span>Python</span>
                                    </button>
                                    <button
                                        className={`language-option ${language === 'c' ? 'active' : ''}`}
                                        onClick={() => {
                                            setLanguage('c');
                                            setIsDropdownOpen(false);
                                        }}
                                    >
                                        <span className="language-icon">🔵</span>
                                        <span>C</span>
                                    </button>
                                    <button
                                        className={`language-option ${language === 'java' ? 'active' : ''}`}
                                        onClick={() => {
                                            setLanguage('java');
                                            setIsDropdownOpen(false);
                                        }}
                                    >
                                        <span className="language-icon">☕</span>
                                        <span>Java</span>
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Action Buttons */}
                        <div className="header__buttons">
                            <motion.button
                                className="action-btn action-btn--visualize"
                                onClick={handleVisualize}
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                title="Generate Flowchart & Execute Trace"
                            >
                                <SquareActivity size={14} />
                                <span className="btn-label-desktop">Visualize</span>
                                <span className="btn-label-mobile">Viz</span>
                            </motion.button>

                            <motion.button
                                className="action-btn action-btn--run"
                                onClick={execute}
                                disabled={!code.trim()}
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                title={!code.trim() ? 'Enter code first' : 'Run Code & Print Output Instantly (Ctrl+Enter)'}
                            >
                                <Play size={13} fill="currentColor" />
                                <span>Run</span>
                            </motion.button>
                        </div>
                    </div>

                    {/* Status Badges */}
                    <div className="header__status">
                        {flowGraph && (
                            <span className="status-badge status-badge--success" title="AST Parsed Successfully">
                                <CheckCircle2 size={12} strokeWidth={2.5} />
                                <span className="status-badge__label">Parsed</span>
                            </span>
                        )}
                        {trace && !trace.hasError && (
                            <span className="status-badge status-badge--info" title={`Execution completed in ${trace.totalSteps} steps`}>
                                <Footprints size={12} strokeWidth={2.5} />
                                <span className="status-badge__label">{trace.totalSteps} steps</span>
                            </span>
                        )}
                        {(trace?.hasError || Boolean(runError)) && (
                            <span className="status-badge status-badge--error" title={runError || trace?.errorMessage || 'Execution Error'}>
                                <AlertCircle size={12} strokeWidth={2.5} />
                                <span className="status-badge__label">Error</span>
                            </span>
                        )}
                    </div>

                    <a
                        href="https://github.com/Shabari-K-S/codeflow"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="action-btn action-btn--github"
                        title="Star or Contribute on GitHub"
                        aria-label="GitHub Repository"
                    >
                        <GitHubIcon size={15} />
                    </a>
                </div>
            </header>

            <SessionManager isOpen={isSessionManagerOpen} onClose={() => setIsSessionManagerOpen(false)} />
            <SaveSessionModal isOpen={isSaveModalOpen} onClose={() => setIsSaveModalOpen(false)} />
            <ExamplesModal isOpen={isExamplesOpen} onClose={() => setIsExamplesOpen(false)} />
        </>
    );
}
