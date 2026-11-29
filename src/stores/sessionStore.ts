import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { nanoid } from 'nanoid';

export interface SavedSession {
    id: string;
    name: string;
    code: string;
    language: 'javascript' | 'python' | 'c' | 'java';
    breakpoints: number[];
    createdAt: number;
    updatedAt: number;
}

interface SessionState {
    sessions: SavedSession[];
    currentSessionId: string | null;

    // Actions
    createSession: (name: string, code: string, language: 'javascript' | 'python' | 'c' | 'java', breakpoints: number[]) => void;
    updateSession: (id: string, code: string, language: 'javascript' | 'python' | 'c' | 'java', breakpoints: number[]) => void;
    deleteSession: (id: string) => void;
    loadSession: (id: string) => SavedSession | undefined;
    setCurrentSessionId: (id: string | null) => void;
}

export const useSessionStore = create<SessionState>()(
    persist(
        (set, get) => ({
            sessions: [],
            currentSessionId: null,

            createSession: (name, code, language, breakpoints) => {
                const newSession: SavedSession = {
                    id: nanoid(),
                    name,
                    code,
                    language,
                    breakpoints,
                    createdAt: Date.now(),
                    updatedAt: Date.now(),
                };

                set((state) => ({
                    sessions: [...state.sessions, newSession],
                    currentSessionId: newSession.id,
                }));
            },

            updateSession: (id, code, language, breakpoints) => {
                set((state) => ({
                    sessions: state.sessions.map((session) =>
                        session.id === id
                            ? { ...session, code, language, breakpoints, updatedAt: Date.now() }
                            : session
                    ),
                }));
            },

            deleteSession: (id) => {
                set((state) => ({
                    sessions: state.sessions.filter((s) => s.id !== id),
                    currentSessionId: state.currentSessionId === id ? null : state.currentSessionId,
                }));
            },

            loadSession: (id) => {
                return get().sessions.find((s) => s.id === id);
            },

            setCurrentSessionId: (id) => {
                set({ currentSessionId: id });
            },
        }),
        {
            name: 'codeflow-sessions',
        }
    )
);
