import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { useAuth } from './AuthContext';
import { fetchUserStats, updateUserStats } from '../services/api';

const GamificationContext = createContext();
const DEFAULT_GAME_STATE = {
    xp: 0,
    level: 1,
    streak: 0,
    lastStudyDate: null,
    achievements: []
};

// eslint-disable-next-line react-refresh/only-export-components
export const useGamification = () => useContext(GamificationContext);

export const GamificationProvider = ({ children }) => {
    const { user } = useAuth();
    const [gameState, setGameState] = useState(DEFAULT_GAME_STATE);
    const [showLevelUp, setShowLevelUp] = useState(false);
    const [isStatsLoaded, setIsStatsLoaded] = useState(false);
    const shouldPersistRef = useRef(false);
    const prevLevelRef = useRef(DEFAULT_GAME_STATE.level);
    const prevAchievementCountRef = useRef(0);
    const levelUpTimerRef = useRef(null);

    // Load stats from server when user logs in
    useEffect(() => {
        if (!user) {
            const timer = setTimeout(() => {
                shouldPersistRef.current = false;
                prevLevelRef.current = DEFAULT_GAME_STATE.level;
                prevAchievementCountRef.current = 0;
                setGameState(DEFAULT_GAME_STATE);
                setIsStatsLoaded(false);
            }, 0);
            return () => clearTimeout(timer);
        }

        let isMounted = true;
        fetchUserStats()
            .then((data) => {
                if (!isMounted) return;

                const loadedAchievements = Array.isArray(data.achievements) ? data.achievements : [];
                const loadedLevel = data.level || 1;

                shouldPersistRef.current = false;
                prevLevelRef.current = loadedLevel;
                prevAchievementCountRef.current = loadedAchievements.length;

                setGameState({
                    xp: data.xp || 0,
                    level: loadedLevel,
                    streak: data.streak || 0,
                    lastStudyDate: data.lastStudyDate || null,
                    achievements: loadedAchievements
                });
                setIsStatsLoaded(true);
            })
            .catch((err) => {
                console.error("Failed to load user stats via API:", err);
            });

        return () => {
            isMounted = false;
        };
    }, [user]);

    // Persist stats only after explicit state mutations (not initial server hydration)
    useEffect(() => {
        if (!user || !isStatsLoaded || !shouldPersistRef.current) return;

        shouldPersistRef.current = false;
        updateUserStats(gameState).catch(console.error);
    }, [gameState, user, isStatsLoaded]);

    useEffect(() => () => {
        if (levelUpTimerRef.current) {
            clearTimeout(levelUpTimerRef.current);
        }
    }, []);

    const getXpToNextLevel = (level) => {
        return level * 100 * 1.5; // Simple curve: 150, 300, 450...
    };

    useEffect(() => {
        if (user && !isStatsLoaded) return;

        if (gameState.level > prevLevelRef.current) {
            prevLevelRef.current = gameState.level;
            const timer = setTimeout(() => {
                setShowLevelUp(true);
                confetti({
                    particleCount: 200,
                    spread: 160,
                    origin: { y: 0.6 },
                    colors: ['#FFD700', '#FFA500', '#FF4500']
                });

                if (levelUpTimerRef.current) {
                    clearTimeout(levelUpTimerRef.current);
                }
                levelUpTimerRef.current = setTimeout(() => setShowLevelUp(false), 3000);
            }, 0);
            return () => clearTimeout(timer);
        }

        prevLevelRef.current = gameState.level;
    }, [gameState.level, isStatsLoaded, user]);

    useEffect(() => {
        if (user && !isStatsLoaded) return;

        if (gameState.achievements.length > prevAchievementCountRef.current) {
            prevAchievementCountRef.current = gameState.achievements.length;
            confetti({ particleCount: 50, spread: 50 });
        } else {
            prevAchievementCountRef.current = gameState.achievements.length;
        }
    }, [gameState.achievements.length, isStatsLoaded, user]);

    const addXP = (amount) => {
        shouldPersistRef.current = true;
        setGameState(prev => {
            let newXP = prev.xp + amount;
            let newLevel = prev.level;

            while (newXP >= getXpToNextLevel(newLevel)) {
                newXP -= getXpToNextLevel(newLevel);
                newLevel += 1;
            }

            return {
                ...prev,
                xp: newXP,
                level: newLevel
            };
        });
    };

    const updateStreak = () => {
        const today = new Date().toISOString().split('T')[0];
        shouldPersistRef.current = true;
        setGameState(prev => {
            if (prev.lastStudyDate === today) {
                return prev; // Already studied today
            }

            const yesterday = new Date();
            yesterday.setDate(yesterday.getDate() - 1);
            const yesterdayString = yesterday.toISOString().split('T')[0];

            let newStreak = prev.streak;

            if (prev.lastStudyDate === yesterdayString) {
                newStreak += 1; // Continued streak
            } else {
                newStreak = 1; // Broken streak or first day
            }

            return {
                ...prev,
                streak: newStreak,
                lastStudyDate: today
            };
        });
    };

    const unlockAchievement = (id) => {
        if (!id) return;
        shouldPersistRef.current = true;
        setGameState(prev => {
            if (prev.achievements.includes(id)) return prev;

            return {
                ...prev,
                achievements: [...prev.achievements, id]
            };
        });
    };

    return (
        <GamificationContext.Provider value={{
            gameState,
            addXP,
            updateStreak,
            unlockAchievement,
            getXpToNextLevel,
            showLevelUp,
            setShowLevelUp
        }}>
            {children}
        </GamificationContext.Provider>
    );
};
