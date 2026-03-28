const { GoogleGenerativeAI } = require("@google/generative-ai");
const fs = require("fs");

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
    console.error("Error: GEMINI_API_KEY environment variable not set.");
    process.exit(1);
}

const genAI = new GoogleGenerativeAI(apiKey);
const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

// Helper function to convert a local file into the Gemini API inlineData format
function fileToGenerativePart(path, mimeType) {
    return {
        inlineData: {
            data: Buffer.from(fs.readFileSync(path)).toString("base64"),
            mimeType
        },
    };
}

async function run() {
    // 1. Load the local file
    const documentPart = fileToGenerativePart("inventory.txt", "text/plain");
    
    // 2. Define the prompt
    const prompt = "Read this document. What maintenance is required, and what is the strange side effect?";
    
    try {
        console.log("Analyzing local document...\n");
        // 3. Pass both the prompt AND the document part in an array
        const result = await model.generateContent([prompt, documentPart]);
        console.log(result.response.text());
    } catch (error) {
        console.error("API Error:", error);
    }
}

run();
