// AI Content Filtering & Notification Bot
// Personal project for learning API, LLM and automation

const TELEGRAM_BOT_TOKEN = "YOUR_TELEGRAM_BOT_TOKEN";
const TELEGRAM_CHAT_ID = "YOUR_CHAT_ID";
const GEMINI_API_KEY = "YOUR_GEMINI_API_KEY";

const RSS_FEEDS = [
  "https://example.com/rss",
  "https://example.org/feed"
];

const USER_PREFERENCES = `
Your custom interest profile and filtering rules.
`;

// Fetch content from RSS feeds
function fetchContentFromRSS() {
  let items = [];
  for (const feed of RSS_FEEDS) {
    try {
      const xml = UrlFetchApp.fetch(feed, { muteHttpExceptions: true }).getContentText();
      const document = XmlService.parse(xml);
      const entries = document.getRootElement().getChild("channel").getChildren("item");
      for (const entry of entries) {
        const title = entry.getChildText("title");
        const link = entry.getChildText("link");
        const desc = entry.getChildText("description");
        if (title && link) {
          items.push({
            title,
            link,
            desc: desc ? desc.substring(0, 300) : ""
          });
        }
      }
    } catch (e) {}
  }
  return items.slice(0, 30);
}

// Send message to Telegram
function sendToTelegram(text) {
  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;
  try {
    UrlFetchApp.fetch(url, {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify({
        chat_id: TELEGRAM_CHAT_ID,
        text: text.substring(0, 4000),
        parse_mode: "Markdown"
      })
    });
  } catch (e) {}
}

// Main workflow
function runAIContentBot() {
  const contentList = fetchContentFromRSS();
  if (contentList.length === 0) {
    sendToTelegram("📥 No new content today.");
    return;
  }

  const contentText = contentList.map((c, i) => `
${i+1}. ${c.title}
Link: ${c.link}
Preview: ${c.desc}
`).join("\n");

  const prompt = `
You are an AI content ranking assistant.
Rate the relevance of each item based on user preferences.
Only use provided content. Do not invent anything.

User Preferences:
${USER_PREFERENCES}

Content Items:
${contentText}

Output top 10 in this format:
1. Title
   - Score: X/10
   - Reason: ...
   - Link: ...
`;

  try {
    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`;
    const response = UrlFetchApp.fetch(geminiUrl, {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }]
      })
    });
    const result = JSON.parse(response.getContentText());
    const reply = result.candidates[0].content.parts[0].text;
    sendToTelegram(`🤖 AI Content Ranking\n\n${reply}`);
  } catch (e) {}
}
