import { motion } from 'framer-motion';

export function FlowFieldBackground() {
    return (
        <div className="flow-field-container">
            <svg width="100%" height="100%" className="flow-field-svg">
                <defs>
                    <linearGradient id="flow-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="rgba(88, 166, 255, 0.1)" />
                        <stop offset="50%" stopColor="rgba(165, 180, 252, 0.05)" />
                        <stop offset="100%" stopColor="rgba(129, 140, 248, 0.1)" />
                    </linearGradient>
                </defs>
                {[...Array(20)].map((_, i) => (
                    <motion.path
                        key={i}
                        d={`M ${-100} ${100 + i * 50} Q ${400} ${50 + i * 30}, ${800} ${150 + i * 40} T ${1300} ${100 + i * 50}`}
                        fill="none"
                        stroke="url(#flow-gradient)"
                        strokeWidth="1"
                        initial={{ pathLength: 0, opacity: 0 }}
                        animate={{
                            pathLength: [0, 1, 0],
                            opacity: [0, 0.5, 0],
                            x: [0, 100, 0],
                            y: [0, 20, 0]
                        }}
                        transition={{
                            duration: 10 + i * 2,
                            repeat: Infinity,
                            ease: "easeInOut",
                            delay: i * 0.5
                        }}
                    />
                ))}
            </svg>
            <style>{`
        .flow-field-container {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          overflow: hidden;
          z-index: 1;
          pointer-events: none;
        }
        .flow-field-svg {
          width: 100%;
          height: 100%;
          opacity: 0.6;
        }
      `}</style>
        </div>
    );
}
