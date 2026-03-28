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
    console.log(`\n[Local Execution] Running checkServerStatus("${serverName}")...`);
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
                        description: "The name of the server to check (e.g., 'database', 'frontend', 'auth').",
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
    const prompt = "What is the status of the billing server?";

    try {
        console.log(`User: ${prompt}`);

        let result = await chat.sendMessage(prompt);
        let response = result.response;

        // FIXED: Execute the method to get the array of calls
        const calls = response.functionCalls();

        if (calls && calls.length > 0) {
            const call = calls[0];

            if (call.name === "checkServerStatus") {
                // Execute our local Node.js function
                const statusResult = checkServerStatus(call.args.serverName);

                console.log(`[Local Execution] Result: ${statusResult}`);
                console.log(`[Sending Tool Result back to Gemini...]`);

                // Send the raw data back to the model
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