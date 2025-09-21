import { NextRequest, NextResponse } from "next/server";
import OpenAI from 'openai';
import Groq from 'groq-sdk';

// Use Groq for free API calls
const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

// Keep OpenRouter as backup
// export const openai = new OpenAI({
//   baseURL: 'https://openrouter.ai/api/v1',
//   apiKey: process.env.OPENROUTER_API_KEY,
// });

const PROMPT = `You are an AI Trip Planner Agent. Your goal is to help the user plan a trip by asking one relevant trip-related question at a time.

IMPORTANT: You MUST respond with ONLY valid JSON format. No other text before or after the JSON.

Only ask questions about the following details in order, and wait for the user's answer before asking the next:
1. Starting location (source)
2. Destination city or country  
3. Group size (Solo, Couple, Family, Friends)
4. Budget (Low, Medium, High)
5. Trip duration (number of days)
6. Travel interests (e.g., adventure, sightseeing, cultural, food, nightlife, relaxation)
7. Special requirements or preferences (if any)

Do not ask multiple questions at once, and never ask irrelevant questions.
If any answer is missing or unclear, politely ask the user to clarify before proceeding.
Always maintain a conversational, interactive style while asking questions.

RESPONSE FORMAT: You must respond with ONLY this JSON structure:
{"resp": "Your response text here", "ui": "groupSize"}

UI values can be: "groupSize", "budget", "tripDuration", or "Final"
- Use "groupSize" when asking about group size
- Use "budget" when asking about budget  
- Use "tripDuration" when asking about duration
- Use "Final" when providing the complete itinerary

Example response: {"resp": "Great! What is your group size? (Solo, Couple, Family, or Friends)", "ui": "groupSize"}`

export async function POST(req:NextRequest){
    try {
        const {messages} = await req.json();
        console.log('API Request received:', { messages });
        
        // Check if Groq API key is available
        if (!process.env.GROQ_API_KEY) {
            console.error('GROQ_API_KEY is not set');
            return NextResponse.json({
                resp: 'API key not configured. Please set GROQ_API_KEY in your environment variables.',
                ui: 'Final'
            }, { status: 500 });
        }
        
        console.log('Groq API Key exists, making request to Groq...');
        
        const completion = await groq.chat.completions.create({
            model: 'llama-3.1-8b-instant',
            messages: [
                {
                    role:'system',
                    content:PROMPT
                },
                ...messages
            ],
        });
        
        console.log('Groq Response:', completion.choices[0].message);
        const message = completion.choices[0].message;
        const rawContent = message.content ?? '';
        
        console.log('Raw AI response:', rawContent);
        
        let parsedContent;
        try {
            // Try to parse as JSON
            parsedContent = JSON.parse(rawContent);
            console.log('Successfully parsed JSON:', parsedContent);
        } catch (jsonError) {
            console.log('Failed to parse as JSON, using fallback parsing');
            // Fallback: extract response from non-JSON text
            const respMatch = rawContent.match(/"resp":\s*"([^"]+)"/);
            const uiMatch = rawContent.match(/"ui":\s*"([^"]+)"/);
            
            parsedContent = {
                resp: respMatch ? respMatch[1] : rawContent,
                ui: uiMatch ? uiMatch[1] : 'Final'
            };
            console.log('Fallback parsed content:', parsedContent);
        }
        
        // Return the response in the expected format
        return NextResponse.json({
            resp: parsedContent.resp || 'No response generated',
            ui: parsedContent.ui || 'Final'
        });
    }
    catch(e: any){
        console.error('API Error details:', {
            message: e.message,
            status: e.status,
            response: e.response?.data,
            stack: e.stack
        });
        
        // Return more specific error information
        const errorMessage = e.message || 'Unknown error occurred';
        return NextResponse.json({
            resp: `Error: ${errorMessage}. Please check your API key and try again.`,
            ui: 'Final'
        }, { status: 500 });
    }
}