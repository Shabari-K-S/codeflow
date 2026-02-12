import { useState } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '../stores/store';
import { PlaybackControls } from './Controls/PlaybackControls';
import { Play, SquareActivity, CheckCircle2, Footprints, AlertCircle, ChevronDown } from 'lucide-react';
import './Header.css';

export function Header() {
    const { language, setLanguage, visualize, execute, flowGraph, trace } = useStore();
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);

    const handleVisualize = () => {
        visualize();
        execute();
    };

    return (
        <header className="header">
            {/* LEFT SECTION: Brand + Controls */}
            <div className="header__left">
                <div className="header__brand">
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
                    <span className="header__version">v2.0</span>
                </div>

                <div className="header__controls">
                    <div className="language-selector">
                        <button
                            className="language-dropdown-trigger"
                            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                            onBlur={() => setTimeout(() => setIsDropdownOpen(false), 200)}
                        >
                            <span className="language-icon">
                                {language === 'javascript' ? '🟨' : language === 'python' ? '🐍' : language === 'c' ? '🔵' : '☕'}
                            </span>
                            <span className="language-name">
                                {language === 'javascript' ? 'JavaScript' : language === 'python' ? 'Python' : language === 'c' ? 'C' : 'Java'}
                            </span>
                            <ChevronDown size={14} className={`dropdown-arrow ${isDropdownOpen ? 'open' : ''}`} />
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

                    <div className="header__buttons">
                        <motion.button
                            className="action-btn action-btn--visualize"
                            onClick={handleVisualize}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                        >
                            <SquareActivity size={18} />
                            <span>Visualize</span>
                        </motion.button>

                        <motion.button
                            className="action-btn action-btn--run"
                            onClick={execute}
                            disabled={!flowGraph}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                        >
                            <Play size={18} fill="currentColor" />
                            <span>Run</span>
                        </motion.button>
                    </div>
                </div>
            </div>

            {/* CENTER SECTION: Status Indicators */}
            <div className="header__center">
                <PlaybackControls />
            </div>

            {/* RIGHT SECTION: Playback Controls */}
            <div className="header__right">
                <div className="header__status">
                    {flowGraph && (
                        <span className="status-badge status-badge--success">
                            <CheckCircle2 size={12} strokeWidth={2.5} />
                            Parsed
                        </span>
                    )}
                    {trace && !trace.hasError && (
                        <span className="status-badge status-badge--info">
                            <Footprints size={12} strokeWidth={2.5} />
                            {trace.totalSteps} steps
                        </span>
                    )}
                    {trace?.hasError && (
                        <span className="status-badge status-badge--error">
                            <AlertCircle size={12} strokeWidth={2.5} />
                            Error
                        </span>
                    )}
                </div>
            </div>
        </header>
    );
}
