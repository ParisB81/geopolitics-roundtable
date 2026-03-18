import { Document, Packer, Paragraph, TextRun, BorderStyle, AlignmentType } from 'docx';
import { NextRequest } from 'next/server';
import { AGENTS, USER_AGENT } from '@/lib/agents';

interface ExportMessage {
  agentId: string;
  text: string;
  timestamp: string;
  type: string;
}

export async function POST(req: NextRequest) {
  const { messages, topic } = await req.json();

  const getAgent = (id: string) => {
    if (id === 'user') return USER_AGENT;
    return AGENTS[id];
  };

  // Strip HTML tags for plain text export
  const stripHtml = (html: string) => html.replace(/<[^>]*>/g, '');

  const docParagraphs: Paragraph[] = [
    // Title
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 300 },
      children: [
        new TextRun({
          text: 'Geopolitics Roundtable Report',
          bold: true,
          size: 32,
          font: 'Segoe UI',
        }),
      ],
    }),
    // Topic
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
      children: [
        new TextRun({
          text: `Topic: ${topic}`,
          size: 24,
          font: 'Segoe UI',
          color: '666666',
        }),
      ],
    }),
    // Timestamp
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
      children: [
        new TextRun({
          text: `Generated: ${new Date().toLocaleString()}`,
          size: 20,
          font: 'Segoe UI',
          color: '999999',
        }),
      ],
    }),
    // Separator
    new Paragraph({
      border: { bottom: { style: BorderStyle.SINGLE, size: 1, color: 'CCCCCC' } },
      spacing: { after: 300 },
      children: [],
    }),
  ];

  // Add each message
  for (const msg of messages as ExportMessage[]) {
    if (msg.type === 'system') continue;

    const agent = getAgent(msg.agentId);
    if (!agent) continue;

    // Agent name header
    docParagraphs.push(
      new Paragraph({
        spacing: { before: 200, after: 100 },
        children: [
          new TextRun({
            text: `${agent.icon} ${agent.name}`,
            bold: true,
            size: 22,
            font: 'Segoe UI',
            color: agent.color.replace('#', ''),
          }),
          new TextRun({
            text: `  ${msg.timestamp}`,
            size: 18,
            font: 'Segoe UI',
            color: '999999',
          }),
        ],
      })
    );

    // Message text
    docParagraphs.push(
      new Paragraph({
        spacing: { after: 200 },
        children: [
          new TextRun({
            text: stripHtml(msg.text),
            size: 21,
            font: 'Segoe UI',
          }),
        ],
      })
    );
  }

  const doc = new Document({
    sections: [{ children: docParagraphs }],
  });

  const buffer = await Packer.toBuffer(doc);
  const timestamp = new Date().toISOString().replace(/[:.]/g, '').slice(0, 15);
  const filename = `roundtable_${timestamp}.docx`;
  const uint8 = new Uint8Array(buffer);

  return new Response(uint8, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}
