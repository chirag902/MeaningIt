'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import {
  ArrowRightLeft,
  Copy,
  Loader2,
  Mic,
  Volume2,
  Info,
  Lightbulb,
  Shield,
  Trash2,
  Share2,
  UserRound,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { SavedPhrases } from '@/components/saved-phrases';
import { DocSummary } from '@/components/doc-summary';
import { SendFlow } from '@/components/send-flow';
import { cn } from '@/lib/utils';
import { LanguageSelect } from '@/components/language-select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { languages } from '@/lib/languages';
import { handleTranslation } from '@/app/actions';
import { useToast } from '@/hooks/use-toast';
import { useGamification } from '@/hooks/use-gamification';
import { useSpeak } from '@/hooks/use-speak';
import { useSpeechRecognition } from '@/hooks/use-speech-recognition';
import { VoiceVisualizer } from './voice-visualizer';
import { useOnlineStatus } from '@/hooks/use-network';
import { useSlowHint } from '@/hooks/use-network';

/* -------------------------------------------------------------------------- */
/* Heavy tabs load on first open instead of with the page                     */
/* -------------------------------------------------------------------------- */
function TabLoading() {
  return (
    <div className="space-y-3 p-2" role="status" aria-label="Loading">
      <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
      <div className="h-40 animate-pulse rounded-md bg-muted" />
      <div className="h-10 w-1/2 animate-pulse rounded bg-muted" />
    </div>
  );
}

const ImageTranslator = dynamic(
  () => import('./image-translator').then((m) => m.ImageTranslator),
  { ssr: false, loading: () => <TabLoading /> },
);

const LiveTranslator = dynamic(
  () => import('./live-translator').then((m) => m.LiveTranslator),
  { ssr: false, loading: () => <TabLoading /> },
);

const ChatbotTutor = dynamic(
  () => import('./chatbot-tutor').then((m) => m.ChatbotTutor),
  { ssr: false, loading: () => <TabLoading /> },
);

const GamificationProfile = dynamic(
  () => import('./gamification-profile').then((m) => m.GamificationProfile),
  { ssr: false, loading: () => <TabLoading /> },
);
const TAB_TRIGGER_CLASS =
  'min-h-11 rounded-none border-b-2 border-transparent px-1 text-xs font-medium text-muted-foreground shadow-none transition-colors data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none sm:px-3 sm:text-sm md:min-h-12 md:text-base';
/* -------------------------------------------------------------------------- */
/* Configuration                                                              */
/* -------------------------------------------------------------------------- */

const MAX_SOURCE_TEXT_LENGTH = 5_000;
const DRAFT_KEY = 'meaningit:draft';
const PAIR_KEY = 'meaningit:pair';
// Every pause in typing costs one AI request, so wait a little longer.
const AUTO_TRANSLATE_DEBOUNCE_MS = 500;
// A finished sentence is translated almost at once.
const SENTENCE_END = /[.?!।]\s*$/;
const RATE_LIMIT_COOLDOWN_MS = 10_000;
const ERROR_TOAST_DEDUPE_MS = 5_000;
const MAX_SUGGESTIONS = 5;

function getLanguageName(code: string): string {
  return languages.find((language) => language.code === code)?.name ?? code;
}

const findLang = (base: string) =>
  languages.find(
    (language) =>
      language.code.toLowerCase().split('-')[0] === base &&
      language.code !== 'auto',
  );


/* -------------------------------------------------------------------------- */
/* Component                                                                  */
/* -------------------------------------------------------------------------- */

