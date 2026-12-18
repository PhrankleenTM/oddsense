import type { ZodSchema } from "zod";

export interface LlmUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface LlmClient {
  generateJson<T>(args: {
    system: string;
    user: string;
    schema: ZodSchema<T>;
    maxTokens: number;
    temperature: number;
    purpose: string;
    promptVersion: string;
  }): Promise<{ data: T; usage: LlmUsage; latencyMs: number }>;
}
