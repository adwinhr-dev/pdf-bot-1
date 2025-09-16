const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse');
const { HfInference } = require('@huggingface/inference');
const natural = require('natural');
let localEmbeddingPipeline = null; // no longer used, kept for compatibility
let transformersEnvConfigured = false; // no longer used
const STATE_DIR = path.join(__dirname, '..', 'data');
const STATE_FILE = path.join(STATE_DIR, 'state.json');

class PDFService {
  constructor() {
    this.hf = new HfInference(process.env.HUGGINGFACE_API_KEY);
    this.processedPDFs = new Map(); // Store processed PDFs in memory
    this.embeddings = new Map(); // Deprecated: embeddings not used in TF-IDF mode
    this.chunks = new Map(); // Store text chunks
    this.tfidfByPdfId = new Map(); // Store natural.TfIdf instances per PDF

    // Load persisted state if available
    this.loadStateSafe();
  }

  async processPDF(filePath, fileName) {
    try {
      // Read and parse PDF
      const dataBuffer = fs.readFileSync(filePath);
      const pdfData = await pdfParse(dataBuffer);
      
      // Extract text and clean it
      const text = this.cleanText(pdfData.text);
      
      // Split text into chunks
      const chunks = this.createChunks(text);
      
      // Build TF-IDF index for chunks (local, no external calls)
      const tfidf = new natural.TfIdf();
      for (const chunk of chunks) {
        tfidf.addDocument(chunk.toLowerCase());
      }
      
      // Store the processed data
      const pdfId = Date.now().toString();
      this.processedPDFs.set(fileName, {
        id: pdfId,
        fileName: fileName,
        filePath: filePath,
        text: text,
        chunks: chunks,
        processedAt: new Date()
      });
      
      this.chunks.set(pdfId, chunks);
      this.tfidfByPdfId.set(pdfId, tfidf);
      this.saveStateSafe();
      
      return {
        chunks: chunks,
        embeddings: []
      };
      
    } catch (error) {
      console.error('Error processing PDF:', error);
      throw error;
    }
  }

  cleanText(text) {
    // Remove extra whitespace and normalize text
    return text
      .replace(/\s+/g, ' ')
      .replace(/\n+/g, '\n')
      .trim();
  }

  createChunks(text, chunkSize = 500, overlap = 50) {
    const tokenizer = new natural.SentenceTokenizer();
    const sentences = tokenizer.tokenize(text);
    const chunks = [];
    let currentChunk = '';
    
    for (const sentence of sentences) {
      if (currentChunk.length + sentence.length > chunkSize && currentChunk.length > 0) {
        chunks.push(currentChunk.trim());
        currentChunk = sentence;
      } else {
        currentChunk += (currentChunk ? ' ' : '') + sentence;
      }
    }
    
    if (currentChunk.trim()) {
      chunks.push(currentChunk.trim());
    }
    
    return chunks;
  }

  async generateEmbeddings(chunks) {
    // Deprecated: External/local embeddings disabled. Using TF-IDF instead.
    return [];
  }

  async findSimilarChunks(query, topK = 3) {
    try {
      const results = [];

      // Tokenize query into terms
      const tokenizer = new natural.WordTokenizer();
      const terms = tokenizer.tokenize(query.toLowerCase());

      // Iterate through PDFs and score chunks using TF-IDF
      for (const [pdfId, tfidf] of this.tfidfByPdfId) {
        const chunks = this.chunks.get(pdfId) || [];
        const pdfInfo = Array.from(this.processedPDFs.values()).find(pdf => pdf.id === pdfId);

        for (let i = 0; i < chunks.length; i++) {
          let score = 0;
          for (const term of terms) {
            score += tfidf.tfidf(term, i);
          }
          if (score > 0) {
            results.push({
              pdfId,
              fileName: pdfInfo?.fileName || 'Unknown',
              chunk: chunks[i],
              similarity: score,
              chunkIndex: i
            });
          }
        }
      }
      
      // Sort by similarity and return top K
      return results
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, topK);
        
    } catch (error) {
      console.error('Error finding similar chunks:', error);
      throw error;
    }
  }

  cosineSimilarity(a, b) {
    const dotProduct = a.reduce((sum, val, i) => sum + val * b[i], 0);
    const magnitudeA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0));
    const magnitudeB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0));
    
    return dotProduct / (magnitudeA * magnitudeB);
  }

  getProcessedPDFs() {
    return Array.from(this.processedPDFs.values()).map(pdf => ({
      id: pdf.id,
      fileName: pdf.fileName,
      processedAt: pdf.processedAt,
      chunksCount: pdf.chunks.length
    }));
  }

  deletePDF(fileName) {
    const pdf = Array.from(this.processedPDFs.values()).find(p => p.fileName === fileName);
    if (pdf) {
      this.processedPDFs.delete(fileName);
      this.embeddings.delete(pdf.id);
      this.chunks.delete(pdf.id);
      
      // Delete the file
      if (fs.existsSync(pdf.filePath)) {
        fs.unlinkSync(pdf.filePath);
      }
      
      this.tfidfByPdfId.delete(pdf.id);
      this.saveStateSafe();
      return true;
    }
    return false;
  }

  getChunksForPDF(pdfId) {
    return this.chunks.get(pdfId) || [];
  }

  getEmbeddingsForPDF(pdfId) {
    return this.embeddings.get(pdfId) || [];
  }

  // Persistence helpers
  saveStateSafe() {
    try {
      if (!fs.existsSync(STATE_DIR)) {
        fs.mkdirSync(STATE_DIR, { recursive: true });
      }
      const data = {
        pdfs: Array.from(this.processedPDFs.values()).map(p => ({
          id: p.id,
          fileName: p.fileName,
          filePath: p.filePath,
          chunksCount: (this.chunks.get(p.id) || []).length,
        })),
        chunks: Array.from(this.chunks.entries()).map(([pdfId, chunks]) => ({ pdfId, chunks })),
      };
      fs.writeFileSync(STATE_FILE, JSON.stringify(data), 'utf-8');
    } catch (e) {
      console.warn('Warning: failed to save state:', e.message);
    }
  }

  loadStateSafe() {
    try {
      if (!fs.existsSync(STATE_FILE)) return;
      const raw = fs.readFileSync(STATE_FILE, 'utf-8');
      const data = JSON.parse(raw);
      // Restore chunks and tfidf
      if (Array.isArray(data?.chunks)) {
        for (const { pdfId, chunks } of data.chunks) {
          if (Array.isArray(chunks) && chunks.length > 0) {
            this.chunks.set(pdfId, chunks);
            const tfidf = new natural.TfIdf();
            for (const c of chunks) tfidf.addDocument((c || '').toLowerCase());
            this.tfidfByPdfId.set(pdfId, tfidf);
          }
        }
      }
      // Restore processedPDFs index keyed by fileName
      if (Array.isArray(data?.pdfs)) {
        for (const p of data.pdfs) {
          this.processedPDFs.set(p.fileName, {
            id: p.id,
            fileName: p.fileName,
            filePath: p.filePath,
            text: '',
            chunks: this.chunks.get(p.id) || [],
            processedAt: new Date()
          });
        }
      }
    } catch (e) {
      console.warn('Warning: failed to load state:', e.message);
    }
  }
}

module.exports = new PDFService();
