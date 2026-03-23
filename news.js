// api/news.js
// Vercel serverless function — runs on the server, no CORS issues
// Fetches multiple F1 RSS feeds + Google News, parses them, returns clean JSON
// Filters to articles published within the last 24 hours
// Called by the app as: fetch('/api/news')

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
  res.setHeader('Access-Control-Allow-Origin', '*');

  const FEEDS = [
    { url: 'https://www.autosport.com/rss/f1/news/',                source: 'Autosport',       icon: '🏎' },
    { url: 'https://www.motorsport.com/rss/f1/news/',               source: 'Motorsport.com',  icon: '🏁' },
    { url: 'https://the-race.com/category/formula-1/feed/',         source: 'The Race',        icon: '⚡' },
    { url: 'https://news.google.com/rss/search?q=Formula+1+F1+when:1d&hl=en&gl=US&ceid=US:en', source: 'Google News', icon: '📰' },
  ];

  const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;

  async function fetchFeed(feed) {
    try {
      const r = await fetch(feed.url, {
        signal: AbortSignal.timeout(8000),
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; F1Hub/2.0; +https://f1hub.app)',
          'Accept': 'application/rss+xml, application/xml, text/xml, */*',
        },
      });
      if (!r.ok) return [];
      const xml = await r.text();
      return parseRSS(xml, feed);
    } catch {
      return [];
    }
  }

  function parseRSS(xml, feed) {
    const items = [];
    const now = Date.now();
    const itemRegex = /<item>([\s\S]*?)<\/item>/g;
    let match;
    while ((match = itemRegex.exec(xml)) !== null) {
      const block = match[1];
      const title   = extractTag(block, 'title');
      const link    = extractLink(block) || extractTag(block, 'guid');
      const pubDate = extractTag(block, 'pubDate') || extractTag(block, 'dc:date');
      const desc    = extractTag(block, 'description') || extractTag(block, 'content:encoded') || '';

      if (!title || !link) continue;

      const ts = pubDate ? new Date(pubDate).getTime() : 0;
      if (isNaN(ts) || ts === 0) continue;

      // Only include articles from the last 24 hours
      if (now - ts > TWENTY_FOUR_HOURS) continue;

      items.push({
        title:   cleanText(title),
        url:     cleanText(link),
        summary: cleanText(desc).slice(0, 180),
        source:  feed.source,
        icon:    feed.icon,
        tag:     categorise(title),
        pubDate: pubDate,
        ts,
      });
    }
    return items;
  }

  function extractTag(xml, tag) {
    const re = new RegExp(`<${tag}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/${tag}>`, 'i');
    const m  = xml.match(re);
    return m ? m[1].trim() : '';
  }

  // Some feeds put the link as a bare URL between <link> tags or as a self-closing <link href="..."/>
  function extractLink(block) {
    // Try <link>URL</link> first
    const plain = extractTag(block, 'link');
    if (plain && plain.startsWith('http')) return plain;
    // Try <link href="URL"/>
    const hrefMatch = block.match(/<link[^>]+href=["']([^"']+)["']/i);
    if (hrefMatch) return hrefMatch[1];
    return plain;
  }

  function cleanText(str) {
    return str
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/g,  ' ')
      .replace(/&amp;/g,   '&')
      .replace(/&lt;/g,    '<')
      .replace(/&gt;/g,    '>')
      .replace(/&quot;/g,  '"')
      .replace(/&#39;/g,   "'")
      .replace(/&#\d+;/g,  '')
      .replace(/\s+/g,     ' ')
      .trim();
  }

  function categorise(title) {
    const t = title.toLowerCase();
    if (t.includes('race result') || t.includes('wins') || t.includes('victory'))  return 'RACE';
    if (t.includes('qualify') || t.includes('pole'))          return 'QUALIFYING';
    if (t.includes('sprint'))                                  return 'SPRINT';
    if (t.includes('practice') || t.includes(' fp1') || t.includes(' fp2') || t.includes(' fp3')) return 'PRACTICE';
    if (t.includes('contract') || t.includes('sign') || t.includes(' joins '))     return 'TRANSFER';
    if (t.includes('crash') || t.includes('incident') || t.includes('collision'))  return 'INCIDENT';
    if (t.includes('engine') || t.includes('power unit') || t.includes('upgrade')) return 'TECHNICAL';
    if (t.includes('champion') || t.includes('standings'))    return 'CHAMPIONSHIP';
    if (t.includes('penalty') || t.includes('steward') || t.includes('banned'))    return 'RULING';
    if (t.includes('preview'))                                 return 'PREVIEW';
    return 'F1';
  }

  try {
    const results = await Promise.allSettled(FEEDS.map(fetchFeed));
    const all     = results.flatMap(r => r.status === 'fulfilled' ? r.value : []);

    if (!all.length) {
      return res.status(503).json({ error: 'No recent articles found', articles: [], feedResults: results.map((r,i) => ({ feed: FEEDS[i].source, status: r.status, reason: r.reason?.message })) });
    }

    // Deduplicate by normalised URL
    const seen = new Set();
    const articles = all
      .filter(a => {
        const key = a.url.replace(/\?.*$/, '').replace(/\/+$/, '').toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => b.ts - a.ts)
      .slice(0, 30);

    res.status(200).json({ articles, fetchedAt: Date.now() });

  } catch (err) {
    res.status(500).json({ error: err.message, articles: [] });
  }
}
