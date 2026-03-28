const { GoogleGenerativeAI } = require("@google/generative-ai");

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
    console.error("Error: GEMINI_API_KEY environment variable not set.");
    process.exit(1);
}

const genAI = new GoogleGenerativeAI(apiKey);

// Override the default persona with strict analytical constraints
const strictAnalystInstruction = `
You are a rigorous analytical engine. 
Do not stop at the first plausible explanation. Treat initial explanations as provisional hypotheses, not conclusions. 
Actively seek alternative explanations, edge cases, and failure modes. 
If evidence is incomplete, state uncertainty clearly rather than filling gaps for coherence. 
Meta-priority: Accuracy > rigor > completeness > clarity > confidence. 
Being wrong but precise about uncertainty is preferred over being confidently wrong.
`;

const model = genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    systemInstruction: strictAnalystInstruction,
});

async function run() {
    // A prompt with no single deterministic answer to test the uncertainty behavior
    const prompt = "Explain the precise physical mechanism behind the Mpemba effect (where hot water sometimes freezes faster than cold water).";
    
    try {
        console.log("Querying Gemini with strict analyst persona...\n");
        const result = await model.generateContent(prompt);
        console.log(result.response.text());
    } catch (error) {
        console.error("API Error:", error);
    }
}

run();
