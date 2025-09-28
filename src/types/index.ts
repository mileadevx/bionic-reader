export interface BionicSettings {
  highlightStyle: string;
  restStyle: string;
  algorithm: string;
  autoApply: boolean;
  excludedPatterns: string[];
  intensity: number;
  readingSpeed: 'slow' | 'medium' | 'fast' | 'custom';
  colorScheme: 'default' | 'dark' | 'high-contrast' | 'custom';
  fontSize: number;
  lineHeight: number;
  wordSpacing: number;
  enableAnimations: boolean;
  skipCommonWords: boolean;
  customColors: {
    highlight: string;
    rest: string;
    background: string;
  };
}

export interface AlgorithmConfig {
  exclude: boolean;
  sizes: number[];
  restRatio: number;
  minWordLength: number;
  maxHighlightRatio: number;
}

export interface ReadingStats {
  wordsProcessed: number;
  timeSpent: number;
  pagesRead: number;
  averageReadingSpeed: number;
  lastSession: Date;
}

export interface TextNode {
  element: Node;
  originalText: string;
  processedText: string;
  isProcessed: boolean;
}

export interface ProcessingOptions {
  skipElements: string[];
  preserveFormatting: boolean;
  respectLanguage: boolean;
  enableSmartSkipping: boolean;
}

export const DEFAULT_SETTINGS: BionicSettings = {
  highlightStyle: 'font-weight: 700; color: #2563eb;',
  restStyle: 'opacity: 0.7; color: #64748b;',
  algorithm: '- 0 1 1 2 0.4',
  autoApply: false,
  excludedPatterns: [],
  intensity: 50,
  readingSpeed: 'medium',
  colorScheme: 'default',
  fontSize: 16,
  lineHeight: 1.6,
  wordSpacing: 0,
  enableAnimations: true,
  skipCommonWords: true,
  customColors: {
    highlight: '#2563eb',
    rest: '#64748b',
    background: '#ffffff',
  },
};

export const COMMON_WORDS = [
  'the',
  'be',
  'to',
  'of',
  'and',
  'a',
  'an',
  'in',
  'that',
  'have',
  'i',
  'it',
  'for',
  'not',
  'on',
  'with',
  'he',
  'as',
  'you',
  'do',
  'at',
  'this',
  'but',
  'his',
  'by',
  'from',
  'they',
  'we',
  'say',
  'her',
  'she',
  'or',
  'will',
  'my',
  'one',
  'all',
  'would',
  'there',
  'their',
  'what',
  'so',
  'up',
  'out',
  'if',
  'about',
  'who',
  'get',
  'which',
  'go',
  'me',
  'when',
  'make',
  'can',
  'like',
  'time',
  'no',
  'just',
  'him',
  'know',
  'take',
  'people',
  'into',
  'year',
  'your',
  'good',
  'some',
  'could',
  'them',
  'see',
  'other',
  'than',
  'then',
  'now',
  'look',
  'only',
  'come',
  'its',
  'over',
  'think',
  'also',
  'back',
  'after',
  'use',
  'two',
  'how',
  'our',
  'work',
  'first',
  'well',
  'way',
  'even',
  'new',
  'want',
  'because',
  'any',
  'these',
  'give',
  'day',
  'most',
  'us',
];
