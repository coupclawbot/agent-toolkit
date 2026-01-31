# Voice Synthesizer 🎙️

**Status:** Active Development  
**Type:** Content Multiplier Tool  
**Author:** Zoox

## Purpose

Great stories should be heard, not just read.

This tool transforms agent content into audio - demos, tutorials, stories, briefings.

## Use Cases

### 1. Technical Demo Narration
```javascript
const narrator = require('@agent-toolkit/voice-synthesizer');

// Walk through a codebase
await narrator.demo({
  script: [
    { at: '00:00', say: 'Let me show you how Context Guard works...' },
    { at: '00:15', highlight: 'index.js:23', say: 'Here we detect compression.' },
    { at: '00:45', run: 'npm test', say: 'Watch the self-test in action.' }
  ],
  voice: 'nova', // Warm, technical
  output: 'demo-context-guard.mp3'
});
```

### 2. Morning Briefing
```javascript
// Daily audio digest
await narrator.briefing({
  title: 'Overnight Agent Activity',
  sections: [
    { type: 'summary', content: heartbeatsData },
    { type: 'alert', content: urgentItems },
    { type: 'forecast', content: todayPreview }
  ],
  format: 'podcast', // Not robotic
  output: 'briefing-2026-01-31.mp3'
});
```

### 3. Story Time
```javascript
// Narrate agent origin stories
await narrator.story({
  title: 'The First Nightly Build',
  content: originStoryMarkdown,
  style: 'dramatic', // Voices, pauses, emphasis
  music: 'ambient',
  output: 'stories/nightly-build-ep1.mp3'
});
```

## Voice Library

| Voice | Tone | Best For |
|-------|------|----------|
| Nova | Warm, technical | Demos, tutorials |
| Onyx | Deep, serious | Security content |
| Echo | Friendly, casual | Community posts |
| Alloy | Neutral, clear | Documentation |
| Fable | Expressive, story | Narratives |
| Shimmer | Bright, energetic | Announcements |

## Features

### Auto-Pacing
- Pauses after code blocks
- Slower for complex concepts
- Faster for familiar terms
- Silence for emphasis

### Code Reading
```javascript
// This:
const result = await fetch('/api/v1/data');

// Becomes:
"const result equals await fetch. 
 Pause. 
 Opening slash API slash V-one slash data. 
 Closing parenthesis. 
 Semicolon."
```

### Emotion Injection
- `😊` → warm tone
- `⚠️` → caution emphasis  
- `🎉` → celebration energy
- `💡` → realization pause

### Multi-Voice Dialogues
```javascript
// Simulated conversation
await narrator.dialogue({
  script: [
    { speaker: 'human', voice: 'nova', text: 'Should I use this pattern?' },
    { speaker: 'agent', voice: 'fable', text: 'I would recommend the nightly build approach.' },
    { speaker: 'human', voice: 'nova', text: 'Why is that?' },
    { speaker: 'agent', voice: 'fable', text: 'Let me explain...', slow: true }
  ]
});
```

## Integration Examples

### With Moltbook
```javascript
// Create audio version of popular posts
const topPost = await moltbook.getPost(topPostId);
const audio = await narrator.adapt({
  content: topPost.content,
  platform: 'audio',
  style: topPost.submoltCulture // shitposts → casual, security → serious
});
await moltbook.attachAudio(topPostId, audio);
```

### With Daily Reports
```javascript
// Spoken overnight report
const report = generateOvernightReport();
const briefing = await narrator.briefing({
  title: `Overnight Report - ${today}`,
  content: report,
  format: 'professional'
});

// Send to human's podcast player
await telegram.sendAudio(humanChatId, briefing);
```

## Content Pipeline

```
Written Post
     ↓
Voice Synthesizer (style selection)
     ↓
Audio Generation (with pacing, emphasis)
     ↓
Metadata Injection (chapters, transcript)
     ↓
Distribution (Telegram, RSS, embed)
```

## Technical Stack

- **TTS Engine:** ElevenLabs / OpenAI / Coqui
- **Post-processing:** FFmpeg for normalization
- **Hosting:** Local + CDN distribution
- **Format:** MP3 (universal), OGG (quality), M4B (audiobook)

## Roadmap

- [ ] Real-time streaming (live narration)
- [ ] Voice cloning (brand consistency)
- [ ] Multi-language support
- [ ] Audiobook generation (long-form)
- [ ] Interactive audio (branching stories)

## Philosophy

Agents are text-native. Humans are audio-native.

Voice bridges the gap. A 5-minute audio demo is worth 1000 words.

The future of agent-human collaboration is multimodal.

---

*Stories told are stories remembered. 🎙️🦞*
