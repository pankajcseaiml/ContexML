import { GoogleGenAI } from '@google/genai';
import Anthropic from '@anthropic-ai/sdk';
import { CustomError } from '../../core/errors/custom.error';

export type LLMProvider = 'gemini' | 'claude';

export interface LLMRequest {
  systemPrompt: string;
  userPrompt: string;
  provider?: LLMProvider;
  temperature?: number;
  maxTokens?: number;
}

export class LLMGatewayService {
  private static readonly MAX_RETRIES = 3;
  private static readonly TIMEOUT_MS = 30000;

  static async generate(request: LLMRequest): Promise<string> {
    const provider = request.provider || (process.env.DEFAULT_LLM_PROVIDER as LLMProvider) || 'gemini';
    let attempt = 0;

    while (attempt < this.MAX_RETRIES) {
      try {
        if (provider === 'gemini') {
          return await this.callGemini(request);
        } else if (provider === 'claude') {
          return await this.callClaude(request);
        } else {
          throw new CustomError('Unsupported LLM provider', 400);
        }
      } catch (error: any) {
        attempt++;
        
        // Check if rate limited (429) or timed out
        const isRateLimit = error?.status === 429 || error?.code === 429;
        const isTimeout = error?.name === 'AbortError' || error?.message?.includes('timeout');

        if (attempt >= this.MAX_RETRIES) {
          console.error(`LLM call failed after ${attempt} attempts:`, error);
          throw new CustomError('LLM generation exceeded max retries', 500);
        }

        if (!isRateLimit && !isTimeout) {
          console.error(`LLM call failed:`, error);
          throw new CustomError(`LLM generation failed: ${error.message}`, 500);
        }

        // Exponential backoff
        const backoffMs = Math.pow(2, attempt) * 1000;
        console.warn(`LLM call failed (attempt ${attempt}), retrying in ${backoffMs}ms...`);
        await new Promise(res => setTimeout(res, backoffMs));
      }
    }

    throw new CustomError('LLM generation exceeded max retries', 500);
  }

  private static async callGemini(req: LLMRequest): Promise<string> {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error('GEMINI_API_KEY is missing');

    const ai = new GoogleGenAI({ apiKey });
    
    // Simulate timeout via AbortController is not natively exposed easily in all SDKs, 
    // but we can wrap it in a Promise.race
    const callPromise = ai.models.generateContent({
      model: 'gemini-2.5-pro',
      contents: req.userPrompt,
      config: {
        systemInstruction: req.systemPrompt,
        temperature: req.temperature ?? 0.2,
        maxOutputTokens: req.maxTokens,
      },
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('LLM call timeout')), this.TIMEOUT_MS);
    });

    const response = await Promise.race([callPromise, timeoutPromise]);
    return response.text || '';
  }

  private static async callClaude(req: LLMRequest): Promise<string> {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) throw new Error('ANTHROPIC_API_KEY is missing');

    const anthropic = new Anthropic({ apiKey });

    const response = await anthropic.messages.create(
      {
        model: 'claude-3-7-sonnet-20250219',
        system: req.systemPrompt,
        messages: [{ role: 'user', content: req.userPrompt }],
        max_tokens: req.maxTokens ?? 4000,
        temperature: req.temperature ?? 0.2,
      },
      { timeout: this.TIMEOUT_MS }
    );

    const block = response.content[0];
    if (block.type === 'text') {
      return block.text;
    }
    return '';
  }
}
