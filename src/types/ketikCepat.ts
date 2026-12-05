export type WordMode = 'id-common' | 'id-advanced' | 'en-common' | 'code-syntax';

export type DurationOption = 30 | 60 | 120;

export type WordStatus = 'pending' | 'active' | 'correct' | 'incorrect';

export interface WordItem {
  id: number;
  text: string;
  typed: string;
  status: WordStatus;
}

export interface TimelinePoint {
  second: number;
  wpm: number;
  rawWpm: number;
  accuracy: number;
}

export interface LiveMetrics {
  wpm: number;
  rawWpm: number;
  cpm: number;
  accuracy: number;
  correctChars: number;
  incorrectChars: number;
  totalKeystrokes: number;
  correctKeystrokes: number;
  correctWords: number;
  incorrectWords: number;
  elapsedSeconds: number;
  remainingSeconds: number;
}

export interface TypingResult {
  id: string;
  timestamp: string;
  participantName: string;
  className: string;
  mode: WordMode;
  modeLabel: string;
  duration: DurationOption;
  wpm: number;
  rawWpm: number;
  cpm: number;
  accuracy: number;
  correctChars: number;
  incorrectChars: number;
  correctWords: number;
  incorrectWords: number;
  peakWpm: number;
  timeline: TimelinePoint[];
}

export interface ClassroomScore {
  id: string;
  timestamp: string;
  participantName: string;
  className: string;
  mode: string;
  modeLabel: string;
  duration: number;
  wpm: number;
  rawWpm: number;
  cpm: number;
  accuracy: number;
  correctChars: number;
  incorrectChars: number;
  correctWords: number;
  incorrectWords: number;
  peakWpm: number;
  createdAtMs: number;
}
