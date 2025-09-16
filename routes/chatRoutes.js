const express = require('express');
const chatService = require('../services/chatService');

const router = express.Router();

// Ask a question about the uploaded PDFs
router.post('/ask', async (req, res) => {
  try {
    const { question } = req.body;

    if (!question || question.trim() === '') {
      return res.status(400).json({ error: 'Question is required' });
    }

    // Get answer using RAG
    const answer = await chatService.getAnswer(question);

    // Return a structure consistent with chat history items
    res.json({
      question: question,
      answer: {
        text: answer.text,
        sources: answer.sources,
        confidence: answer.confidence
      },
      timestamp: new Date()
    });

  } catch (error) {
    console.error('Error getting answer:', error);
    res.status(500).json({ error: 'Failed to get answer' });
  }
});

// Get chat history
router.get('/history', (req, res) => {
  try {
    const history = chatService.getChatHistory();
    res.json(history);
  } catch (error) {
    console.error('Error getting chat history:', error);
    res.status(500).json({ error: 'Failed to get chat history' });
  }
});

// Clear chat history
router.delete('/history', (req, res) => {
  try {
    chatService.clearChatHistory();
    res.json({ message: 'Chat history cleared' });
  } catch (error) {
    console.error('Error clearing chat history:', error);
    res.status(500).json({ error: 'Failed to clear chat history' });
  }
});

module.exports = router;
