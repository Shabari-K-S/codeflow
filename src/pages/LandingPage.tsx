import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { LandingNavbar } from './LandingNavbar';
import { FlowFieldBackground } from './FlowFieldBackground';
import './LandingPage.css';

export function LandingPage() {
    const navigate = useNavigate();

    return (
        <div className="landing-page">
            <FlowFieldBackground />
            <LandingNavbar />
            <div className="landing-content">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8 }}
                    className="hero-section"
                >
                    <div className="status-badge-beta">
                        <span className="status-dot"></span>
                        BETA RELEASE FREE
                    </div>

                    <motion.div
                        className="logo-container"
                        animate={{ rotate: 360 }}
                        transition={{ duration: 30, repeat: Infinity, ease: "linear" }}
                    >
                        <span className="hero-icon">🌊</span>
                    </motion.div>

                    <h1 className="hero-title">
                        Code<span className="hero-accent">Flow</span>
                    </h1>

                    <p className="hero-subtitle">
                        Visualize your code execution flow in real-time.
                        <br />
                        Understand complex logic with interactive diagrams.
                    </p>

                    <motion.button
                        className="cta-button"
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => navigate('/app')}
                    >
                        Get Started
                        <span className="arrow">→</span>
                    </motion.button>
                </motion.div>
            </div>

            <div id="features"></div>
            <div className="features-section">
                <motion.h2
                    className="section-title"
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.6 }}
                >
                    Experience the <span className="hero-accent">Flow</span>
                </motion.h2>
                <div className="features-container">
                    <FeatureRow
                        title="Multi-Language Editor"
                        description="Start by writing in your favorite language. Whether it's JavaScript, TypeScript, or Python, our Monaco-powered editor provides intelligent syntax highlighting and a seamless coding experience."
                        image="/assets/editor-preview.png"
                        align="left"
                    />
                    <FeatureRow
                        title="Dynamic Visualization"
                        description="Watch your code transform instantly. CodeFlow analyzes your logic and generates beautiful, interactive SVG flowcharts that map out control flow, loops, and decision points."
                        image="/assets/flowchart-preview.png"
                        align="right"
                    />
                    <FeatureRow
                        title="Real-Time Execution"
                        description="Don't just read code—watch it run. Follow the instruction pointer line-by-line as it executes, helping you visualize the exact path your logic takes."
                        image="/assets/execution-preview.png"
                        align="left"
                    />
                    <FeatureRow
                        title="Deep State Inspection"
                        description="Understand what's happening under the hood. Monitor variables, arrays, and objects in real-time as they mutate, giving you complete clarity on your program's state."
                        image="/assets/inspector-preview.png"
                        align="right"
                    />
                </div>
            </div>

            <section id="help-us" className="bento-section">
                <h2 className="bento-title">Help Us Build the Future</h2>
                <div className="bento-grid">
                    <motion.div
                        className="bento-card large"
                        initial={{ opacity: 0, x: -20 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true }}
                    >
                        <div>
                            <div className="card-icon">🏗️</div>
                            <h4>Active Development</h4>
                            <p>
                                CodeFlow is currently in an early demo phase. Our custom engine for JavaScript, TypeScript, Python, and C is being refined daily. Some complex library functions might still be experimental—we appreciate your patience as we scale.
                            </p>
                        </div>
                    </motion.div>

                    <motion.div
                        className="bento-card small"
                        initial={{ opacity: 0, x: 20 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true }}
                    >
                        <div>
                            <div className="card-icon">💬</div>
                            <h4>Community First</h4>
                            <p>
                                Found a bug? Have a feature request for the visualizer? We're listening.
                            </p>
                            <a
                                href="https://github.com/Shabari-K-S/codeflow-feedback/issues"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="github-cta"
                            >
                                Report an Issue
                            </a>
                        </div>
                    </motion.div>
                </div>
            </section>

            <footer className="landing-footer">
                <div className="footer-content">
                    <h2 className="footer-brand">CodeFlow</h2>
                    <div className="footer-bottom">
                        <div className="footer-signature">
                            <p>
                                Created by{' '}
                                <a
                                    href="https://github.com/Shabari-K-S"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="bold"
                                    style={{ textDecoration: 'none', fontWeight: 600 }}
                                >
                                    Shabari K S
                                </a>
                            </p>
                        </div>
                    </div>
                </div>
            </footer>

            <div className="landing-background">
                <div className="gradient-sphere sphere-1"></div>
                <div className="gradient-sphere sphere-2"></div>
            </div>
        </div>
    );
}

function FeatureRow({ title, description, image, align }: { title: string, description: string, image: string, align: 'left' | 'right' }) {
    return (
        <motion.div
            className={`feature-row ${align === 'right' ? 'feature-row-reverse' : ''}`}
            initial={{ opacity: 0, y: 50 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            viewport={{ once: true, margin: "-100px" }}
        >
            <div className="feature-text">
                <h3>{title}</h3>
                <p>{description}</p>
            </div>
            <div className="feature-visual">
                <div className="visual-frame">
                    <img src={image} alt={title} />
                    <div className="visual-glow"></div>
                </div>
            </div>
        </motion.div>
    );
}
