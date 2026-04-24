const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Anthropic = require('@anthropic-ai/sdk');
const db = require('../database/db');

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, unique + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (/image\//i.test(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

const EXTRACTION_PROMPT = `You are analyzing a handwritten or printed football playbook page containing WR (Wide Receiver) play diagrams. Extract ALL plays visible on this page, as well as any key football terms, concepts, or specific route names (like "Hitch", "Post", "Cover 2") and provide a description for them based on the context or your football knowledge.

For each play, extract:
1. Play name/designation
2. Formation type (e.g., "3-Wide", "Bunch", "Spread", "2x2", "Trips", etc.)
3. Coverage type noted (e.g., "vs Cover 2", "vs 2-High", "vs Man", etc.) — leave empty string if not noted
4. Every WR/TE/RB position and their route (NOTE: Positions MUST ONLY be labeled as A, B, X, Y, or Z. Ignore others or map them to these 5 if possible):
   - Position label (Strictly one of: A, B, X, Y, Z)
   - Route name (Go/Vertical, Dig, Curl, Slant, In, Out, Flat, Wheel, Post, Corner, Skinny Post, Comeback, Hitch, etc.)
   - Approximate depth if noted (e.g., "10 yards", "5-7 yards", "12+") — empty string if not noted
   - Responsibility: detailed explanation of what this player does, including any written notes. Use your football knowledge to flesh out brief notes into complete explanations.
5. Any general play notes, QB reads, or coaching points written near the diagram

Return a JSON object with two keys: "plays" (an array) and "terms" (an array).
{
  "plays": [
    {
      "playName": "string",
      "formation": "string",
      "coverageType": "string",
      "routes": [
        {
          "position": "string",
          "routeName": "string",
          "depth": "string",
          "responsibility": "string"
        }
      ],
      "generalNotes": "string"
    }
  ],
  "terms": [
    {
      "term": "string",
      "description": "string"
    }
  ]
}

If multiple plays are on the page, return all of them in the "plays" array. Extract all relevant vocabulary into the "terms" array.
Return ONLY valid JSON — no markdown, no explanation text, just the JSON object.`;

router.post('/', upload.single('image'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No image file provided' });

  const imageUrl = `/uploads/${req.file.filename}`;
  const filePath = req.file.path;

  try {
    if (!process.env.ANTHROPIC_API_KEY) {
      return res.status(500).json({ error: 'ANTHROPIC_API_KEY is not set. Add it to your .env file.' });
    }

    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const imageBuffer = fs.readFileSync(filePath);
    const base64Image = imageBuffer.toString('base64');

    let mediaType = req.file.mimetype;
    if (!['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(mediaType)) {
      mediaType = 'image/jpeg';
    }

    const message = await client.messages.create({
      model: 'claude-opus-4-7',
      max_tokens: 4096,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: { type: 'base64', media_type: mediaType, data: base64Image }
            },
            { type: 'text', text: EXTRACTION_PROMPT }
          ]
        }
      ]
    });

    const rawText = message.content[0].text.trim();
    let playsData = [];
    let termsData = [];

    try {
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      const extractedData = JSON.parse(jsonMatch ? jsonMatch[0] : rawText);
      playsData = extractedData.plays || [];
      termsData = extractedData.terms || [];
    } catch {
      try {
        const jsonMatch = rawText.match(/\[[\s\S]*\]/);
        playsData = JSON.parse(jsonMatch ? jsonMatch[0] : rawText);
      } catch {
        return res.status(422).json({
          error: 'Could not parse play data from image. Ensure the image shows clear play diagrams.',
          rawResponse: rawText.slice(0, 500)
        });
      }
    }

    if (!Array.isArray(playsData) || playsData.length === 0) {
      return res.status(422).json({ error: 'No plays found in the image.' });
    }

    const savedPlays = [];

    const insertPlay = db.prepare(`
      INSERT INTO plays (playName, formation, coverageType, imageUrl, extractedData)
      VALUES (?, ?, ?, ?, ?)
    `);
    const insertRoute = db.prepare(`
      INSERT INTO routes (playId, position, routeName, depth, responsibility, sortOrder)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const insertNote = db.prepare(`
      INSERT INTO notes (playId, noteText) VALUES (?, ?)
    `);
    const insertTerm = db.prepare(`
      INSERT INTO terms (term, description) VALUES (?, ?)
      ON CONFLICT(term) DO UPDATE SET description = excluded.description
    `);

    for (const play of playsData) {
      const result = insertPlay.run(
        play.playName || 'Unnamed Play',
        play.formation || '',
        play.coverageType || '',
        imageUrl,
        JSON.stringify(play)
      );
      const playId = result.lastInsertRowid;

      if (Array.isArray(play.routes)) {
        play.routes.forEach((route, idx) => {
          insertRoute.run(
            playId,
            route.position || '',
            route.routeName || '',
            route.depth || '',
            route.responsibility || '',
            idx
          );
        });
      }

      insertNote.run(playId, play.generalNotes || '');
      savedPlays.push({ id: playId, playName: play.playName || 'Unnamed Play' });
    }

    for (const termObj of termsData) {
      if (termObj.term) {
        insertTerm.run(termObj.term, termObj.description || '');
      }
    }

    res.json({
      success: true,
      message: `Successfully extracted ${savedPlays.length} play(s) and ${termsData.length} term(s)`,
      plays: savedPlays,
      termsCount: termsData.length,
      imageUrl
    });

  } catch (err) {
    console.error('Upload/extraction error:', err);
    if (err.status === 401 || err.message?.includes('401')) {
      return res.status(401).json({ error: 'Invalid Claude API key. Check your ANTHROPIC_API_KEY in .env' });
    }
    res.status(500).json({ error: err.message || 'Failed to process image' });
  }
});

module.exports = router;
