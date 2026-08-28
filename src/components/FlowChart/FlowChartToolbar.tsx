import { memo } from 'react';
import {
    ZoomIn,
    ZoomOut,
    Maximize2,
    Map,
    Download,
    FileCode,
    Crosshair,
    Search,
    X,
    Layers,
    GitCommit,
    PhoneCall,
    Zap
} from 'lucide-react';
import type { FlowViewMode } from '../../types';

interface FlowChartToolbarProps {
    nodeCount: number;
    edgeCount: number;
    zoomLevel: number;
    autoFollow: boolean;
    showMinimap: boolean;
    searchQuery: string;
    viewMode: FlowViewMode;
    onZoomIn: () => void;
    onZoomOut: () => void;
    onResetZoom: () => void;
    onFitView: () => void;
    onToggleAutoFollow: () => void;
    onToggleMinimap: () => void;
    onSearchChange: (q: string) => void;
    onViewModeChange: (mode: FlowViewMode) => void;
    onExportPNG: () => void;
    onExportSVG: () => void;
}

export const FlowChartToolbar = memo(function FlowChartToolbar({
    nodeCount,
    edgeCount,
    zoomLevel,
    autoFollow,
    showMinimap,
    searchQuery,
    viewMode,
    onZoomIn,
    onZoomOut,
    onResetZoom,
    onFitView,
    onToggleAutoFollow,
    onToggleMinimap,
    onSearchChange,
    onViewModeChange,
    onExportPNG,
    onExportSVG,
}: FlowChartToolbarProps) {
    const viewModes: Array<{ id: FlowViewMode; label: string; icon: React.ReactNode; tooltip: string }> = [
        { id: 'all', label: 'All', icon: <Layers size={13} />, tooltip: 'Show full graph (control, calls & mutations)' },
        { id: 'control', label: 'Control', icon: <GitCommit size={13} />, tooltip: 'Focus on sequential statement flow (hides inter-function jumps)' },
        { id: 'calls', label: 'Calls', icon: <PhoneCall size={13} />, tooltip: 'Highlight call connections, return pipes & recursion' },
        { id: 'mutations', label: 'Mutations', icon: <Zap size={13} />, tooltip: 'Highlight variable assignments & state mutations' },
    ];

    return (
        <div className="flowchart__toolbar">
            {/* Stats & Search */}
            <div className="flowchart__toolbar-left">
                <span className="flowchart__stats">
                    <strong>{nodeCount}</strong><span className="stats-label-nodes"> nodes</span>
                    <span className="stats-edges"> • <strong>{edgeCount}</strong> edges</span>
                </span>

                <div className="flowchart__search">
                    <Search size={13} className="search-icon" />
                    <input
                        type="text"
                        placeholder="Find node..."
                        value={searchQuery}
                        onChange={(e) => onSearchChange(e.target.value)}
                        className="flowchart__search-input"
                    />
                    {searchQuery && (
                        <button
                            onClick={() => onSearchChange('')}
                            className="search-clear-btn"
                            title="Clear search"
                        >
                            <X size={12} />
                        </button>
                    )}
                </div>
            </div>

            {/* View Mode Selector Tabs */}
            <div className="flowchart__view-modes">
                {viewModes.map((mode) => (
                    <button
                        key={mode.id}
                        className={`flowchart__view-mode-btn ${viewMode === mode.id ? 'flowchart__view-mode-btn--active' : ''}`}
                        onClick={() => onViewModeChange(mode.id)}
                        title={mode.tooltip}
                    >
                        {mode.icon}
                        <span>{mode.label}</span>
                    </button>
                ))}
            </div>

            {/* Navigation & Zoom controls */}
            <div className="flowchart__toolbar-center">
                <div className="flowchart__btn-group">
                    <button
                        className="flowchart__icon-btn"
                        onClick={onZoomOut}
                        title="Zoom Out"
                    >
                        <ZoomOut size={14} />
                    </button>
                    <span className="flowchart__zoom-label" onClick={onResetZoom} title="Reset zoom (100%)">
                        {Math.round(zoomLevel * 100)}%
                    </span>
                    <button
                        className="flowchart__icon-btn"
                        onClick={onZoomIn}
                        title="Zoom In"
                    >
                        <ZoomIn size={14} />
                    </button>
                </div>

                <button
                    className="flowchart__icon-btn"
                    onClick={onFitView}
                    title="Fit Diagram to Screen"
                >
                    <Maximize2 size={14} />
                </button>

                <button
                    className={`flowchart__icon-btn ${autoFollow ? 'flowchart__icon-btn--active' : ''}`}
                    onClick={onToggleAutoFollow}
                    title={autoFollow ? 'Auto-follow active step: ON' : 'Auto-follow active step: OFF'}
                >
                    <Crosshair size={14} />
                </button>

                <button
                    className={`flowchart__icon-btn ${showMinimap ? 'flowchart__icon-btn--active' : ''}`}
                    onClick={onToggleMinimap}
                    title="Toggle Minimap"
                >
                    <Map size={14} />
                </button>
            </div>

            {/* Actions & Export */}
            <div className="flowchart__toolbar-right">
                <button
                    className="flowchart__btn"
                    onClick={onExportPNG}
                    title="Export diagram as PNG image"
                >
                    <Download size={13} />
                    <span>PNG</span>
                </button>

                <button
                    className="flowchart__btn"
                    onClick={onExportSVG}
                    title="Export diagram as vector SVG"
                >
                    <FileCode size={13} />
                    <span>SVG</span>
                </button>
            </div>
        </div>
    );
});
