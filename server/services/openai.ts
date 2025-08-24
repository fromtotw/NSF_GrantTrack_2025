import OpenAI from "openai";
import { NSFGrant } from "@shared/schema";

// the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export interface GrantAnalysisResult {
  isRelevant: boolean;
  relevanceScore: number;
  reasoning: string;
  keyMatches: string[];
}

export class OpenAIService {
  async analyzeGrantRelevance(
    grant: NSFGrant,
    keywords: string[]
  ): Promise<GrantAnalysisResult> {
    try {
      const prompt = `You are an expert research analyst evaluating NSF grants for relevance to specific research interests.

Analyze the following grant and determine if it's relevant to these keywords: ${keywords.join(", ")}

Grant Details:
- Title: ${grant.title}
- Abstract: ${grant.abstractText || 'No abstract available'}
- PI: ${grant.piFirstName} ${grant.piLastName}
- Institution: ${grant.awardeeName}
- Program: ${grant.fundProgramName || 'Not specified'}
- Funding: ${grant.fundsObligatedAmt}

Evaluate relevance based on:
1. Direct keyword matches in title/abstract
2. Semantic similarity to research areas
3. Methodological alignment
4. Application domain overlap

Provide your analysis in JSON format:
{
  "isRelevant": boolean,
  "relevanceScore": number (0-100),
  "reasoning": "Brief explanation of why this grant is/isn't relevant",
  "keyMatches": ["list", "of", "matching", "concepts"]
}`;

      const response = await openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          {
            role: "system",
            content:
              "You are a research analyst expert. Analyze grants for relevance and respond with JSON only.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        response_format: { type: "json_object" },
        temperature: 0.3,
      });

      const result = JSON.parse(response.choices[0].message.content || "{}");

      return {
        isRelevant: result.isRelevant || false,
        relevanceScore: Math.max(0, Math.min(100, result.relevanceScore || 0)),
        reasoning: result.reasoning || "No analysis available",
        keyMatches: result.keyMatches || [],
      };
    } catch (error) {
      console.error("Error analyzing grant with OpenAI:", error);
      // Fallback to simple keyword matching if OpenAI fails
      return this.fallbackAnalysis(grant, keywords);
    }
  }

  private fallbackAnalysis(grant: NSFGrant, keywords: string[]): GrantAnalysisResult {
    const text = `${grant.title} ${grant.abstractText || ''} ${grant.fundProgramName || ''}`.toLowerCase();
    const matches = keywords.filter(keyword => 
      text.includes(keyword.toLowerCase())
    );
    
    return {
      isRelevant: matches.length > 0,
      relevanceScore: (matches.length / keywords.length) * 100,
      reasoning: matches.length > 0 
        ? `Found keyword matches: ${matches.join(", ")}`
        : "No keyword matches found",
      keyMatches: matches
    };
  }

  async batchAnalyzeGrants(
    grants: NSFGrant[],
    keywords: string[]
  ): Promise<{ grant: NSFGrant; analysis: GrantAnalysisResult }[]> {
    const results = [];
    
    // Process in batches to avoid rate limiting
    const batchSize = 5;
    for (let i = 0; i < grants.length; i += batchSize) {
      const batch = grants.slice(i, i + batchSize);
      
      const batchPromises = batch.map(async (grant) => ({
        grant,
        analysis: await this.analyzeGrantRelevance(grant, keywords)
      }));
      
      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults);
      
      // Small delay between batches
      if (i + batchSize < grants.length) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
    
    return results;
  }
}