import { BaseAgent } from '../shared/base.agent';
import { LLMGatewayService } from '../../llm-gateway/llm.service';
import { ProjectService } from '../../projects/project.service';

export class AnalystAgent extends BaseAgent {
  protected async run(): Promise<any> {
    console.log(`[AnalystAgent] Starting execution for Project ${this.projectId}, Run ${this.runId}`);

    // 1. Fetch project details
    const project = await ProjectService.getById(this.projectId, this.ownerId);

    // 2. Construct Prompt
    const systemPrompt = `You are a Senior Business Analyst. 
Your goal is to take a raw project description and transform it into a structured Requirement Specification Sheet.
Output ONLY raw JSON format matching this schema:
{
  "projectTitle": "string",
  "targetAudience": ["string"],
  "coreFeatures": [{"feature": "string", "description": "string"}],
  "nonFunctionalRequirements": ["string"]
}
Do not include markdown blocks or any other text.`;

    const userPrompt = `Project Name: ${project.name}\nDescription: ${project.description || 'N/A'}`;

    // 3. Call LLM
    const llmResponseText = await LLMGatewayService.generate({
      systemPrompt,
      userPrompt,
      temperature: 0.2, // low temp for structured output
    });

    // 4. Validate output
    let requirementSpec;
    try {
      // Remove any potential markdown block markers the LLM might have added despite instructions
      const cleanJson = llmResponseText.replace(/^```json\s*/, '').replace(/\s*```$/, '');
      requirementSpec = JSON.parse(cleanJson);
    } catch (e) {
      console.error('Failed to parse LLM output as JSON:', llmResponseText);
      throw new Error('LLM did not return valid JSON format for requirements');
    }

    // 5. Write to long-term memory
    await this.writeMemory(
      JSON.stringify(requirementSpec, null, 2),
      'requirement',
      { author: 'AnalystAgent', version: '1.0' }
    );

    console.log(`[AnalystAgent] Completed execution for Project ${this.projectId}`);

    return { requirementSpec };
  }
}
