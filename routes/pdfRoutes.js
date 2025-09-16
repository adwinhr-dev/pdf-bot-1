const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const pdfService = require('../services/pdfService');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = 'uploads/';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});

const upload = multer({ 
  storage: storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed!'), false);
    }
  },
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

// Upload and process PDF
router.post('/upload', upload.single('pdf'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No PDF file uploaded' });
    }

    const filePath = req.file.path;
    const fileName = req.file.originalname;

    // Process PDF and create embeddings
    const result = await pdfService.processPDF(filePath, fileName);
    
    res.json({
      message: 'PDF processed successfully',
      fileName: fileName,
      chunks: result.chunks.length,
      embeddings: result.embeddings.length
    });

  } catch (error) {
    console.error('Error processing PDF:', error);
    res.status(500).json({ error: 'Failed to process PDF', details: error?.message || 'Unknown error' });
  }
});

// Get all processed PDFs
router.get('/list', (req, res) => {
  try {
    const pdfs = pdfService.getProcessedPDFs();
    res.json(pdfs);
  } catch (error) {
    console.error('Error getting PDF list:', error);
    res.status(500).json({ error: 'Failed to get PDF list' });
  }
});

// Delete a processed PDF
router.delete('/:fileName', (req, res) => {
  try {
    const fileName = req.params.fileName;
    const success = pdfService.deletePDF(fileName);
    
    if (success) {
      res.json({ message: 'PDF deleted successfully' });
    } else {
      res.status(404).json({ error: 'PDF not found' });
    }
  } catch (error) {
    console.error('Error deleting PDF:', error);
    res.status(500).json({ error: 'Failed to delete PDF' });
  }
});

module.exports = router;
