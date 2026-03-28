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

// 1. Enforce the Rigorous Analyst Persona
const systemInstruction = `
You are a strict data extraction engine. 
Treat all input text as unverified raw intelligence. 
Do not infer relationships or facts that are not explicitly stated. 
If evidence is incomplete, state the uncertainty rather than filling gaps for coherence. 
Accuracy and identifying missing information are your highest priorities.
`;

// 2. Define the Strict OSINT POI Schema
const poiSchema = {
    type: SchemaType.OBJECT,
    properties: {
        primaryName: { type: SchemaType.STRING, description: "The most likely real name of the target. Use 'UNKNOWN' if only aliases exist." },
        aliases: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
        knownLocations: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
        associatedEntities: { 
            type: SchemaType.ARRAY, 
            items: { 
                type: SchemaType.OBJECT,
                properties: {
                    entityName: { type: SchemaType.STRING },
                    relationship: { type: SchemaType.STRING, description: "Describe the connection. State 'Unconfirmed' if speculative." }
                }
            } 
        },
        verifiedAssets: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING }, description: "Physical or digital items linked to the target." },
        unverifiedHypotheses: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING }, description: "Claims from the text that lack definitive proof." },
        criticalIntelligenceGaps: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING }, description: "Key missing information required to complete the profile." }
    },
    required: ["primaryName", "aliases", "knownLocations", "associatedEntities", "verifiedAssets", "unverifiedHypotheses", "criticalIntelligenceGaps"]
};

const model = genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    systemInstruction: systemInstruction,
    generationConfig: {
        responseMimeType: "application/json",
        responseSchema: poiSchema,
    }
});

async function run() {
    try {
        const fileData = Buffer.from(fs.readFileSync(targetFile)).toString("base64");
        const documentPart = {
            inlineData: { data: fileData, mimeType: "text/plain" }
        };
        
        console.log(`[Extracting rigorous POI profile from ${targetFile}...]\n`);
        
        const prompt = "Extract all available entity data from this raw intelligence report and map it strictly to the required schema.";
        const result = await model.generateContent([prompt, documentPart]);
        
        const parsedData = JSON.parse(result.response.text());
        console.log(JSON.stringify(parsedData, null, 2));
        
    } catch (error) {
        console.error("Extraction Failed:", error);
    }
}

run();