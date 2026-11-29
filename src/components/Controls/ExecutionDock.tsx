import { useState, useMemo, useRef, useEffect } from 'react';
import {
    Play,
    Pause,
    SkipBack,
    SkipForward,
    RotateCcw,
    ChevronUp,
    ChevronDown,
    Activity,
    Zap,
    AlertTriangle,
    Terminal,
    FastForward
} from 'lucide-react';
import { useStore } from '../../stores/store';
import { generateStepExplanation } from '../../utils/visualizerHelpers';
import './ExecutionDock.css';

export function ExecutionDock() {
    const {
        trace,
        currentStepIndex,
        playbackState,
        speed,
        stepForward,
        stepBackward,
        play,
        pause,
        reset,
        jumpToStep,
        setSpeed,
        breakpoints
    } = useStore();

    const [isExpanded, setIsExpanded] = useState<boolean>(false);
    const stepsListRef = useRef<HTMLDivElement>(null);

    const totalSteps = trace?.totalSteps || 0;
    const currentStep = trace && currentStepIndex >= 0 && currentStepIndex < trace.steps.length
        ? trace.steps[currentStepIndex]
        : null;

    const prevStep = trace && currentStepIndex > 0
        ? trace.steps[currentStepIndex - 1]
        : undefined;

    const stepExplanation = useMemo(() => {
        if (!currentStep) return null;
        return generateStepExplanation(currentStep, prevStep);
    }, [currentStep, prevStep]);

    // Auto scroll the expanded list to keep current step in view
    useEffect(() => {
        if (!isExpanded || !stepsListRef.current || currentStepIndex < 0) return;
        const currentItem = stepsListRef.current.querySelector(`.step-item-${currentStepIndex}`) as HTMLElement;
        if (currentItem) {
            currentItem.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    }, [currentStepIndex, isExpanded]);

    if (trace?.hasError && totalSteps === 0) {
        return (
            <div className="execution-dock">
                <div className="execution-dock__main">
                    <div className="dock-explanation-pill dock-explanation-pill--error" style={{ maxWidth: '100%' }}>
                        <AlertTriangle size={12} />
                        <span className="exp-desc">{trace.errorMessage || 'Execution failed'}</span>
                    </div>
                </div>
            </div>
        );
    }

    if (!trace || totalSteps === 0) {
        return null;
    }

    const isPlaying = playbackState === 'playing';
    const clampedStepIndex = Math.max(0, currentStepIndex);

    return (
        <div className={`execution-dock ${isExpanded ? 'execution-dock--expanded' : ''}`}>
            {/* Main Bar */}
            <div className="execution-dock__main">
                {/* Left: Playback Controls */}
                <div className="execution-dock__controls">
                    <button
                        className="dock-btn"
                        onClick={reset}
                        title="Reset to Step 1"
                    >
                        <RotateCcw size={14} />
                    </button>
                    <button
                        className="dock-btn"
                        onClick={() => jumpToStep(0)}
                        disabled={clampedStepIndex === 0}
                        title="Jump to Start"
                    >
                        <SkipBack size={14} />
                    </button>
                    <button
                        className="dock-btn"
                        onClick={stepBackward}
                        disabled={clampedStepIndex <= 0}
                        title="Step Backward (Left Arrow)"
                    >
                        <span className="dock-arrow">◀</span>
                    </button>
                    <button
                        className="dock-btn dock-btn--play"
                        onClick={isPlaying ? pause : play}
                        title={isPlaying ? 'Pause Execution (Space)' : 'Play / Continue (Space)'}
                    >
                        {isPlaying ? <Pause size={15} /> : <Play size={15} />}
                    </button>
                    <button
                        className="dock-btn"
                        onClick={stepForward}
                        disabled={clampedStepIndex >= totalSteps - 1}
                        title="Step Forward (Right Arrow)"
                    >
                        <span className="dock-arrow">▶</span>
                    </button>
                    <button
                        className="dock-btn"
                        onClick={() => jumpToStep(totalSteps - 1)}
                        disabled={clampedStepIndex >= totalSteps - 1}
                        title="Jump to End"
                    >
                        <SkipForward size={14} />
                    </button>
                </div>

                {/* Center: Scrubber Slider */}
                <div className="execution-dock__scrubber-wrapper">
                    <div className="scrubber-track-container">
                        <input
                            type="range"
                            min={0}
                            max={Math.max(0, totalSteps - 1)}
                            value={clampedStepIndex}
                            onChange={(e) => jumpToStep(Number(e.target.value))}
                            className="dock-scrubber-slider"
                        />
                        {/* Breakpoint markers overlay */}
                        {Array.from(breakpoints).flatMap((bpLine) => {
                            const matches: number[] = [];
                            for (let i = 0; i < trace.steps.length && matches.length < 40; i++) {
                                if (trace.steps[i].lineNumber === bpLine) {
                                    matches.push(i);
                                }
                            }
                            return matches.map((stepIdx) => {
                                const leftPct = (stepIdx / (totalSteps - 1 || 1)) * 100;
                                return (
                                    <div
                                        key={`${bpLine}-${stepIdx}`}
                                        className="breakpoint-tick"
                                        style={{ left: `${leftPct}%` }}
                                        title={`Breakpoint at Line ${bpLine} (Step ${stepIdx + 1})`}
                                    />
                                );
                            });
                        })}
                    </div>

                    <div className="dock-step-badge">
                        <Activity size={12} className="activity-icon" />
                        <span>Step <strong>{clampedStepIndex + 1}</strong> / {totalSteps}</span>
                    </div>
                </div>

                {/* Right: Live Step Context & Speed & Toggle */}
                <div className="execution-dock__right">
                    {/* Live Explanation Badge */}
                    {stepExplanation && (
                        <div className={`dock-explanation-pill dock-explanation-pill--${stepExplanation.type}`}>
                            <Zap size={11} className="exp-icon" />
                            <span className="exp-desc">{stepExplanation.description}</span>
                        </div>
                    )}

                    {/* Speed dropdown / selector */}
                    <div className="dock-speed-selector">
                        <FastForward size={12} className="speed-icon" />
                        <select
                            value={speed}
                            onChange={(e) => setSpeed(Number(e.target.value))}
                            className="speed-dropdown"
                        >
                            <option value={0.25}>0.25x</option>
                            <option value={0.5}>0.5x</option>
                            <option value={1}>1.0x</option>
                            <option value={2}>2.0x</option>
                            <option value={4}>4.0x</option>
                        </select>
                    </div>

                    {/* Expand History Drawer Toggle */}
                    <button
                        className="dock-toggle-btn"
                        onClick={() => setIsExpanded(!isExpanded)}
                        title={isExpanded ? 'Collapse Timeline' : 'View Full Step History'}
                    >
                        {isExpanded ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                        <span>Steps</span>
                    </button>
                </div>
            </div>

            {/* Expanded Step Timeline Drawer */}
            {isExpanded && (
                <div className="execution-dock__drawer" ref={stepsListRef}>
                    <div className="dock-drawer-list">
                        {trace.steps.map((step, idx) => {
                            const isCurrent = idx === currentStepIndex;
                            const isPast = idx < currentStepIndex;

                            return (
                                <div
                                    key={idx}
                                    className={`dock-step-card step-item-${idx} ${isCurrent ? 'dock-step-card--current' : ''} ${isPast ? 'dock-step-card--past' : ''}`}
                                    onClick={() => jumpToStep(idx)}
                                >
                                    <div className="dock-step-card__num">#{idx + 1}</div>
                                    <div className="dock-step-card__line">L{step.lineNumber}</div>
                                    <code className="dock-step-card__code">{step.code}</code>
                                    {step.output && (
                                        <div className="dock-step-card__badge dock-step-card__badge--output">
                                            <Terminal size={10} /> Output
                                        </div>
                                    )}
                                    {step.error && (
                                        <div className="dock-step-card__badge dock-step-card__badge--error">
                                            <AlertTriangle size={10} /> Error
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
