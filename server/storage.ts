// No storage needed for this application - everything is processed in memory
export interface IStorage {
  // This app doesn't need persistent storage
}

export class MemStorage implements IStorage {
  constructor() {
    // No persistent storage needed
  }
}

export const storage = new MemStorage();
