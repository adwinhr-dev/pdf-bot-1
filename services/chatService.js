const { HfInference } = require('@huggingface/inference');
const pdfService = require('./pdfService');

class ChatService {
  constructor() {
    this.hf = new HfInference(process.env.HUGGINGFACE_API_KEY);
    this.chatHistory = [];
  }

  async getAnswer(question) {
    try {
      // Find relevant chunks using vector similarity
      const relevantChunks = await pdfService.findSimilarChunks(question, 3);
      // Special-case simple identity question
      if (/what\s+is\s+my\s+name\??/i.test(question)) {
        // Try to infer a name from the most representative chunk or filename
        const pdfs = pdfService.getProcessedPDFs();
        let candidate = '';
        if (relevantChunks.length > 0) {
          candidate = relevantChunks[0].chunk;
        } else if (pdfs.length > 0) {
          const nameFromFile = (pdfs[0].fileName || '')
            .replace(/\.[^.]+$/, '')
            .split(/[-_]/)[0]
            .trim();
          candidate = nameFromFile;
        }
        // Simple regex to capture likely full name (letters and spaces)
        const match = (candidate.match(/[A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z\.]+){0,3}/) || [candidate]).filter(Boolean)[0];
        const inferred = (match || '').trim();
        const answer = {
          text: inferred ? `Your name appears to be: ${inferred}` : "I couldn't find your name in the document.",
          sources: relevantChunks.slice(0, 1).map(c => ({ fileName: c.fileName, chunk: c.chunk, similarity: 1 })),
          confidence: inferred ? 90 : 0
        };
        this.chatHistory.push({ question, answer, timestamp: new Date() });
        return answer;
      }
      
      if (relevantChunks.length === 0) {
        // If we have PDFs processed, provide a basic summary fallback
        const pdfs = pdfService.getProcessedPDFs();
        if (pdfs.length > 0) {
          const firstPdf = pdfs[0];
          const chunks = pdfService.getChunksForPDF(firstPdf.id);
          const summaryText = (chunks.slice(0, 3).join(' ')).slice(0, 600);
          const answer = {
            text: summaryText.length > 0 ? `Here is a brief summary based on the beginning of ${firstPdf.fileName}: ${summaryText}...` : `I have your document (${firstPdf.fileName}), but couldn't build a relevant answer. Please ask a more specific question.`,
            sources: summaryText.length > 0 ? [
              { fileName: firstPdf.fileName, chunk: chunks[0] || '', similarity: 0.0 }
            ] : [],
            confidence: 0
          };
          // Add to chat history
          this.chatHistory.push({ question, answer, timestamp: new Date() });
          return answer;
        }
        return {
          text: "I don't have any relevant information to answer your question. Please upload a PDF document first.",
          sources: [],
          confidence: 0
        };
      }

      // Prepare context from relevant chunks
      const context = relevantChunks
        .map(chunk => `Source: ${chunk.fileName}\nContent: ${chunk.chunk}`)
        .join('\n\n');

      // Generate answer using Hugging Face's text generation
      const prompt = `Based on the following context from PDF documents, please answer the question. If the answer cannot be found in the context, say so.

Context:
${context}

Question: ${question}

Answer:`;

      // Try generation; if it fails we will fall back below
      const response = await this.hf.textGeneration({
        model: 'microsoft/DialoGPT-medium',
        inputs: prompt,
        parameters: {
          max_new_tokens: 200,
          temperature: 0.7,
          do_sample: true,
          return_full_text: false
        }
      }).catch(() => ({ generated_text: '' }));

      // Normalize similarities for display and compute confidence
      const maxSim = Math.max(...relevantChunks.map(c => c.similarity), 0.0001);
      const normalized = relevantChunks.map(c => ({ ...c, similarity: Math.min(c.similarity / maxSim, 1) }));
      const avgSimilarity = normalized.reduce((s, c) => s + c.similarity, 0) / normalized.length;
      const confidence = Math.round(Math.min(avgSimilarity * 100, 100));

      // Prepare sources
      const sources = normalized.map(chunk => ({
        fileName: chunk.fileName,
        chunk: chunk.chunk,
        similarity: chunk.similarity
      }));

      const answer = {
        text: response.generated_text || `Based on the most relevant passage: ${normalized[0].chunk.substring(0, 300)}...`,
        sources: sources,
        confidence: confidence
      };

      // Add to chat history
      this.chatHistory.push({
        question: question,
        answer: answer,
        timestamp: new Date()
      });

      // Keep only last 50 conversations
      if (this.chatHistory.length > 50) {
        this.chatHistory = this.chatHistory.slice(-50);
      }

      return answer;

    } catch (error) {
      console.error('Error generating answer:', error);
      
      // Fallback to simple keyword matching if API fails
      return await this.fallbackAnswer(question);
    }
  }

  async fallbackAnswer(question) {
    try {
      const relevantChunks = await pdfService.findSimilarChunks(question, 2);
      
      if (relevantChunks.length === 0) {
        return {
          text: "I don't have any relevant information to answer your question. Please upload a PDF document first.",
          sources: [],
          confidence: 0
        };
      }

      // Simple answer based on most relevant chunk
      const bestChunk = relevantChunks[0];
      const answer = `Based on the document "${bestChunk.fileName}", here's what I found: ${bestChunk.chunk.substring(0, 200)}...`;

      return {
        text: answer,
        sources: relevantChunks.map(chunk => ({
          fileName: chunk.fileName,
          chunk: chunk.chunk,
          similarity: chunk.similarity
        })),
        confidence: Math.round(bestChunk.similarity * 100)
      };

    } catch (error) {
      console.error('Error in fallback answer:', error);
      return {
        text: "I'm sorry, I encountered an error while processing your question. Please try again.",
        sources: [],
        confidence: 0
      };
    }
  }

  getChatHistory() {
    return this.chatHistory;
  }

  clearChatHistory() {
    this.chatHistory = [];
  }
}

module.exports = new ChatService();
