const { GoogleGenerativeAI, SchemaType } = require("@google/generative-ai");

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
    console.error("Error: GEMINI_API_KEY environment variable not set.");
    process.exit(1);
}

const genAI = new GoogleGenerativeAI(apiKey);

// Define the exact JSON structure we demand from the model
const responseSchema = {
  type: SchemaType.ARRAY,
  items: {
    type: SchemaType.OBJECT,
    properties: {
      genre: { type: SchemaType.STRING, description: "The arcade game genre" },
      originYear: { type: SchemaType.INTEGER, description: "Approximate year the genre emerged" },
      notableExample: { type: SchemaType.STRING, description: "A defining arcade game of this genre" },
      historicalSignificance: { type: SchemaType.STRING, description: "Studious, brief note on its impact" }
    },
    required: ["genre", "originYear", "notableExample", "historicalSignificance"]
  }
};

const model = genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    generationConfig: {
        responseMimeType: "application/json",
        responseSchema: responseSchema,
    }
});

async function run() {
    const prompt = "Provide a historical breakdown of 3 foundational arcade game genres.";
    
    try {
        const result = await model.generateContent(prompt);
        // The response is guaranteed to be parseable JSON
        const parsedData = JSON.parse(result.response.text());
        console.log(JSON.stringify(parsedData, null, 2));
    } catch (error) {
        console.error("API Error or Parsing Error:", error);
    }
}

run();
