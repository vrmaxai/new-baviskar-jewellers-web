// ============================================================================
// NEW BAVISKAR JEWELLERS — LIVE GOLD & SILVER RATE API (VERCEL SERVERLESS)
// Source: api.gold-api.com (Free, No API Key Required)
// Auto-caches on Vercel Edge for 15 minutes (s-maxage=900)
// ============================================================================

const TROY_OUNCE_IN_GRAMS = 31.1034768;

// India standard import customs duty adjustment (6% = 1.06).
// Vercel Environment Variables mein INDIA_DUTY_PERCENT set karke kabhi bhi badal sakte hain (e.g., 0 for raw spot).
const DUTY_PERCENT =
  process.env.INDIA_DUTY_PERCENT !== undefined
    ? Number(process.env.INDIA_DUTY_PERCENT)
    : 6;

const GOLD_URL = "https://api.gold-api.com/price/XAU/INR";
const SILVER_URL = "https://api.gold-api.com/price/XAG/INR";

/**
 * Helper: Fetch JSON with a safe 8-second timeout so serverless never hangs.
 */
async function fetchJsonWithTimeout(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "NewBaviskarJewellers-LiveRates/1.0"
      },
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} from ${url}`);
    }

    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Helper: Format current India (IST) time cleanly for the website badge.
 */
function formatIstTime() {
  try {
    const now = new Date();
    const formatted = now.toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      minute: "2-digit",
      hour12: true
    });
    return `Live • ${formatted} IST`;
  } catch (e) {
    return "Live • Auto-sync 15m";
  }
}

module.exports = async function handler(req, res) {
  // Vercel Edge Cache: 15 minutes fresh + 5 minutes background revalidate
  res.setHeader("Cache-Control", "s-maxage=900, stale-while-revalidate=300");
  res.setHeader("Content-Type", "application/json");

  try {
    // Gold (XAU/INR) aur Silver (XAG/INR) dono ko parallel fetch karo
    const [goldData, silverData] = await Promise.all([
      fetchJsonWithTimeout(GOLD_URL),
      fetchJsonWithTimeout(SILVER_URL)
    ]);

    const goldPerOunceINR = Number(goldData && goldData.price);
    const silverPerOunceINR = Number(silverData && silverData.price);

    if (!goldPerOunceINR || Number.isNaN(goldPerOunceINR)) {
      throw new Error("Invalid gold price received from gold-api.com");
    }

    // Apply India duty multiplier (default 1.06 = +6% customs duty)
    const dutyMultiplier = 1 + (Number.isNaN(DUTY_PERCENT) ? 6 : DUTY_PERCENT) / 100;

    // 1. Gold Calculations (Per 10 Grams in INR)
    const goldPerGram24K = (goldPerOunceINR / TROY_OUNCE_IN_GRAMS) * dutyMultiplier;
    const gold24k = Math.round(goldPerGram24K * 10);
    const gold22k = Math.round(gold24k * (22 / 24)); // 91.67% pure (BIS 916)
    const gold18k = Math.round(gold24k * (18 / 24)); // 75.00% pure (750)

    // 2. Silver Calculation (Per 1 Kilogram = 1000 Grams in INR)
    let silver1kg = null;
    if (silverPerOunceINR && !Number.isNaN(silverPerOunceINR)) {
      const silverPerGram = (silverPerOunceINR / TROY_OUNCE_IN_GRAMS) * dutyMultiplier;
      silver1kg = Math.round(silverPerGram * 1000);
    }

    return res.status(200).json({
      isLive: true,
      source: "gold-api.com",
      gold24k,
      gold22k,
      gold18k,
      silver1kg,
      dutyPercentApplied: DUTY_PERCENT,
      updatedAt: formatIstTime(),
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    // Agar kabhi external API temporarily down ho toh website automatically
    // Supabase Admin Panel ke Showroom Rates par fallback kar legi
    return res.status(200).json({
      isLive: false,
      source: "admin_settings_fallback",
      error: err.message,
      updatedAt: "Showroom Verified Rate"
    });
  }
};
