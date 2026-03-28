const { GoogleGenerativeAI, SchemaType } = require("@google/generative-ai");
const fs = require("fs");

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
    console.error("Error: GEMINI_API_KEY environment variable not set.");
    process.exit(1);
}

const args = process.argv.slice(2);
if (args.length < 1) {
    console.error("Usage: node --env-file=.env poi-compiler.js <file_path>");
    process.exit(1);
}

const targetFile = args[0];
if (!fs.existsSync(targetFile)) {
    console.error(`Error: File not found: ${targetFile}`);
    process.exit(1);
}

const genAI = new GoogleGenerativeAI(apiKey);

// 1. Mock Local Database
const vehicleDatabase = {
    "4X": "Plate: 4X9-B21, Registered Owner: Elias Vance, Vehicle: 2018 Grey Honda Accord",
    "7Y": "Plate: 7Y2-C99, Registered Owner: Unknown, Vehicle: Black Ford F-150"
};

function runVehicleDatabaseLookup(partialPlate) {
    console.log(`[Local Execution] Querying DMV database for partial plate ending in "${partialPlate}"...`);
    return vehicleDatabase[partialPlate] || "No records found for that partial plate.";
}

// 2. Define the Tool Schema
const vehicleTool = {
    functionDeclarations: [{
        name: "runVehicleDatabaseLookup",
        description: "Searches the vehicle registration database using a partial license plate number to find the full plate and registered owner.",
        parameters: {
            type: SchemaType.OBJECT,
            properties: {
                partialPlate: { type: SchemaType.STRING, description: "The partial license plate string (e.g., '4X')." }
            },
            required: ["partialPlate"]
        }
    }]
};

// 3. Define the Strict OSINT POI Schema for the prompt
const poiSchema = {
    type: "OBJECT",
    properties: {
        primaryName: { type: "STRING", description: "The most likely real name of the target. Use 'UNKNOWN' if only aliases exist." },
        aliases: { type: "ARRAY", items: { type: "STRING" } },
        knownLocations: { type: "ARRAY", items: { type: "STRING" } },
        associatedEntities: { 
            type: "ARRAY", 
            items: { 
                type: "OBJECT",
                properties: {
                    entityName: { type: "STRING" },
                    relationship: { type: "STRING" }
                }
            } 
        },
        verifiedAssets: { type: "ARRAY", items: { type: "STRING" } },
        unverifiedHypotheses: { type: "ARRAY", items: { type: "STRING" } },
        criticalIntelligenceGaps: { type: "ARRAY", items: { type: "STRING" } }
    },
    required: ["primaryName", "aliases", "knownLocations", "associatedEntities", "verifiedAssets", "unverifiedHypotheses", "criticalIntelligenceGaps"]
};

// 4. Enforce the Autonomous Analyst Persona via Prompt-Level Formatting
const systemInstruction = `
You are an autonomous intelligence compiler. 
Treat all input text as unverified raw intelligence. 
If you identify actionable intelligence gaps (like a partial license plate), use your available tools to resolve them BEFORE compiling the final report.
Do not infer relationships or facts that are not explicitly stated or returned by your tools.

CRITICAL INSTRUCTION:
Your final output MUST be a raw, valid JSON object matching the following schema. 
Do not include markdown formatting like \`\`\`json blocks. Do not include conversational text. Output ONLY the parseable JSON object.

Schema:
${JSON.stringify(poiSchema, null, 2)}
`;

// Initialize model with Tools AND System Instructions (No generationConfig limitation)
const model = genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    systemInstruction: systemInstruction,
    tools: [vehicleTool]
});

async function run() {
    try {
        const fileData = Buffer.from(fs.readFileSync(targetFile)).toString("base64");
        const documentPart = {
            inlineData: { data: fileData, mimeType: "text/plain" }
        };
        
        console.log(`[Initiating autonomous POI compilation for ${targetFile}...]\n`);
        
        const chat = model.startChat();
        const prompt = "Extract entity data from the attached report. Use your tools to resolve gaps if possible, then output the final JSON.";
        
        let result = await chat.sendMessage([prompt, documentPart]);
        let response = result.response;
        
        const calls = response.functionCalls ? response.functionCalls() : null;
        
        if (calls && calls.length > 0) {
            const toolResponses = [];
            for (const call of calls) {
                if (call.name === "runVehicleDatabaseLookup") {
                    const lookupResult = runVehicleDatabaseLookup(call.args.partialPlate);
                    console.log(`[Local Execution] Result: ${lookupResult}`);
                    
                    toolResponses.push({
                        functionResponse: {
                            name: "runVehicleDatabaseLookup",
                            response: { result: lookupResult }
                        }
                    });
                }
            }
            
            console.log(`\n[Sending database results back to Gemini for final synthesis...]`);
            result = await chat.sendMessage(toolResponses);
            response = result.response;
        }
        
        console.log("\n[Final Compiled Profile]");
        
        // Clean potential markdown from prompt-based JSON output just in case
        let rawText = response.text().trim();
        if (rawText.startsWith("```json")) rawText = rawText.replace(/^```json/, "");
        if (rawText.startsWith("```")) rawText = rawText.replace(/^```/, "");
        if (rawText.endsWith("```")) rawText = rawText.replace(/```$/, "");
        
        const parsedData = JSON.parse(rawText.trim());
        console.log(JSON.stringify(parsedData, null, 2));
        
    } catch (error) {
        console.error("\nExtraction Failed:", error);
    }
}

run();