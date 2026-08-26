import { useState } from 'react';
import { Code2, Workflow, Boxes } from 'lucide-react';
import { Header } from './Header';
import { CodeEditor } from './Editor/CodeEditor';
import { FlowChart } from './FlowChart/FlowChart';
import { VariableInspector } from './VariablePanel/VariableInspector';
import { SplitPane } from './SplitPane/SplitPane';
import { ExecutionDock } from './Controls/ExecutionDock';
import { useWindowSize } from '../hooks/useWindowSize';
import './Layout.css';

export function Layout() {
    const { width } = useWindowSize();
    // Use tabbed mode for mobile and tablets (< 1024px) where 3 columns would be cramped
    const isMobileOrTablet = width > 0 && width < 1024;
    const [activeTab, setActiveTab] = useState<'editor' | 'flow' | 'inspector'>('flow');

    if (isMobileOrTablet) {
        return (
            <div className="layout mobile-layout">
                <Header />
                <main className="mobile-content">
                    <div
                        className="mobile-tab-content"
                        style={{ display: activeTab === 'editor' ? 'flex' : 'none' }}
                    >
                        <CodeEditor />
                    </div>
                    <div
                        className="mobile-tab-content"
                        style={{ display: activeTab === 'flow' ? 'flex' : 'none' }}
                    >
                        <FlowChart />
                    </div>
                    <div
                        className="mobile-tab-content"
                        style={{ display: activeTab === 'inspector' ? 'flex' : 'none' }}
                    >
                        <VariableInspector />
                    </div>
                </main>

                {/* Mobile / Tablet Bottom Execution Scrubber & Step Dock */}
                <ExecutionDock />

                {/* Mobile / Tablet Tab Navigation */}
                <nav className="mobile-nav">
                    <button
                        className={`mobile-nav-btn ${activeTab === 'editor' ? 'active' : ''}`}
                        onClick={() => setActiveTab('editor')}
                        aria-label="Code Editor"
                    >
                        <Code2 size={18} className="mobile-nav-icon" />
                        <span>Code</span>
                    </button>
                    <button
                        className={`mobile-nav-btn ${activeTab === 'flow' ? 'active' : ''}`}
                        onClick={() => setActiveTab('flow')}
                        aria-label="Flowchart Visualizer"
                    >
                        <Workflow size={18} className="mobile-nav-icon" />
                        <span>Flow</span>
                    </button>
                    <button
                        className={`mobile-nav-btn ${activeTab === 'inspector' ? 'active' : ''}`}
                        onClick={() => setActiveTab('inspector')}
                        aria-label="Variable Inspector"
                    >
                        <Boxes size={18} className="mobile-nav-icon" />
                        <span>Inspector</span>
                    </button>
                </nav>
            </div>
        );
    }

    return (
        <div className="layout">
            <Header />

            <main className="layout__main">
                <SplitPane
                    direction="horizontal"
                    defaultSizes={[30, 45, 25]}
                    minSizes={[180, 240, 160]}
                    persistKey="main-horizontal"
                >
                    <div className="layout__panel">
                        <CodeEditor />
                    </div>
                    <div className="layout__panel">
                        <FlowChart />
                    </div>
                    <div className="layout__panel">
                        <VariableInspector />
                    </div>
                </SplitPane>
            </main>

            {/* Bottom Dockable Execution Timeline & Scrubber */}
            <ExecutionDock />
        </div>
    );
}