export function Translator() {
  const [sourceLang, setSourceLang] = React.useState('auto');
  const [targetLang, setTargetLang] = React.useState('hi-IN');
  const [pairReady, setPairReady] = React.useState(false);
  const [sourceText, setSourceText] = React.useState('');
  const [translatedText, setTranslatedText] = React.useState('');
  const [detectedLangName, setDetectedLangName] = React.useState<string | null>(null);
  const [isTranslating, setIsTranslating] = React.useState(false);
  const [toneAnalysis, setToneAnalysis] = React.useState<string | null>(null);
  const [toneSuggestions, setToneSuggestions] = React.useState<string[]>([]);
  const [register, setRegister] = React.useState<'' | 'casual' | 'respectful' | 'formal'>('');
  const [romanization, setRomanization] = React.useState<{ of: string; text: string } | null>(null);
  const [caution, setCaution] = React.useState('');
  const [tab, setTab] = React.useState('send');
  const [isAnalyzing, setIsAnalyzing] = React.useState(false);
  const [isPrivateMode, setIsPrivateMode] = React.useState(false);
  // Bumped when a rate-limit cooldown ends, to re-run the auto-translation.
  const [retryTick, setRetryTick] = React.useState(0);

  // Back-translation, tied to the exact translation it was made from.
  const [check, setCheck] = React.useState<{ of: string; text: string } | null>(null);
  const [isChecking, setIsChecking] = React.useState(false);
  const detectedCode = languages.find(
    (l) => l.name.toLowerCase() === detectedLangName?.toLowerCase(),
  )?.code;
  const swapSource = sourceLang === 'auto' ? detectedCode : sourceLang;

  const { toast } = useToast();
  const { logTextTranslation, logImageTranslation, logTutorMessage } = useGamification();
  const { speak, isSpeaking } = useSpeak();
  const isOnline = useOnlineStatus();
         const isSlow = useSlowHint(isTranslating);

  // Restore the last language pair, or choose sensible browser-locale defaults.
  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(PAIR_KEY);
      if (saved) {
        const { s, t } = JSON.parse(saved) as { s?: string; t?: string };
        if (s && languages.some((language) => language.code === s)) {
          setSourceLang(s);
        }
        if (t && t !== 'auto' && languages.some((language) => language.code === t)) {
          setTargetLang(t);
        }
        setPairReady(true);
        return;
      }
    } catch {
      // Storage blocked or invalid; fall through to locale defaults.
    }

    const base = (navigator.language || 'en').toLowerCase().split('-')[0];
    const own = findLang(base);

    if (base === 'en') {
      const hindi = findLang('hi');
      if (hindi) setTargetLang(hindi.code);
    } else if (own) {
      setSourceLang(own.code);
      const english = findLang('en');
      if (english) setTargetLang(english.code);
    }

    setPairReady(true);
  }, []);

  // Save the selected pair only after restoration and never in Private mode.
  React.useEffect(() => {
    if (!pairReady || isPrivateMode) return;
    try {
      window.localStorage.setItem(
        PAIR_KEY,
        JSON.stringify({ s: sourceLang, t: targetLang }),
      );
    } catch {
      // Ignore storage errors.
    }
  }, [pairReady, sourceLang, targetLang, isPrivateMode]);

  // Restore once on mount.
React.useEffect(() => {
  try {
    const saved = window.sessionStorage.getItem(DRAFT_KEY);
    if (saved) setSourceText(saved.slice(0, MAX_SOURCE_TEXT_LENGTH));
  } catch {
    // Storage can be blocked; ignore.
  }
}, []);

