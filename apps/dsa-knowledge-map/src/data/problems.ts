import catalog from "./catalog.json";

export type Problem = {
  id: string;
  leetcodeId: number;
  slug: string;
  folder: string;
  title: string;
  difficulty: "Easy" | "Medium" | "Hard" | "Unknown";
  pattern: string;
  variant: string;
  secondaryPatterns: string[];
  topics: string[];
  methodName: string;
  className: string;
  canInvoke: boolean;
  input: string;
  code: string;
  sourceUrl: string;
  explanation: string;
  recognition: string;
  currentApproach: string;
};

export const problems = (catalog as { schemaVersion: number; problems: Problem[] }).problems;