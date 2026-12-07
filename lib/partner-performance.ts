export type Performance = {
  quality: number | null;
  delivery: number | null;
  communication: number | null;
  response: number | null;
  inspection: number | null;
};

// Fictional evidence for the pilot. Null means that no score is available.
export const samplePerformance: Record<"atlas" | "meridian" | "ridge", Performance> = {
  atlas: { quality: 98, delivery: 91, communication: 95, response: 87, inspection: 100 },
  meridian: { quality: 94, delivery: 98, communication: 84, response: 93, inspection: 90 },
  ridge: { quality: null, delivery: null, communication: null, response: null, inspection: null },
};