// Save (debounced). Never saves in Private mode.
React.useEffect(() => {
  const timer = setTimeout(() => {
    try {
      if (isPrivateMode || !sourceText) {
        window.sessionStorage.removeItem(DRAFT_KEY);
      } else {
        window.sessionStorage.setItem(DRAFT_KEY, sourceText);
      }
    } catch {
      // Ignore.
    }
  }, 500);

  return () => clearTimeout(timer);
}, [sourceText, isPrivateMode])

  /* ------------------------------ Refs ----------------------------------- */

  const mountedRef = React.useRef(true);
  const requestIdRef = React.useRef(0);
  // Key of the request last sent. Identical requests are never sent twice.
  const lastKeyRef = React.useRef('');
  const cooldownUntilRef = React.useRef(0);
  const retryTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastErrorToastRef = React.useRef({ description: '', at: 0 });
  const isFirstPrivateRunRef = React.useRef(true);

  // Latest values for async code, so callbacks never need them as dependencies.
  const sourceLangRef = React.useRef(sourceLang);
  const targetLangRef = React.useRef(targetLang);
  const registerRef = React.useRef(register);
  const privateModeRef = React.useRef(isPrivateMode);
  const toastRef = React.useRef(toast);
  const logTextTranslationRef = React.useRef(logTextTranslation);
  const logImageTranslationRef = React.useRef(logImageTranslation);
  const logTutorMessageRef = React.useRef(logTutorMessage);

  React.useEffect(() => {
    sourceLangRef.current = sourceLang;
    targetLangRef.current = targetLang;
    registerRef.current = register;
    privateModeRef.current = isPrivateMode;
    toastRef.current = toast;
    logTextTranslationRef.current = logTextTranslation;
    logImageTranslationRef.current = logImageTranslation;
    logTutorMessageRef.current = logTutorMessage;
  });

  /* ------------------------------ Helpers -------------------------------- */

  /** Shows an error toast, skipping repeats of the same message. */
  const notifyError = React.useCallback((title: string, description: string) => {
    const now = Date.now();
    const last = lastErrorToastRef.current;

    if (last.description === description && now - last.at < ERROR_TOAST_DEDUPE_MS) return;

    lastErrorToastRef.current = { description, at: now };
    toastRef.current({ variant: 'destructive', title, description });
  }, []);

  const clearTranslationResult = React.useCallback(() => {
    setTranslatedText('');
    setDetectedLangName(null);
    setToneAnalysis(null);
    setToneSuggestions([]);
  }, []);

  /* ------------------------------ Speech input --------------------------- */

  const handleSpeechResult = React.useCallback(
    (spokenText: string) => {
      if (spokenText.length > MAX_SOURCE_TEXT_LENGTH) {
        notifyError('Speech too long', 'Please speak a shorter sentence and try again.');
        return;
      }

      setSourceText(spokenText);
    },
    [notifyError],
  );

  const {
    isSupported: isSpeechSupported,
    isListening,
    start: startListening,
    stop: stopListening,
    abort: abortListening,
  } = useSpeechRecognition({ onResult: handleSpeechResult });

  /* ------------------------------ Translation ---------------------------- */

  const performTranslation = React.useCallback(
    async (rawText: string) => {
      const text = rawText.trim();

      if (!text) {
        requestIdRef.current += 1;
        lastKeyRef.current = '';
        clearTranslationResult();
        setIsTranslating(false);
        return;
      }

      if (text.length > MAX_SOURCE_TEXT_LENGTH) {
        notifyError(
          'Text too long',
          `Please keep your text under ${MAX_SOURCE_TEXT_LENGTH.toLocaleString()} characters.`,
        );
        return;
      }

      const currentSource = sourceLangRef.current;
      const currentTarget = targetLangRef.current;
      const tone = registerRef.current;

      // Skip identical requests (same text, languages and tone).
      const key = `${currentSource}|${currentTarget}|${tone}|${text}`;
      if (key === lastKeyRef.current) return;

      // During a rate-limit cooldown, wait: the retry tick re-runs this later.
      if (Date.now() < cooldownUntilRef.current) return;

      const requestId = ++requestIdRef.current;
      lastKeyRef.current = key;
      setIsTranslating(true);

      try {
        const result = await handleTranslation({
          text,
          sourceLanguage: currentSource === 'auto' ? 'auto' : getLanguageName(currentSource),
          targetLanguage: getLanguageName(currentTarget),
          isSpeedBoosted: false,
          analyze: false,
          register: tone || undefined,
          isPrivate: privateModeRef.current,
        });

        // Ignore stale responses from older requests.
        if (!mountedRef.current || requestId !== requestIdRef.current) return;

        if (result.success) {
          const translation = result.translation?.trim() ?? '';

          setTranslatedText(translation);
          setIsAnalyzing(false);
          setDetectedLangName(result.detectedLanguageName?.trim() || null);
          setRomanization(null);
          setToneAnalysis(result.toneAnalysis?.trim() || null);
          setToneSuggestions(
            Array.isArray(result.suggestions)
              ? result.suggestions
                  .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
                  .slice(0, MAX_SUGGESTIONS)
              : [],
          );

          if (!privateModeRef.current && translation) {
            logTextTranslationRef.current(currentTarget);
          }

          return;
        }

        // Failed: allow the same text to be retried later.
        lastKeyRef.current = '';

        if (result.code === 'RATE_LIMITED' || result.code === 'SERVICE_BUSY') {
          cooldownUntilRef.current = Date.now() + RATE_LIMIT_COOLDOWN_MS;

          if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
          retryTimerRef.current = setTimeout(() => {
            retryTimerRef.current = null;
            if (mountedRef.current) setRetryTick((tick) => tick + 1);
          }, RATE_LIMIT_COOLDOWN_MS + 50);
        }

        notifyError(
          'Translation Error',
          result.error || 'Could not translate the text. Please try again.',
        );
      } catch (error: unknown) {
        if (!mountedRef.current || requestId !== requestIdRef.current) return;

        lastKeyRef.current = '';
        console.error('[Translator] Translation failed.', error);

        notifyError(
          'Translation Error',
          'Something went wrong while translating. Please try again.',
        );
      } finally {
        if (mountedRef.current && requestId === requestIdRef.current) {
          setIsTranslating(false);
        }
      }
    },
    [clearTranslationResult, notifyError],
  );

