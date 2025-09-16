# PDF RAG Chat Assistant

A MERN stack application that allows users to upload PDF documents and ask questions about their content using Retrieval-Augmented Generation (RAG) with Hugging Face embeddings.

## Features

- 📄 **PDF Upload**: Drag and drop or select PDF files for processing
- 🤖 **RAG Chat**: Ask questions about uploaded PDF content
- 🔍 **Vector Search**: Uses Hugging Face embeddings for semantic similarity
- 💬 **Chat Interface**: Modern chat UI with conversation history
- 📱 **Responsive Design**: Works on desktop and mobile devices
- 🎨 **Modern UI**: Beautiful gradient design with smooth animations

## Tech Stack

### Backend
- **Node.js** with Express.js
- **PDF Processing**: pdf-parse for text extraction
- **Vector Embeddings**: Hugging Face Inference API
- **File Upload**: Multer for handling PDF uploads
- **Text Processing**: Natural language processing utilities

### Frontend
- **React** with modern hooks
- **File Upload**: React Dropzone for drag-and-drop functionality
- **HTTP Client**: Axios for API communication
- **Styling**: Custom CSS with modern design patterns

## Prerequisites

- Node.js (v14 or higher)
- npm or yarn
- Hugging Face API key

## Setup Instructions

### 1. Clone and Install Dependencies

```bash
# Install server dependencies
npm install

# Install client dependencies
cd client
npm install
cd ..
```

### 2. Environment Configuration

Create a `.env` file in the root directory:

```bash
cp env.example .env
```

Edit the `.env` file and add your Hugging Face API key:

```
PORT=5000
HUGGINGFACE_API_KEY=your_huggingface_api_key_here
NODE_ENV=development
```

### 3. Get Hugging Face API Key

1. Go to [Hugging Face](https://huggingface.co/)
2. Create an account or sign in
3. Go to your profile settings
4. Create a new API token
5. Copy the token and add it to your `.env` file

### 4. Run the Application

#### Development Mode

```bash
# Terminal 1 - Start the backend server
npm run dev

# Terminal 2 - Start the frontend client
npm run client
```

#### Production Mode

```bash
# Build the client
npm run build

# Start the server
npm start
```

The application will be available at:
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000

## Usage

1. **Upload PDF**: Drag and drop a PDF file or click to select one
2. **Wait for Processing**: The system will extract text and create embeddings
3. **Ask Questions**: Use the chat interface to ask questions about the PDF content
4. **View Sources**: See which parts of the PDF were used to answer your question
5. **Manage Documents**: View uploaded PDFs and delete them as needed

## API Endpoints

### PDF Management
- `POST /api/pdf/upload` - Upload and process a PDF
- `GET /api/pdf/list` - Get list of processed PDFs
- `DELETE /api/pdf/:fileName` - Delete a processed PDF

### Chat
- `POST /api/chat/ask` - Ask a question about uploaded PDFs
- `GET /api/chat/history` - Get chat history
- `DELETE /api/chat/history` - Clear chat history

## How It Works

1. **PDF Processing**: When a PDF is uploaded, the text is extracted and cleaned
2. **Text Chunking**: The text is split into smaller chunks for better processing
3. **Embedding Generation**: Each chunk is converted to a vector embedding using Hugging Face
4. **Vector Storage**: Embeddings are stored in memory for similarity search
5. **Question Processing**: User questions are also converted to embeddings
6. **Similarity Search**: The system finds the most relevant text chunks
7. **Answer Generation**: A response is generated based on the relevant context

## File Structure

```
pdf-rag-app/
├── client/                 # React frontend
│   ├── public/
│   ├── src/
│   │   ├── components/     # React components
│   │   ├── App.js         # Main app component
│   │   └── App.css        # Main styles
│   └── package.json
├── routes/                # Express routes
│   ├── pdfRoutes.js       # PDF management routes
│   └── chatRoutes.js      # Chat routes
├── services/              # Business logic
│   ├── pdfService.js      # PDF processing service
│   └── chatService.js     # Chat and RAG service
├── uploads/               # Uploaded PDF files
├── server.js              # Express server
└── package.json
```

## Configuration

### Environment Variables

- `PORT`: Server port (default: 5000)
- `HUGGINGFACE_API_KEY`: Your Hugging Face API key
- `NODE_ENV`: Environment (development/production)

### Model Configuration

The application uses:
- **Embedding Model**: `sentence-transformers/all-MiniLM-L6-v2`
- **Text Generation**: `microsoft/DialoGPT-medium`

You can modify these in the service files if needed.

## Limitations

- PDFs are stored in memory (not persistent across server restarts)
- Maximum file size: 10MB
- Text-only PDFs work best (images/forms not supported)
- Requires internet connection for Hugging Face API

## Troubleshooting

### Common Issues

1. **API Key Error**: Make sure your Hugging Face API key is correctly set in the `.env` file
2. **CORS Issues**: Ensure the backend is running on port 5000
3. **File Upload Fails**: Check file size (max 10MB) and format (PDF only)
4. **No Answer Generated**: Try rephrasing your question or check if the PDF was processed correctly

### Debug Mode

Set `NODE_ENV=development` in your `.env` file for detailed error logging.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Support

For issues and questions:
1. Check the troubleshooting section
2. Review the console logs for errors
3. Ensure all dependencies are installed correctly
4. Verify your Hugging Face API key is valid
