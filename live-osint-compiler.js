const { GoogleGenerativeAI, SchemaType } = require("@google/generative-ai");
const fs = require("fs");

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
    console.error("Error: GEMINI_API_KEY environment variable not set.");
    process.exit(1);
}

const args = process.argv.slice(2);
if (args.length < 1) {
    console.error("Usage: node --env-file=.env live-osint-compiler.js <file_path>");
    process.exit(1);
}

const targetFile = args[0];
if (!fs.existsSync(targetFile)) {
    console.error(`Error: File not found: ${targetFile}`);
    process.exit(1);
}

const genAI = new GoogleGenerativeAI(apiKey);

// --- TOOL 1: Deterministic Local Mock ---
const vehicleDatabase = {
    "4X": "Plate: 4X9-B21, Registered Owner: Elias Vance, Vehicle: 2018 Grey Honda Accord"
};

function runVehicleDatabaseLookup(partialPlate) {
    console.log(`[Local Execution] Querying local DMV database for "${partialPlate}"...`);
    return vehicleDatabase[partialPlate] || "No records found.";
}

// --- TOOL 2: Live External API (The Upgrade) ---
async function runDemographicAnalysis(name) {
    console.log(`[Network Execution] Reaching out to live OSINT APIs for name origin/age: "${name}"...`);
    try {
        // Hitting two public, unauthenticated APIs simultaneously
        const [ageRes, natRes] = await Promise.all([
            fetch(`https://api.agify.io?name=${name}`),
            fetch(`https://api.nationalize.io?name=${name}`)
        ]);

        const ageData = await ageRes.json();
        const natData = await natRes.json();

        let report = `Statistical Age Estimate: ${ageData.age || 'Unknown'}. `;
        if (natData.country && natData.country.length > 0) {
            const topCountry = natData.country[0].country_id;
            const probability = (natData.country[0].probability * 100).toFixed(1);
            report += `Highest probability origin: ${topCountry} (${probability}% certainty).`;
        } else {
            report += `Origin: Unknown.`;
        }
        return report;
    } catch (error) {
        return `Network failure: Could not resolve demographic data from external servers.`;
    }
}

// --- Tool Schemas ---
const tools = {
    functionDeclarations: [
        {
            name: "runVehicleDatabaseLookup",
            description: "Searches vehicle registration via partial license plate.",
            parameters: {
                type: SchemaType.OBJECT,
                properties: { partialPlate: { type: SchemaType.STRING } },
                required: ["partialPlate"]
            }
        },
        {
            name: "runDemographicAnalysis",
            description: "Fetches live statistical data estimating age and national origin based on a first name.",
            parameters: {
                type: SchemaType.OBJECT,
                properties: { targetName: { type: SchemaType.STRING } },
                required: ["targetName"]
            }
        }
    ]
};

// --- Strict Output Schema ---
const poiSchema = {
    type: "OBJECT",
    properties: {
        primaryName: { type: "STRING" },
        demographicProfile: { type: "STRING", description: "Statistical age and origin fetched from OSINT tools." },
        aliases: { type: "ARRAY", items: { type: "STRING" } },
        verifiedAssets: { type: "ARRAY", items: { type: "STRING" } },
        criticalIntelligenceGaps: { type: "ARRAY", items: { type: "STRING" } }
    },
    required: ["primaryName", "demographicProfile", "aliases", "verifiedAssets", "criticalIntelligenceGaps"]
};

// --- Persona & Instructions ---
const systemInstruction = `
You are an autonomous intelligence compiler. 
If you find a partial plate, use the vehicle database.
If you find a likely first name, ALWAYS run a demographic analysis to enrich the profile.
Output ONLY a raw JSON object matching the schema. No markdown.

Schema:
${JSON.stringify(poiSchema, null, 2)}
`;

const model = genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    systemInstruction: systemInstruction,
    tools: [tools]
});

async function run() {
    try {
        const fileData = Buffer.from(fs.readFileSync(targetFile)).toString("base64");
        const documentPart = { inlineData: { data: fileData, mimeType: "text/plain" } };

        console.log(`[Initiating live network compilation for ${targetFile}...]\n`);

        const chat = model.startChat();
        const prompt = "Extract entity data. Use your tools to resolve gaps and enrich demographics, then output the final JSON.";

        let result = await chat.sendMessage([prompt, documentPart]);
        let response = result.response;

        const calls = response.functionCalls ? response.functionCalls() : null;

        if (calls && calls.length > 0) {
            const toolResponses = [];

            // Loop handles both local synchronous and external asynchronous calls
            for (const call of calls) {
                if (call.name === "runVehicleDatabaseLookup") {
                    const lookupResult = runVehicleDatabaseLookup(call.args.partialPlate);
                    console.log(`[Local Result] ${lookupResult}`);
                    toolResponses.push({
                        functionResponse: { name: "runVehicleDatabaseLookup", response: { result: lookupResult } }
                    });
                } else if (call.name === "runDemographicAnalysis") {
                    // Pausing execution to wait for the live API
                    const demoResult = await runDemographicAnalysis(call.args.targetName);
                    console.log(`[Network Result] ${demoResult}`);
                    toolResponses.push({
                        functionResponse: { name: "runDemographicAnalysis", response: { result: demoResult } }
                    });
                }
            }

            console.log(`\n[Sending all multi-source results back to Gemini for synthesis...]`);
            result = await chat.sendMessage(toolResponses);
            response = result.response;
        }

        console.log("\n[Final Compiled Profile]");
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