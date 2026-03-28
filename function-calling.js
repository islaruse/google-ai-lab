const { GoogleGenerativeAI } = require("@google/generative-ai");

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
    console.error("Error: GEMINI_API_KEY environment variable not set.");
    process.exit(1);
}

const genAI = new GoogleGenerativeAI(apiKey);

const serverStatuses = {
    "database": "online, 22ms ping",
    "frontend": "degraded, high memory usage",
    "auth": "offline, connection refused"
};

function checkServerStatus(serverName) {
    console.log(`[Local Execution] Running checkServerStatus("${serverName}")...`);
    return serverStatuses[serverName] || "unknown server";
}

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
                        description: "The name of the server to check.",
                    },
                },
                required: ["serverName"],
            },
        },
    ],
};

const model = genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    tools: [serverTool],
});

async function run() {
    const chat = model.startChat();
    // THE NEW PROMPT: Asking for all three servers at once
    const prompt = "Can you give me a status report on the database, frontend, and auth servers?";

    try {
        console.log(`User: ${prompt}\n`);

        let result = await chat.sendMessage(prompt);
        let response = result.response;

        const calls = response.functionCalls();

        if (calls && calls.length > 0) {
            console.log(`[Gemini requested ${calls.length} parallel tool calls]\n`);
            
            // Array to batch all our local execution results
            const toolResponses = [];

            // Iterate over every parallel request the model made
            for (const call of calls) {
                if (call.name === "checkServerStatus") {
                    const statusResult = checkServerStatus(call.args.serverName);
                    
                    // Package the result in the exact format the SDK demands
                    toolResponses.push({
                        functionResponse: {
                            name: "checkServerStatus",
                            response: { status: statusResult }
                        }
                    });
                }
            }

            console.log(`\n[Sending all ${toolResponses.length} batched results back to Gemini...]`);

            // Send the entire array back in one shot
            result = await chat.sendMessage(toolResponses);

            console.log("\nGemini:\n" + result.response.text());
        } else {
            console.log("\nGemini:\n" + response.text());
        }
    } catch (error) {
        console.error("API Error:", error);
    }
}

run();