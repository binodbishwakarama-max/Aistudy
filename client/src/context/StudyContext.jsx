import React, { createContext, useContext, useState, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import {
    generateContent,
    saveStudySet,
    saveQuizToDeck,
    loadDeck as fetchDeck,
    updateFlashcard as patchFlashcard,
    regenerateFlashcard as regenerateFlashcardApi
} from '../services/api';
import {
    getStructuredDataFromGeneration,
    normalizeFlashcards,
    normalizeQuizQuestions
} from '../utils/studyContent';
import { getFriendlyErrorMessage } from '../utils/errorHandler';
import { DEMO_DECK } from '../data/demoDeck';

const DEMO_STORAGE_KEY = 'mindflow_demo';

const StudyContext = createContext();

const getErrorMessage = (error, fallback) => getFriendlyErrorMessage(error, fallback);

// eslint-disable-next-line react-refresh/only-export-components
export const useStudy = () => useContext(StudyContext);

export const StudyProvider = ({ children }) => {
    const [text, setText] = useState('');
    const [flashcards, setFlashcards] = useState([]);
    const [quiz, setQuiz] = useState([]);
    const [loading, setLoading] = useState(false);
    const [uploadStage, setUploadStage] = useState('idle'); // idle | parsing | generating | ready | error
    const [lastDeckId, setLastDeckId] = useState(null);
    const [activeDeckTitle, setActiveDeckTitle] = useState('');
    const [isDemoMode, setIsDemoMode] = useState(() => (
        typeof window !== 'undefined' && sessionStorage.getItem(DEMO_STORAGE_KEY) === '1'
    ));
    const [error, setError] = useState(null);
    const [refreshLibrary, setRefreshLibrary] = useState(0);
    const [stats, setStats] = useState({
        cardsReviewed: 0,
        correctAnswers: 0,
        totalQuestions: 0,
        streak: 0
    });

    const parseUploadedFile = async (file) => {
        const MAX_FILE_SIZE = 20 * 1024 * 1024;
        const ALLOWED_TYPES = ['application/pdf', 'text/plain', 'text/markdown'];

        if (!file) {
            throw new Error('No file selected.');
        }

        if (file.size > MAX_FILE_SIZE) {
            throw new Error(`File is too large (${(file.size / 1024 / 1024).toFixed(1)}MB). Maximum is 20MB.`);
        }

        if (!ALLOWED_TYPES.includes(file.type) && !file.name.endsWith('.txt') && !file.name.endsWith('.md')) {
            throw new Error('Unsupported file type. Please upload a PDF or text file.');
        }

        const extractedText = file.type === 'application/pdf'
            ? await (async () => {
                const { extractTextFromPDF } = await import('../services/pdfProcessor');
                return extractTextFromPDF(file);
            })()
            : await file.text();

        if (!extractedText || !extractedText.trim()) {
            throw new Error('No readable text found in the file. The PDF may be image-based or empty.');
        }

        return extractedText;
    };

    const handleFileUpload = async (file) => {
        setLoading(true);
        setUploadStage('parsing');
        setError(null);

        try {
            const extractedText = await parseUploadedFile(file);
            setText(extractedText);
            setFlashcards([]);
            setQuiz([]);
            setLastDeckId(null);
            setUploadStage('ready');
            return { ok: true, text: extractedText };
        } catch (err) {
            const message = `Failed to process file: ${getErrorMessage(err, 'Unknown error.')}`;
            setError(message);
            setUploadStage('error');
            return { ok: false, error: message };
        } finally {
            setLoading(false);
        }
    };

    const saveSession = async (title, currentFlashcards = flashcards, currentQuiz = quiz) => {
        if (isDemoMode || lastDeckId === 'demo') {
            return { ok: false, error: 'Sign in to save study sets.' };
        }

        if (!currentFlashcards.length && !currentQuiz.length) {
            return { ok: false, error: 'Nothing to save yet.' };
        }

        try {
            if (lastDeckId) {
                if (currentQuiz.length > 0) {
                    const quizResponse = await saveQuizToDeck(lastDeckId, currentQuiz);
                    setRefreshLibrary((prev) => prev + 1);
                    return {
                        ok: true,
                        deckId: quizResponse?.deckId || lastDeckId,
                        warnings: []
                    };
                }

                return {
                    ok: true,
                    deckId: lastDeckId,
                    warnings: []
                };
            }

            const response = await saveStudySet({
                title,
                originalText: text,
                flashcards: currentFlashcards,
                quiz: currentQuiz
            });

            setRefreshLibrary((prev) => prev + 1);
            if (response?.deckId) {
                setLastDeckId(response.deckId);
            }

            return {
                ok: true,
                deckId: response?.deckId || null,
                warnings: response?.warnings || []
            };
        } catch (err) {
            return {
                ok: false,
                error: getErrorMessage(err, 'Save failed.')
            };
        }
    };

    const generateFlashcards = async ({ sourceText = text, title, silent = false, currentQuiz = quiz } = {}) => {
        const material = sourceText || text;
        if (!material) {
            return { ok: false, error: 'No source text to generate from.' };
        }

        setLoading(true);
        setUploadStage('generating');
        setError(null);

        try {
            const safeText = material.substring(0, 25000);
            const resolvedTitle = title || activeDeckTitle || `Study Set ${new Date().toLocaleDateString()}`;
            setActiveDeckTitle(resolvedTitle);
            const prompt = `Generate 15 flashcards based on the following text. 
Return the result as a strictly formatted JSON array of objects. 
Each object must have:
- "question": string
- "answer": string
- "explanation": string
- "topics": array of 1-3 short topic tags
- "sourceExcerpt": a short verbatim quote from the text that supports this card (max 120 characters)
- "sourceSection": optional location like "page 4" or "section 2.1" if identifiable
Do not output any markdown formatting (like \`\`\`json), just the raw JSON.

Text Content:
${safeText}`;

            const response = await generateContent(
                prompt,
                'You are a helpful study assistant that outputs strict JSON.',
                'flashcards'
            );

            const parsedFlashcards = getStructuredDataFromGeneration(response, 'flashcards');
            if (parsedFlashcards.length === 0) {
                throw new Error('AI returned invalid flashcard data.');
            }

            setText(material);
            setFlashcards(parsedFlashcards);

            const resolvedSaveTitle = title || activeDeckTitle || `Study Set ${new Date().toLocaleDateString()}`;
            const saveResult = await saveStudySet({
                title: resolvedSaveTitle,
                originalText: material,
                flashcards: parsedFlashcards,
                quiz: currentQuiz
            });

            setRefreshLibrary((prev) => prev + 1);
            if (saveResult?.deckId) {
                setLastDeckId(saveResult.deckId);
            }
            setActiveDeckTitle(resolvedSaveTitle);

            if (!silent) {
                toast.success(`${parsedFlashcards.length} flashcards ready.`);
                (saveResult?.warnings || []).forEach((warning) => toast(warning));
            }
            setUploadStage('ready');
            return {
                ok: true,
                cardCount: parsedFlashcards.length,
                deckId: saveResult?.deckId || null,
                provider: response?.provider,
            };
        } catch (err) {
            const message = getErrorMessage(err, 'Failed to generate flashcards.');
            setError(message);
            setUploadStage('error');
            if (!silent) toast.error(message);
            return { ok: false, error: message };
        } finally {
            setLoading(false);
        }
    };

    const handleGenerate = async (sourceText, title) => {
        const material = typeof sourceText === 'string' ? sourceText.trim() : '';
        if (!material) {
            const message = 'Please provide some lecture text or notes to generate study materials.';
            setError(message);
            setUploadStage('error');
            toast.error(message);
            return { ok: false, error: message };
        }

        const derivedTitle = typeof title === 'string' && title.trim()
            ? title.trim()
            : material.split(/\r?\n/).map((line) => line.trim()).find(Boolean)?.slice(0, 60)
                || `Study Set ${new Date().toLocaleDateString()}`;

        setText(material);
        setFlashcards([]);
        setQuiz([]);
        setLastDeckId(null);
        setActiveDeckTitle(derivedTitle);

        return generateFlashcards({
            sourceText: material,
            title: derivedTitle,
            currentQuiz: [],
        });
    };

    const handleFileUploadAndGenerate = async (file) => {
        setUploadStage('parsing');
        setError(null);

        try {
            const extractedText = await parseUploadedFile(file);
            const derivedTitle = file.name.replace(/\.[^.]+$/, '') || 'Study Set';
            setText(extractedText);
            setFlashcards([]);
            setQuiz([]);
            setLastDeckId(null);
            setActiveDeckTitle(derivedTitle);

            const result = await generateFlashcards({
                sourceText: extractedText,
                title: derivedTitle,
                silent: true,
                currentQuiz: [],
            });

            if (!result.ok) {
                return { ...result, extractedText, title: derivedTitle };
            }

            toast.success(`${result.cardCount} flashcards ready. Let's study.`);
            return result;
        } catch (err) {
            const message = getErrorMessage(err, 'Upload failed.');
            setError(message);
            setUploadStage('error');
            toast.error(message);
            return { ok: false, error: message };
        }
    };

    const generateQuiz = async () => {
        if (!text) return { ok: false, error: 'No source text.' };

        setLoading(true);
        setError(null);

        try {
            const safeText = text.substring(0, 25000);
            const prompt = `Generate 15 multiple-choice questions based on the following text.
Return the result as a strictly formatted JSON array of objects.
Each object must have:
- "question": string
- "options": array of 4 strings
- "correctIndex": number (0-3)
- "explanation": string (brief explanation of why the answer is correct)

Do not output any markdown formatting, just the raw JSON.

Text Content:
${safeText}`;

            const response = await generateContent(
                prompt,
                'You are a helpful study assistant that outputs strict JSON.',
                'quiz'
            );

            const parsedQuiz = getStructuredDataFromGeneration(response, 'quiz');
            if (parsedQuiz.length === 0) {
                throw new Error('AI returned invalid quiz data.');
            }

            setQuiz(parsedQuiz);

            let deckId = lastDeckId;
            let warnings = [];

            if (lastDeckId && lastDeckId !== 'demo' && !isDemoMode) {
                const updateResponse = await saveQuizToDeck(lastDeckId, parsedQuiz);
                deckId = updateResponse?.deckId || lastDeckId;
                setRefreshLibrary((prev) => prev + 1);
            } else {
                const saveResult = await saveSession(
                    `Quiz ${new Date().toLocaleDateString()}`,
                    flashcards,
                    parsedQuiz
                );

                if (!saveResult.ok) {
                    toast.error(saveResult.error || 'Generated quiz, but auto-save failed.');
                    return { ok: false, error: saveResult.error };
                }

                deckId = saveResult.deckId;
                warnings = saveResult.warnings || [];
            }

            toast.success(`Quiz generated with ${response?.provider || 'AI'}.`);
            warnings.forEach((warning) => toast(warning));
            return { ok: true, questionCount: parsedQuiz.length, deckId };
        } catch (err) {
            const message = getErrorMessage(err, 'Failed to generate quiz.');
            setError(message);
            toast.error(message);
            return { ok: false, error: message };
        } finally {
            setLoading(false);
        }
    };

    const updateStats = (newStats) => {
        setStats((prev) => ({ ...prev, ...newStats }));
    };

    const loadDeck = async (id) => {
        setLoading(true);
        setError(null);

        try {
            const data = await fetchDeck(id);
            setText(data.sourceText || data.description || '');
            setFlashcards(normalizeFlashcards(data.flashcards));
            setQuiz(normalizeQuizQuestions(data.quiz));
            setLastDeckId(id);
            setActiveDeckTitle(data.title || 'Untitled Deck');
            setUploadStage('ready');
            toast.success('Session loaded!');
        } catch (err) {
            setError(`Failed to load deck: ${getErrorMessage(err, 'Unknown error.')}`);
        } finally {
            setLoading(false);
        }
    };

    const resetUploadStage = () => {
        setUploadStage('idle');
        setError(null);
    };

    const startDemo = useCallback(() => {
        sessionStorage.setItem(DEMO_STORAGE_KEY, '1');
        setIsDemoMode(true);
        setText(DEMO_DECK.sourceText);
        setFlashcards(DEMO_DECK.flashcards);
        setQuiz(DEMO_DECK.quiz);
        setLastDeckId('demo');
        setActiveDeckTitle(DEMO_DECK.title);
        setUploadStage('ready');
        setError(null);
    }, []);

    const exitDemo = useCallback(() => {
        sessionStorage.removeItem(DEMO_STORAGE_KEY);
        setIsDemoMode(false);
        setText('');
        setFlashcards([]);
        setQuiz([]);
        setLastDeckId(null);
        setActiveDeckTitle('');
        setUploadStage('idle');
    }, []);

    const updateFlashcardInDeck = async (cardId, patch) => {
        if (isDemoMode) {
            setFlashcards((prev) => prev.map((card) => (
                card.id === cardId
                    ? {
                        ...card,
                        question: patch.front ?? card.question,
                        answer: patch.back ?? card.answer,
                        explanation: patch.explanation ?? card.explanation,
                    }
                    : card
            )));
            return { ok: true };
        }
        try {
            const response = await patchFlashcard(cardId, patch);
            if (response?.card) {
                setFlashcards((prev) => prev.map((card) => (
                    card.id === cardId ? { ...card, ...response.card } : card
                )));
            }
            return { ok: true, card: response?.card };
        } catch (err) {
            return { ok: false, error: getErrorMessage(err, 'Failed to update card.') };
        }
    };

    const regenerateFlashcard = async (cardId, feedback = '') => {
        if (isDemoMode) {
            toast('Sign up to regenerate cards with AI.');
            return { ok: false, error: 'Demo mode' };
        }
        setLoading(true);
        try {
            const response = await regenerateFlashcardApi(cardId, feedback);
            if (response?.card) {
                setFlashcards((prev) => prev.map((card) => (
                    card.id === cardId ? { ...card, ...response.card } : card
                )));
                toast.success('Card regenerated.');
            }
            return { ok: true, card: response?.card };
        } catch (err) {
            const message = getErrorMessage(err, 'Failed to regenerate card.');
            toast.error(message);
            return { ok: false, error: message };
        } finally {
            setLoading(false);
        }
    };

    return (
        <StudyContext.Provider value={{
            text,
            flashcards,
            quiz,
            loading,
            uploadStage,
            lastDeckId,
            activeDeckTitle,
            setActiveDeckTitle,
            isDemoMode,
            error,
            stats,
            handleFileUpload,
            handleFileUploadAndGenerate,
            handleGenerate,
            generateFlashcards,
            generateQuiz,
            saveSession,
            updateStats,
            loadDeck,
            refreshLibrary,
            resetUploadStage,
            startDemo,
            exitDemo,
            updateFlashcardInDeck,
            regenerateFlashcard,
        }}>
            {children}
        </StudyContext.Provider>
    );
};
