export class BionicAlgorithm {
  private intensity: number = 50;

  constructor(algorithmString: string) {
    // Simple algorithm - just use intensity
  }

  public updateConfig(algorithmString: string): void {
    // Simple update
  }

  public calculateHighlightLength(word: string): number {
    const cleanWord = word.replace(/[^\w]/g, '');
    if (cleanWord.length <= 1) return 0;
    if (cleanWord.length <= 3) return 1;
    
    // Calculate based on word length and intensity
    const ratio = this.intensity / 100;
    const baseLength = Math.ceil(cleanWord.length * 0.4); // 40% of word
    const adjustedLength = Math.ceil(baseLength * ratio);
    
    return Math.min(adjustedLength, cleanWord.length - 1);
  }
}