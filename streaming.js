const { GoogleGenerativeAI } = require("@google/generative-ai");

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
    console.error("Error: GEMINI_API_KEY environment variable not set.");
    process.exit(1);
}

const genAI = new GoogleGenerativeAI(apiKey);
const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

async function run() {
    const prompt = "Explain the precise chronological steps of a TCP 3-way handshake. Do not use markdown formatting, just plain text.";
    
    try {
        console.log("Initiating stream...\n");
        
        // Use generateContentStream instead of generateContent
        const result = await model.generateContentStream(prompt);
        
        // Iterate over the stream chunks as they arrive
        for await (const chunk of result.stream) {
            const chunkText = chunk.text();
            // Use process.stdout.write to print without adding newlines after every chunk
            process.stdout.write(chunkText);
        }
        
        console.log("\n\n[Stream Complete]");
    } catch (error) {
        console.error("\nAPI Error:", error);
    }
}

run();
