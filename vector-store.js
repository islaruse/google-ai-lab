const { GoogleGenerativeAI } = require("@google/generative-ai");
const fs = require("fs");

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
    console.error("Error: GEMINI_API_KEY environment variable not set.");
    process.exit(1);
}

const genAI = new GoogleGenerativeAI(apiKey);
// Using the dedicated embedding model
const model = genAI.getGenerativeModel({ model: "gemini-embedding-001" });

const DB_FILE = "local-vectors.json";

// Initialize the local database file if it doesn't exist
if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify([]));
}

// Math Utility: Calculate Cosine Similarity between two vectors
function cosineSimilarity(vecA, vecB) {
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < vecA.length; i++) {
        dotProduct += vecA[i] * vecB[i];
        normA += vecA[i] ** 2;
        normB += vecB[i] ** 2;
    }
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

async function generateEmbedding(text) {
    const result = await model.embedContent(text);
    return result.embedding.values;
}

async function ingestProfile(filePath) {
    console.log(`[Ingestion] Reading profile: ${filePath}`);
    const content = fs.readFileSync(filePath, "utf-8");

    // --- THE VALIDATION GATE ---
    if (!content || content.trim() === "") {
        console.error(`\n[Validation Failed] The file "${filePath}" is completely empty.`);
        console.error(`[Action Required] Open the file, add your JSON data, save it, and try again.\n`);
        return; // Exit the function immediately. Do not hit the API.
    }
    // ---------------------------

    console.log(`[Ingestion] Generating embedding via Gemini API...`);
    const vector = await generateEmbedding(content);

    const db = JSON.parse(fs.readFileSync(DB_FILE, "utf-8"));

    db.push({
        source: filePath,
        content: content,
        vector: vector
    });

    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
    console.log(`[Success] Profile embedded and saved to ${DB_FILE}. Dimensions: ${vector.length}`);
}

async function searchMemory(query) {
    console.log(`[Search] Embedding query: "${query}"...`);
    const queryVector = await generateEmbedding(query);

    const db = JSON.parse(fs.readFileSync(DB_FILE, "utf-8"));
    if (db.length === 0) {
        console.log("Database is empty. Ingest files first.");
        return;
    }

    console.log(`[Search] Calculating cosine similarity against ${db.length} records...\n`);

    // Rank all database entries against the query vector
    const results = db.map(record => {
        const similarity = cosineSimilarity(queryVector, record.vector);
        return { ...record, score: similarity };
    }).sort((a, b) => b.score - a.score); // Sort highest score first

    // Print the top match
    const topMatch = results[0];
    console.log(`=== TOP MATCH (Score: ${(topMatch.score * 100).toFixed(2)}%) ===`);
    console.log(`Source: ${topMatch.source}`);
    console.log(`\nContent:\n${topMatch.content}`);
}

// Simple CLI Routing
const command = process.argv[2];
const argument = process.argv.slice(3).join(" ");

if (command === "ingest" && argument) {
    ingestProfile(argument).catch(console.error);
} else if (command === "search" && argument) {
    searchMemory(argument).catch(console.error);
} else {
    console.log("Usage:");
    console.log("  node --env-file=.env vector-store.js ingest <file_path>");
    console.log("  node --env-file=.env vector-store.js search \"<your query>\"");
}