export type Bucket = "0-5" | "6-10" | "11+";
export type Prediction = { cycle: number; innings: number; over: number; bucket: Bucket; points: number | null };
export type PredictionInput = { innings: number; over: number; bucket: Bucket };
