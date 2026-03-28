const { GoogleGenerativeAI } = require("@google/generative-ai");

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
    console.error("Error: GEMINI_API_KEY environment variable not set.");
    process.exit(1);
}

const genAI = new GoogleGenerativeAI(apiKey);

// 1. Define our local Javascript function and data
const serverStatuses = {
    "database": "online, 22ms ping",
    "frontend": "degraded, high memory usage",
    "auth": "offline, connection refused"
};

function checkServerStatus(serverName) {
    console.log(`\n[Local Execution] Running checkServerStatus("${serverName}")...`);
    return serverStatuses[serverName] || "unknown server";
}

// 2. Define the tool specification (Schema) for Gemini
const serverTool = {
    functionDeclarations: [
        {
            name: "checkServerStatus",
            description: "Check the current operational status of a specific server in the infrastructure.",
            parameters: {
                type: "OBJECT",
                properties: {
                    serverName: {
                        type: "STRING",
                        description: "The name of the server to check (e.g., 'database', 'frontend', 'auth').",
                    },
                },
                required: ["serverName"],
            },
        },
    ],
};

// 3. Initialize the model and attach the tool
const model = genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    tools: [serverTool],
});

async function run() {
    // We use startChat because tool calling is inherently a multi-turn conversation
    const chat = model.startChat();
    const prompt = "Can you check if our auth server is currently running?";

    try {
        console.log(`User: ${prompt}`);

        // Send the initial message
        let result = await chat.sendMessage(prompt);
        let response = result.response;

        // 4. Check if the model decided it needs to call our function
        if (response.functionCalls && response.functionCalls.length > 0) {
            const call = response.functionCalls[0];

            if (call.name === "checkServerStatus") {
                // 5. Execute our local Node.js function using the arguments the model provided
                const statusResult = checkServerStatus(call.args.serverName);

                console.log(`[Local Execution] Result: ${statusResult}`);
                console.log(`[Sending Tool Result back to Gemini...]`);

                // 6. Send the raw data back to the model so it can synthesize a natural language answer
                result = await chat.sendMessage([{
                    functionResponse: {
                        name: "checkServerStatus",
                        response: { status: statusResult }
                    }
                }]);

                console.log("\nGemini: " + result.response.text());
            }
        } else {
            console.log("\nGemini: " + response.text());
        }
    } catch (error) {
        console.error("API Error:", error);
    }
}

run();