// Debounced auto-translation.
React.useEffect(() => {
  if (!sourceText.trim()) {
    requestIdRef.current += 1;
    lastKeyRef.current = '';
    clearTranslationResult();
    setIsTranslating(false);
    return;
  }

  // Don't send translation requests while offline.
  if (!isOnline) return;

  const timer = setTimeout(() => {
    void performTranslation(sourceText);
  }, SENTENCE_END.test(sourceText) ? 100 : AUTO_TRANSLATE_DEBOUNCE_MS);

  return () => clearTimeout(timer);
}, [
  sourceText,
  sourceLang,
  targetLang,
  register,
  retryTick,
  isOnline, // ADDED
  performTranslation,
  clearTranslationResult,
]);

  // Reset when Private Mode changes (skipped on first render).
  React.useEffect(() => {
    if (isFirstPrivateRunRef.current) {
      isFirstPrivateRunRef.current = false;
      return;
    }

    if (isPrivateMode) {
      toastRef.current({
        title: 'Private Mode Enabled',
        description: 'Translation history and activity will not be saved.',
      });
    }

    requestIdRef.current += 1;
    lastKeyRef.current = '';
    setSourceText('');
    clearTranslationResult();
    setIsTranslating(false);
  }, [isPrivateMode, clearTranslationResult]);

  /* ------------------------------ Handlers ------------------------------- */

  const handleMeaningCheck = async () => {
    const of = translatedText;
    setIsChecking(true);
    try {
      const result = await handleTranslation({
        text: of,
        sourceLanguage: getLanguageName(targetLang),
        targetLanguage:
          sourceLang === 'auto' ? detectedLangName ?? 'English' : getLanguageName(sourceLang),
        isSpeedBoosted: true,
        isPrivate: isPrivateMode,
      });
      if (result.success) setCheck({ of, text: result.translation });
      else notifyError('Meaning check failed', result.error);
    } catch {
      notifyError('Meaning check failed', 'Please try again.');
    } finally {
      setIsChecking(false);
    }
  };

  const handleAnalyze = async () => {
    const requestId = ++requestIdRef.current;
    setIsAnalyzing(true);
    try {
      const result = await handleTranslation({
        text: sourceText.trim(),
        sourceLanguage: sourceLang === 'auto' ? 'auto' : getLanguageName(sourceLang),
        targetLanguage: getLanguageName(targetLang),
        analyze: true,
        register: register || undefined,
        isPrivate: isPrivateMode,
      });
      if (requestId !== requestIdRef.current) return;
      if (!result.success) return notifyError('Could not get details', result.error);
      // Show the translation these details were written for.
      setTranslatedText(result.translation);
      setToneAnalysis(result.toneAnalysis || null);
      setToneSuggestions(result.suggestions);
      setRomanization({ of: result.translation, text: result.romanization ?? '' });
      setCaution(result.caution ?? '');
    } catch {
      notifyError('Could not get details', 'Please try again.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSwapLanguages = React.useCallback(() => {
    if (!swapSource) {
      toastRef.current({
        title: "Can't swap from Auto-detect",
        description: 'Please select a specific source language before swapping.',
      });
      return;
    }

    abortListening();

    requestIdRef.current += 1;
    lastKeyRef.current = '';

    setSourceLang(targetLang);
    setTargetLang(swapSource);
    // The auto-translation effect translates the swapped text.
    setSourceText(translatedText.trim() ? translatedText : '');
    setDetectedLangName(null);
    setToneAnalysis(null);
    setToneSuggestions([]);
    setIsTranslating(false);
  }, [abortListening, swapSource, targetLang, translatedText]);

  const handleCopyToClipboard = React.useCallback(async () => {
    const text = translatedText.trim();
    if (!text) return;

    try {
      if (!navigator.clipboard || !window.isSecureContext) {
        throw new Error('Clipboard API unavailable.');
      }

      await navigator.clipboard.writeText(text);

      toastRef.current({
        title: 'Copied to clipboard',
        description: 'The translated text has been copied.',
      });
    } catch (error: unknown) {
      console.error('[Translator] Clipboard copy failed.', error);

      toastRef.current({
        variant: 'destructive',
        title: 'Copy failed',
        description: 'Your browser blocked clipboard access. Please copy the text manually.',
      });
    }
  }, [translatedText]);

  const handleListen = React.useCallback(() => {
    if (isListening) {
      stopListening();
      return;
    }

    if (isTranslating) return;

    if (sourceLang === 'auto') {
      toastRef.current({
        variant: 'destructive',
        title: 'Select a language',
        description: 'Choose a specific source language before using voice input.',
      });
      return;
    }

    startListening(sourceLang);
  }, [isListening, isTranslating, sourceLang, startListening, stopListening]);

  const handleClearText = React.useCallback(() => {
    abortListening();

    requestIdRef.current += 1;
    lastKeyRef.current = '';

    setSourceText('');
    clearTranslationResult();
    setIsTranslating(false);
  }, [abortListening, clearTranslationResult]);

  const handleSpeakTranslation = React.useCallback(() => {
    if (!translatedText) return;

    // useSpeak handles its own errors and fallbacks.
    void speak({ text: translatedText, lang: targetLang });
  }, [speak, targetLang, translatedText]);

  const onImageTranslateSuccess = React.useCallback(() => {
    if (!privateModeRef.current) logImageTranslationRef.current();
  }, []);

  const onTutorMessageSent = React.useCallback(() => {
    if (!privateModeRef.current) logTutorMessageRef.current();
  }, []);

  /* ------------------------------ Lifecycle ------------------------------ */

  React.useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      requestIdRef.current += 1;

      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
    };
  }, []);

  const sourceLanguageName = getLanguageName(sourceLang);
  const targetLanguageName = getLanguageName(targetLang);

  /* -------------------------------- Render ------------------------------- */

  return (
    <Card className="mx-auto w-full max-w-4xl rounded-2xl lg:max-w-6xl border-0 bg-card shadow-none sm:border sm:shadow-card">
      <CardHeader className={cn('border-b p-4', tab === 'docs' && 'hidden')}>
        <div className="flex items-center justify-center gap-2 sm:gap-4">
          {tab === 'send' ? (
            <span className="text-sm font-medium">Their language</span>
          ) : (
            <>
          <LanguageSelect
            label="Source language"
            allowAuto
            remember={!isPrivateMode}
            value={sourceLang}
            onChange={(value) => {
              abortListening();
              setSourceLang(value);
              setDetectedLangName(null);
            }}
          />

          {/* Swap */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleSwapLanguages}
            className="shrink-0"
            disabled={!swapSource || isTranslating}
            aria-label="Swap source and target languages"
            title="Swap languages"
          >
            <ArrowRightLeft className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
          </Button>

            </>
          )}

          <LanguageSelect
            label="Target language"
            remember={!isPrivateMode}
            value={targetLang}
            onChange={setTargetLang}
          />
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <Tabs value={tab} onValueChange={setTab} className="w-full pb-24 md:pb-0">
        <TabsList className="fixed inset-x-0 bottom-0 z-50 mx-0 mt-0 grid h-auto w-full max-w-none grid-cols-[repeat(6,1fr)_auto] rounded-none border-t border-b-0 bg-card p-0 pb-[env(safe-area-inset-bottom)] shadow-sm md:static md:mx-auto md:mt-4 md:w-full md:max-w-3xl md:border-b md:border-t-0 md:bg-transparent md:pb-0 md:shadow-none">
  <TabsTrigger value="send" className={TAB_TRIGGER_CLASS}>
    Send
  </TabsTrigger>
  <TabsTrigger value="docs" className={TAB_TRIGGER_CLASS}>
    Docs
  </TabsTrigger>
  <TabsTrigger value="text" className={TAB_TRIGGER_CLASS}>
    Text
  </TabsTrigger>

  <TabsTrigger value="image" className={TAB_TRIGGER_CLASS}>
    Image
  </TabsTrigger>

  <TabsTrigger value="live" className={TAB_TRIGGER_CLASS}>
    Live
  </TabsTrigger>

  <TabsTrigger value="tutor" className={TAB_TRIGGER_CLASS}>
    Tutor
  </TabsTrigger>

  <TabsTrigger value="profile" className={`${TAB_TRIGGER_CLASS} px-5`} aria-label="Profile">
    <UserRound className="h-4 w-4" aria-hidden="true" />
  </TabsTrigger>
</TabsList>

          {/* ==================== TEXT ==================== */}
          {/* Kept mounted so a draft or summary survives a tab switch. */}
          <TabsContent value="send" forceMount className="p-4 data-[state=inactive]:hidden sm:p-6">
          <SendFlow theirLanguage={getLanguageName(targetLang)} languageCode={targetLang} isPrivate={isPrivateMode} />
          </TabsContent>
          <TabsContent value="docs" forceMount className="p-4 data-[state=inactive]:hidden sm:p-6">
            <DocSummary />
          </TabsContent>

          <TabsContent value="text" className="p-4 sm:p-6">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {/* Source panel */}
                <div className="flex min-w-0 flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold">{sourceLanguageName}</p>
                    <p className="text-xs text-muted-foreground">
                      {sourceLang === 'auto' ? 'Automatic language detection' : 'Source text'}
                    </p>
                  </div>

                  {sourceText.length > 0 && (
                    <span className="text-xs tabular-nums text-muted-foreground">
                      {sourceText.length.toLocaleString()}/
                      {MAX_SOURCE_TEXT_LENGTH.toLocaleString()}
                    </span>
                  )}
                </div>

                <div className="relative">
                  <Textarea
                    placeholder={
                      isPrivateMode
                        ? 'Private mode is on. Translation activity will not be saved.'
                        : 'Enter text to translate...'
                    }
                    value={sourceText}
                    onChange={(event) =>
                      setSourceText(event.target.value.slice(0, MAX_SOURCE_TEXT_LENGTH))
                    }
                    maxLength={MAX_SOURCE_TEXT_LENGTH}
                    className="h-48 resize-none bg-transparent text-base"
                    aria-label="Text to translate"
                    dir="auto"
                    aria-describedby="translator-source-help"
                  />

                  {isTranslating && (
                    <div
                      className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-md bg-background/40 backdrop-blur-[1px]"
                      aria-hidden="true"
                    >
                      <Loader2 className="h-6 w-6 animate-spin text-primary" />
                    </div>
                  )}
                </div>

                {isSlow && (
  <p className="text-xs text-muted-foreground" role="status">
    Still working. Your connection may be slow.
  </p>
)}

                <div
                  id="translator-source-help"
                  className="flex min-h-10 items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    <Button
                      type="button"
                      onClick={handleListen}
                      variant="outline"
                      size="icon"
                      disabled={!isSpeechSupported || isTranslating}
                      aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
                      title={
                        !isSpeechSupported
                          ? 'Speech recognition is not supported'
                          : isListening
                            ? 'Stop listening'
                            : 'Voice input'
                      }
                    >
                      {isListening ? (
                        <VoiceVisualizer />
                      ) : (
                        <Mic className="h-5 w-5" aria-hidden="true" />
                      )}
                    </Button>

                    {isListening && (
                      <span className="text-sm text-muted-foreground" role="status">
                        Listening...
                      </span>
                    )}

                    {!isListening && sourceLang === 'auto' && detectedLangName && (
                      <div className="text-sm text-muted-foreground">
                        Detected:{' '}
                        <span className="font-medium text-foreground">{detectedLangName}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-x-4">
                    <div className="flex items-center space-x-2">
                      <Switch
                        id="private-mode"
                        checked={isPrivateMode}
                        onCheckedChange={setIsPrivateMode}
                        aria-label="Private mode"
                      />

                      <Label
                        htmlFor="private-mode"
                        className="flex cursor-pointer items-center gap-1.5"
                      >
                        <Shield className="h-4 w-4 text-primary" aria-hidden="true" />
                        <span className="text-sm font-medium">Private</span>
                      </Label>
                    </div>

                  </div>
                </div>

                {/* Tone analysis */}
                {toneAnalysis && (
                  
                  <Card className="overflow-hidden border-dashed bg-muted/30 p-3">
                    <CardContent className="p-0">
                      <div className="flex items-start gap-3">
                        <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />

                        <div className="min-w-0">
                        <p className="break-words text-sm text-muted-foreground">{toneAnalysis}</p>
                        
                        </div>
                      </div>

                      {toneSuggestions.length > 0 && (
                        <div className="mt-3 border-t border-dashed pt-3">
                          <div className="flex items-start gap-3">
                            <Lightbulb
                              className="mt-0.5 h-5 w-5 shrink-0 text-primary"
                              aria-hidden="true"
                            />

                            <div className="min-w-0">
                              <p className="text-sm font-semibold">Suggestions</p>

                              <div className="mt-2 flex flex-col items-start gap-2">
                         {toneSuggestions.map((suggestion, index) => (
                           <Button
                      type="button"
                  key={`${suggestion}-${index}`}
                      variant="outline"
      size="sm"
      onClick={() => setSourceText(suggestion.slice(0, MAX_SOURCE_TEXT_LENGTH))}
      className="h-auto min-h-8 max-w-full justify-start whitespace-normal break-words bg-background px-3 py-1.5 text-left text-xs leading-snug hover:bg-muted"
    >
      {suggestion}
    </Button>
  ))}
</div>
                            </div>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}
              </div>

              {/* Translation panel */}
                <div className="relative flex min-w-0 flex-col gap-4">
                <div>
                  <p className="text-sm font-semibold">{targetLanguageName}</p>
                  <p className="text-xs text-muted-foreground">Translation</p>
                </div>

                <Textarea
                  placeholder="Translation"
                  value={translatedText}
                  readOnly
                 className="h-48 resize-none bg-muted/50 text-lg leading-relaxed"
                  aria-label="Translated text"
                  dir="auto"
                  lang={targetLang}
                />

                {romanization?.of === translatedText && romanization.text && (
                  <p className="break-words text-sm italic text-muted-foreground" lang="und-Latn">
                    {romanization.text}
                  </p>
                )}

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    onClick={() => {
                      void handleCopyToClipboard();
                    }}
                    variant="outline"
                    size="icon"
                    disabled={!translatedText}
                    aria-label="Copy translation"
                    title="Copy translation"
                  >
                    <Copy className="h-5 w-5" aria-hidden="true" />
                  </Button>

                  <Button
                    type="button"
                    onClick={handleSpeakTranslation}
                    variant="outline"
                    size="icon"
                    disabled={!translatedText || isSpeaking}
                    aria-label="Listen to translation"
                    title="Listen to translation"
                  >
                    {isSpeaking ? (
                      <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Volume2 className="h-5 w-5" aria-hidden="true" />
                    )}
                  </Button>

                  {translatedText && (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Share translation"
                      title="Share"
                      onClick={() => {
                        // A cancelled share sheet rejects; nothing to report.
                        if (navigator.share) void navigator.share({ text: translatedText }).catch(() => {});
                        else void handleCopyToClipboard();
                      }}
                    >
                      <Share2 className="h-5 w-5" aria-hidden="true" />
                    </Button>
                  )}

                  {translatedText && (
                    <Button
                      type="button"
                      onClick={handleClearText}
                      variant="ghost"
                      size="icon"
                      aria-label="Clear translation"
                      title="Clear"
                    >
                      <Trash2 className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    </Button>
                  )}

                </div>

                <fieldset>
                  <legend className="sr-only">Tone of the translation</legend>
                  <div className="grid grid-cols-4 gap-1 rounded-xl bg-muted p-1">
                    {(
                      [
                        ['', 'Natural'],
                        ['casual', 'Casual'],
                        ['respectful', 'Respectful'],
                        ['formal', 'Formal'],
                      ] as const
                    ).map(([value, label]) => (
                      <label key={label} className="min-w-0 cursor-pointer">
                        <input
                          type="radio"
                          name="register"
                          className="peer sr-only"
                          checked={register === value}
                          onChange={() => setRegister(value)}
                        />
                        <span className="flex min-h-10 items-center justify-center rounded-lg text-xs text-muted-foreground transition-colors peer-checked:bg-card peer-checked:font-semibold peer-checked:text-foreground peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-ring sm:text-sm">
                          {label}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                {translatedText && (
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11"
                      disabled={isChecking || isTranslating || !isOnline}
                      onClick={() => void handleMeaningCheck()}
                    >
                      {isChecking ? 'Checking…' : 'Check meaning'}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11"
                      disabled={isAnalyzing || isTranslating || !isOnline}
                      onClick={() => void handleAnalyze()}
                    >
                      {isAnalyzing ? 'Loading…' : 'Tone & sound'}
                    </Button>
                  </div>
                )}

                {romanization?.of === translatedText && caution && (
                  <p className="rounded-xl bg-muted px-3 py-2 text-sm" role="status">{caution}</p>
                )}

                <SavedPhrases
                  canSave={!isPrivateMode && !isTranslating}
                  current={{ source: sourceText.trim(), translation: translatedText, lang: targetLang }}
                />

                {check && check.of === translatedText && (
                  <div className="border-l-2 border-primary pl-3" role="status">
                    <p className="text-xs text-muted-foreground">
                      Reads back as (AI check, not a guarantee)
                    </p>
                    <p className="mt-1 break-words" dir="auto">{check.text}</p>
                  </div>
                )}
              </div>
            </div>
          </TabsContent>

          {/* ==================== IMAGE ==================== */}
          <TabsContent value="image" className="p-6">
            <ImageTranslator
              targetLang={targetLang}
              onTranslateSuccess={onImageTranslateSuccess}
            />
          </TabsContent>

          {/* ==================== LIVE ==================== */}
          <TabsContent value="live" className="p-6">
            <LiveTranslator
              lang1={swapSource ?? (targetLang.startsWith('en') ? 'hi-IN' : 'en-US')}
              lang2={targetLang}
            />
          </TabsContent>

          {/* ==================== TUTOR ==================== */}
          <TabsContent value="tutor" className="p-6">
            <ChatbotTutor
              targetLang={targetLang}
              onMessageSent={onTutorMessageSent}
              isPrivate={isPrivateMode}
            />
          </TabsContent>

          {/* ==================== PROFILE ==================== */}
          <TabsContent value="profile" className="p-6">
            <GamificationProfile />
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}