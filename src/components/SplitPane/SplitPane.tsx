import { useState, useRef, useCallback, useEffect, type ReactNode } from 'react';
import './SplitPane.css';

interface SplitPaneProps {
    direction: 'horizontal' | 'vertical';
    children: ReactNode[];
    defaultSizes?: number[];
    minSizes?: number[];
    maxSizes?: number[];
    persistKey?: string;
    onResize?: (sizes: number[]) => void;
}

export function SplitPane({
    direction,
    children,
    defaultSizes,
    minSizes,
    maxSizes,
    persistKey,
    onResize,
}: SplitPaneProps) {
    const childCount = children.length;
    const containerRef = useRef<HTMLDivElement>(null);
    const dragRef = useRef<{
        index: number;
        startPos: number;
        startSizes: number[];
    } | null>(null);

    // Initialize sizes from localStorage or defaults
    const getInitialSizes = useCallback(() => {
        if (persistKey) {
            const stored = localStorage.getItem(`splitpane-${persistKey}`);
            if (stored) {
                try {
                    const parsed = JSON.parse(stored);
                    if (Array.isArray(parsed) && parsed.length === childCount) {
                        return parsed;
                    }
                } catch {
                    // Ignore parse errors
                }
            }
        }
        if (defaultSizes && defaultSizes.length === childCount) {
            return defaultSizes;
        }
        // Equal distribution
        return Array(childCount).fill(100 / childCount);
    }, [childCount, defaultSizes, persistKey]);

    const [sizes, setSizes] = useState<number[]>(getInitialSizes);

    // Persist sizes to localStorage
    useEffect(() => {
        if (persistKey) {
            localStorage.setItem(`splitpane-${persistKey}`, JSON.stringify(sizes));
        }
    }, [sizes, persistKey]);

    const [isDragging, setIsDragging] = useState(false);

    // Convert percentage to pixels
    const getContainerSize = useCallback(() => {
        if (!containerRef.current) return 0;
        return direction === 'horizontal'
            ? containerRef.current.offsetWidth
            : containerRef.current.offsetHeight;
    }, [direction]);

    // Handle mouse down on divider
    const handleMouseDown = useCallback(
        (index: number, e: React.MouseEvent) => {
            e.preventDefault();
            dragRef.current = {
                index,
                startPos: direction === 'horizontal' ? e.clientX : e.clientY,
                startSizes: [...sizes],
            };
            setIsDragging(true);

            document.body.style.cursor =
                direction === 'horizontal' ? 'col-resize' : 'row-resize';
            document.body.style.userSelect = 'none';
        },
        [direction, sizes]
    );

    // Handle mouse move
    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            if (!dragRef.current || !containerRef.current) return;

            const { index, startPos, startSizes } = dragRef.current;
            const currentPos = direction === 'horizontal' ? e.clientX : e.clientY;
            const delta = currentPos - startPos;
            const containerSize = getContainerSize();

            if (!containerSize || containerSize <= 0) return;

            const deltaPercent = (delta / containerSize) * 100;
            const pairSum = startSizes[index] + startSizes[index + 1];

            const minPxA = minSizes?.[index] ?? 80;
            const minPercentA = Math.min((minPxA / containerSize) * 100, pairSum * 0.45);

            const minPxB = minSizes?.[index + 1] ?? 80;
            const minPercentB = Math.min((minPxB / containerSize) * 100, pairSum * 0.45);
            
            const maxPxA = maxSizes?.[index] ?? containerSize;
            const maxPercentFromMaxA = (maxPxA / containerSize) * 100;
            const maxPercentA = Math.min(pairSum - minPercentB, maxPercentFromMaxA);

            const newA = Math.min(Math.max(startSizes[index] + deltaPercent, minPercentA), maxPercentA);
            const newB = pairSum - newA;

            const newSizes = [...startSizes];
            newSizes[index] = newA;
            newSizes[index + 1] = newB;

            setSizes(newSizes);
            onResize?.(newSizes);
        };

        const handleMouseUp = () => {
            if (dragRef.current) {
                dragRef.current = null;
                setIsDragging(false);
                document.body.style.cursor = '';
                document.body.style.userSelect = '';
            }
        };

        if (isDragging) {
            document.addEventListener('mousemove', handleMouseMove);
            document.addEventListener('mouseup', handleMouseUp);
        }

        return () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
        };
    }, [isDragging, direction, getContainerSize, minSizes, maxSizes, onResize]);

    // Handle double-click to reset to default sizes
    const handleDoubleClick = useCallback(
        () => {
            const resetSizes = defaultSizes && defaultSizes.length === childCount
                ? defaultSizes
                : Array(childCount).fill(100 / childCount);
            setSizes(resetSizes);
            onResize?.(resetSizes);
        },
        [defaultSizes, childCount, onResize]
    );

    // Handle keyboard navigation
    const handleKeyDown = useCallback(
        (index: number, e: React.KeyboardEvent) => {
            const step = 2; // Percentage step
            let delta = 0;

            if (direction === 'horizontal') {
                if (e.key === 'ArrowLeft') delta = -step;
                else if (e.key === 'ArrowRight') delta = step;
            } else {
                if (e.key === 'ArrowUp') delta = -step;
                else if (e.key === 'ArrowDown') delta = step;
            }

            if (delta !== 0) {
                e.preventDefault();
                const newSizes = [...sizes];
                const pairSum = sizes[index] + sizes[index + 1];
                const newA = Math.min(Math.max(sizes[index] + delta, pairSum * 0.1), pairSum * 0.9);
                const newB = pairSum - newA;
                newSizes[index] = newA;
                newSizes[index + 1] = newB;

                setSizes(newSizes);
                onResize?.(newSizes);
            }
        },
        [direction, sizes, onResize]
    );

    return (
        <div
            ref={containerRef}
            className={`split-pane split-pane--${direction} ${isDragging ? 'split-pane--dragging' : ''}`}
        >
            {children.map((child, i) => (
                <div key={i} className="split-pane__wrapper">
                    <div
                        className="split-pane__pane"
                        style={{
                            [direction === 'horizontal' ? 'width' : 'height']:
                                `calc(${sizes[i]}% - ${((childCount - 1) * 6) / childCount}px)`,
                        }}
                    >
                        {child}
                    </div>
                    {i < childCount - 1 && (
                        <div
                            className={`split-pane__divider split-pane__divider--${direction}`}
                            onMouseDown={(e) => handleMouseDown(i, e)}
                            onDoubleClick={handleDoubleClick}
                            onKeyDown={(e) => handleKeyDown(i, e)}
                            tabIndex={0}
                            role="separator"
                            aria-orientation={direction}
                            aria-valuenow={sizes[i]}
                            aria-label={`Resize panel ${i + 1}`}
                        >
                            <div className="split-pane__divider-line" />
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
}
