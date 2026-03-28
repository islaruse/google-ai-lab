const { GoogleGenerativeAI } = require("@google/generative-ai");
const fs = require("fs");
const path = require("path");

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
    console.error("Error: GEMINI_API_KEY environment variable not set.");
    process.exit(1);
}

// 1. Parse CLI arguments: node script.js <file_path> "<prompt>"
const args = process.argv.slice(2);
if (args.length < 2) {
    console.error("Usage: node --env-file=.env analyzer-cli.js <file_path> \"<your prompt here>\"");
    process.exit(1);
}

const targetFile = args[0];
const userPrompt = args.slice(1).join(" ");

if (!fs.existsSync(targetFile)) {
    console.error(`Error: File not found at path: ${targetFile}`);
    process.exit(1);
}

// 2. Initialize Model with System Instructions
const genAI = new GoogleGenerativeAI(apiKey);
const systemInstruction = `
You are a rigorous analytical CLI tool. 
Analyze the provided document strictly based on the user's prompt. 
Do not hallucinate data. If the document lacks the requested information, state that clearly. 
Provide direct, plain-text analysis without conversational filler or markdown formatting.
`;

const model = genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    systemInstruction: systemInstruction
});

// 3. Helper to determine basic mime types and package the file
function fileToGenerativePart(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    let mimeType = "text/plain"; // Default
    
    if (ext === ".png") mimeType = "image/png";
    else if (ext === ".jpg" || ext === ".jpeg") mimeType = "image/jpeg";
    else if (ext === ".pdf") mimeType = "application/pdf";
    else if (ext === ".md") mimeType = "text/markdown";
    
    return {
        inlineData: {
            data: Buffer.from(fs.readFileSync(filePath)).toString("base64"),
            mimeType
        },
    };
}

// 4. Execute the stream
async function run() {
    try {
        const documentPart = fileToGenerativePart(targetFile);
        console.log(`\n[Analyzing ${targetFile}...]\n`);
        
        const result = await model.generateContentStream([userPrompt, documentPart]);
        
        for await (const chunk of result.stream) {
            process.stdout.write(chunk.text());
        }
        console.log("\n\n[Analysis Complete]");
    } catch (error) {
        console.error("\nAPI Error:", error);
    }
}

run();
