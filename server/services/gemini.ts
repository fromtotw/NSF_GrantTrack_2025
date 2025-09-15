import { GoogleGenAI } from "@google/genai";
import { NSFGrant } from "@shared/schema";

// DON'T DELETE THIS COMMENT
// Follow these instructions when using this blueprint:
// - Note that the newest Gemini model series is "gemini-2.5-flash" or gemini-2.5-pro"
//   - do not change this unless explicitly requested by the user

// This API key is from Gemini Developer API Key, not vertex AI API Key
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export interface GrantAnalysisResult {
  isRelevant: boolean;
  relevanceScore: number;
  reasoning: string;
  keyMatches: string[];
}

export class GeminiService {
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

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        config: {
          systemInstruction: "You are a research analyst expert. Analyze grants for relevance and respond with JSON only.",
          responseMimeType: "application/json",
          responseSchema: {
            type: "object",
            properties: {
              isRelevant: { type: "boolean" },
              relevanceScore: { type: "number" },
              reasoning: { type: "string" },
              keyMatches: { 
                type: "array",
                items: { type: "string" }
              }
            },
            required: ["isRelevant", "relevanceScore", "reasoning", "keyMatches"]
          }
        },
        contents: prompt,
      });

      const result = JSON.parse(response.text || "{}");

      return {
        isRelevant: result.isRelevant || false,
        relevanceScore: Math.max(0, Math.min(100, result.relevanceScore || 0)),
        reasoning: result.reasoning || "No analysis available",
        keyMatches: result.keyMatches || [],
      };
    } catch (error) {
      console.error("Error analyzing grant with Gemini:", error);
      // Fallback to simple keyword matching if Gemini fails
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
        analysis: await this.analyzeGrantRelevance(grant, keywords),
      }));

      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults);

      // Add a small delay between batches to be respectful to the API
      if (i + batchSize < grants.length) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }

    return results;
  }
}