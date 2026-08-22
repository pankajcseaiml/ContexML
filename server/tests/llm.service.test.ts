import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { LLMGatewayService, LLMRequest } from '../src/features/llm-gateway/llm.service';
import { CustomError } from '../src/core/errors/custom.error';

// We need to mock the google/genai module
vi.mock('@google/genai', () => {
  return {
    GoogleGenAI: vi.fn().mockImplementation(() => {
      return {
        models: {
          generateContent: vi.fn()
        }
      };
    })
  };
});

import { GoogleGenAI } from '@google/genai';

describe('LLMGatewayService', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv, GEMINI_API_KEY: 'test-key' };
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('should successfully generate text using gemini', async () => {
    const mockGenerateContent = vi.fn().mockResolvedValue({ text: 'Hello from LLM' });
    (GoogleGenAI as any).mockImplementation(() => ({
      models: { generateContent: mockGenerateContent }
    }));

    const req: LLMRequest = {
      systemPrompt: 'sys',
      userPrompt: 'user',
      provider: 'gemini'
    };

    const result = await LLMGatewayService.generate(req);
    
    expect(result).toBe('Hello from LLM');
    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
  });

  it('should retry on 429 rate limit and eventually succeed', async () => {
    const mockGenerateContent = vi.fn()
      .mockRejectedValueOnce({ status: 429, message: 'Too many requests' })
      .mockResolvedValueOnce({ text: 'Success after retry' });

    (GoogleGenAI as any).mockImplementation(() => ({
      models: { generateContent: mockGenerateContent }
    }));

    const req: LLMRequest = { systemPrompt: 'sys', userPrompt: 'user', provider: 'gemini' };

    // Since our service uses setTimeout for backoff, we can use fake timers if needed,
    // but the test runs in real time (wait 1 sec). Let's mock setTimeout to avoid slowing down tests.
    vi.useFakeTimers();
    const generatePromise = LLMGatewayService.generate(req);
    
    // Fast-forward 1 second (first retry backoff)
    await vi.runAllTimersAsync();
    
    const result = await generatePromise;
    vi.useRealTimers();

    expect(result).toBe('Success after retry');
    expect(mockGenerateContent).toHaveBeenCalledTimes(2);
  });

  it('should throw CustomError if max retries exceeded', async () => {
    const mockGenerateContent = vi.fn().mockRejectedValue({ status: 429, message: 'Too many requests' });

    (GoogleGenAI as any).mockImplementation(() => ({
      models: { generateContent: mockGenerateContent }
    }));

    const req: LLMRequest = { systemPrompt: 'sys', userPrompt: 'user', provider: 'gemini' };

    vi.useFakeTimers();
    const generatePromise = LLMGatewayService.generate(req);
    generatePromise.catch(() => {}); // Prevent unhandled rejection warning
    
    await vi.runAllTimersAsync(); // retry 1 (1s)
    await vi.runAllTimersAsync(); // retry 2 (2s)
    await vi.runAllTimersAsync(); // retry 3 (4s)
    
    await expect(generatePromise).rejects.toThrow(CustomError);
    await expect(generatePromise).rejects.toThrow(/exceeded max retries/);
    vi.useRealTimers();

    expect(mockGenerateContent).toHaveBeenCalledTimes(3);
  });

  it('should throw immediately on non-retryable error (e.g., 400)', async () => {
    const mockGenerateContent = vi.fn().mockRejectedValue({ status: 400, message: 'Bad request' });

    (GoogleGenAI as any).mockImplementation(() => ({
      models: { generateContent: mockGenerateContent }
    }));

    const req: LLMRequest = { systemPrompt: 'sys', userPrompt: 'user', provider: 'gemini' };

    await expect(LLMGatewayService.generate(req)).rejects.toThrow(/LLM generation failed: Bad request/);
    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
  });
});
