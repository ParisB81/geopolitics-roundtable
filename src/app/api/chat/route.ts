import Anthropic from '@anthropic-ai/sdk';
import { AGENTS } from '@/lib/agents';
import { NextRequest } from 'next/server';

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export async function POST(req: NextRequest) {
  const { agentId, messages, topic } = await req.json();

  const agent = AGENTS[agentId];
  if (!agent) {
    return Response.json({ error: 'Unknown agent' }, { status: 400 });
  }

  const systemPrompt = `${agent.systemPrompt}\n\nCurrent discussion topic: ${topic}\n\nKeep your responses focused and concise (2-4 paragraphs max). Be specific and substantive.`;

  // Convert our messages to Claude format
  const claudeMessages = messages.map((m: { role: string; content: string }) => ({
    role: m.role as 'user' | 'assistant',
    content: m.content,
  }));

  // Stream the response
  const stream = await client.messages.stream({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 1024,
    system: systemPrompt,
    messages: claudeMessages,
  });

  // Return as a readable stream
  const encoder = new TextEncoder();
  const readable = new ReadableStream({
    async start(controller) {
      for await (const event of stream) {
        if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text: event.delta.text })}\n\n`));
        }
      }
      controller.enqueue(encoder.encode('data: [DONE]\n\n'));
      controller.close();
    },
  });

  return new Response(readable, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
