import type { BookDocument } from '../model/types';

export interface HistoryEntry {
  label: string;
  timestamp: string;
  document: BookDocument;
}

export class HistoryManager {
  private past: HistoryEntry[] = [];
  private future: HistoryEntry[] = [];
  private readonly maxEntries: number;

  constructor(maxEntries = 80) {
    this.maxEntries = maxEntries;
  }

  public clear(): void {
    this.past = [];
    this.future = [];
  }

  public push(previousDoc: BookDocument, label: string): void {
    const cloned = structuredClone(previousDoc);
    this.past.push({
      label,
      timestamp: new Date().toISOString(),
      document: cloned,
    });
    if (this.past.length > this.maxEntries) {
      this.past.shift();
    }
    this.future = [];
  }

  public canUndo(): boolean {
    return this.past.length > 0;
  }

  public canRedo(): boolean {
    return this.future.length > 0;
  }

  public getUndoLabel(): string | undefined {
    return this.past[this.past.length - 1]?.label;
  }

  public getRedoLabel(): string | undefined {
    return this.future[this.future.length - 1]?.label;
  }

  public getHistoryTrail(): { label: string; timestamp: string }[] {
    return this.past.map(({ label, timestamp }) => ({ label, timestamp })).reverse();
  }

  public undo(currentDoc: BookDocument): { document: BookDocument; label: string } | null {
    const entry = this.past.pop();
    if (!entry) return null;
    this.future.push({
      label: entry.label,
      timestamp: new Date().toISOString(),
      document: structuredClone(currentDoc),
    });
    return {
      document: structuredClone(entry.document),
      label: entry.label,
    };
  }

  public redo(currentDoc: BookDocument): { document: BookDocument; label: string } | null {
    const entry = this.future.pop();
    if (!entry) return null;
    this.past.push({
      label: entry.label,
      timestamp: new Date().toISOString(),
      document: structuredClone(currentDoc),
    });
    return {
      document: structuredClone(entry.document),
      label: entry.label,
    };
  }
}
