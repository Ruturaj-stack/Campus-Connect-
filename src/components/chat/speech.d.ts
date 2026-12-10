// Minimal Web Speech API declarations (not included in TypeScript's DOM lib).
interface CcSpeechAlternative {
  readonly transcript: string;
  readonly confidence: number;
}

interface CcSpeechResult {
  readonly isFinal: boolean;
  readonly length: number;
  readonly [index: number]: CcSpeechAlternative;
}

interface CcSpeechResultList {
  readonly length: number;
  readonly [index: number]: CcSpeechResult;
}

interface CcSpeechRecognitionEvent extends Event {
  readonly resultIndex: number;
  readonly results: CcSpeechResultList;
}

interface CcSpeechRecognitionErrorEvent extends Event {
  readonly error: string;
  readonly message: string;
}

interface CcSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: CcSpeechRecognitionEvent) => void) | null;
  onerror: ((event: CcSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type CcSpeechRecognitionConstructor = new () => CcSpeechRecognition;

interface Window {
  SpeechRecognition?: CcSpeechRecognitionConstructor;
  webkitSpeechRecognition?: CcSpeechRecognitionConstructor;
}
