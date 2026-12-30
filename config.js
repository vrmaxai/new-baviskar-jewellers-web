// ============================================================================
// NEW BAVISKAR JEWELLERS — CENTRAL CONFIGURATION & SUPABASE HELPER
// ============================================================================

window.NBJ_CONFIG = {
  // 👇 STEP 1 MEIN COPY KIYE HUE APNE 2 SUPABASE KEYS YAHAN PASTE KARO:
  SUPABASE_URL: "https://wlhcylmnxuwzbecrshpz.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_0kQ3_Sma1ZffSvAC8AG3ag_UHrZGPwQ",

  STORAGE_BUCKET: "jewellery-images",

  SHOWROOM: {
    name: "New Baviskar Jewellers",
    shortName: "NBJ",
    tagline: "Trusted since 2001",
    phone: "7972131775",
    whatsapp: "917972131775",
    address: "Gajanan Mandir Chowk, Garkheda, Chhatrapati Sambhajinagar",
    timings: "10:30 AM – 8:30 PM (Open All Days)",
    googleMapsQuery:
      "New Baviskar Jewellers, Gajanan Mandir Chowk, Garkheda, Chhatrapati Sambhajinagar"
  },

  DEFAULT_SETTINGS: {
    rate_24k: "125649",
    rate_22k: "115178",
    rate_18k: "94237",
    rate_silver: "112500",
    rate_mode: "auto",
    hero_image:
      "https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=1000&q=85",
    gold_cover:
      "https://images.unsplash.com/photo-1610694955371-d4a3e0ce4b52?auto=format&fit=crop&w=900&q=85",
    silver_cover:
      "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=900&q=85",
    showroom_image:
      "https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=800&q=85"
  }
};

// Shared Helper Functions for All Website Pages & Admin Panel
window.NBJ_API = (function () {
  let _client = null;

  function isConfigured() {
    const { SUPABASE_URL, SUPABASE_ANON_KEY } = window.NBJ_CONFIG;
    return (
      SUPABASE_URL &&
      SUPABASE_ANON_KEY &&
      !SUPABASE_URL.includes("PASTE_YOUR_") &&
      !SUPABASE_ANON_KEY.includes("PASTE_YOUR_")
    );
  }

  function getClient() {
    if (_client) return _client;
    if (!isConfigured() || !window.supabase) return null;
    _client = window.supabase.createClient(
      window.NBJ_CONFIG.SUPABASE_URL,
      window.NBJ_CONFIG.SUPABASE_ANON_KEY,
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false
        }
      }
    );
    return _client;
  }

  function formatINR(num) {
    const n = Number(num);
    if (Number.isNaN(n)) return "₹0";
    return "₹" + Math.round(n).toLocaleString("en-IN");
  }

  function waUrl(message) {
    return (
      "https://wa.me/" +
      window.NBJ_CONFIG.SHOWROOM.whatsapp +
      "?text=" +
      encodeURIComponent(message)
    );
  }

  function mapsProfileUrl() {
    return (
      "https://www.google.com/maps/search/?api=1&query=" +
      encodeURIComponent(window.NBJ_CONFIG.SHOWROOM.googleMapsQuery)
    );
  }

  function mapsEmbedUrl() {
    return (
      "https://www.google.com/maps?q=" +
      encodeURIComponent(window.NBJ_CONFIG.SHOWROOM.googleMapsQuery) +
      "&output=embed"
    );
  }

  async function fetchSettings() {
    const merged = { ...window.NBJ_CONFIG.DEFAULT_SETTINGS };
    const sb = getClient();
    if (!sb) return merged;
    try {
      const { data, error } = await sb.from("site_settings").select("key, value");
      if (!error && Array.isArray(data)) {
        data.forEach((row) => {
          if (row.key && row.value !== null && row.value !== "") {
            merged[row.key] = row.value;
          }
        });
      }
    } catch (e) {
      console.warn("Settings fetch fallback used:", e);
    }
    return merged;
  }

  async function fetchRates(preloadedSettings) {
    const settings = preloadedSettings || (await fetchSettings());
    const fallback = {
      gold24k: Number(settings.rate_24k) || 125649,
      gold22k: Number(settings.rate_22k) || 115178,
      gold18k: Number(settings.rate_18k) || 94237,
      silver1kg: Number(settings.rate_silver) || 112500,
      isLive: false,
      updatedAt: "Showroom Verified Rate"
    };

    if (settings.rate_mode === "manual") {
      return fallback;
    }

    try {
      const res = await fetch("/api/rates", { cache: "no-store" });
      if (!res.ok) return fallback;
      const live = await res.json();
      if (live && live.isLive && live.gold24k) {
        return {
          gold24k: Number(live.gold24k),
          gold22k: Number(live.gold22k) || Math.round(live.gold24k * 0.916),
          gold18k: Number(live.gold18k) || Math.round(live.gold24k * 0.75),
          silver1kg: Number(live.silver1kg) || fallback.silver1kg,
          isLive: true,
          updatedAt: live.updatedAt || "Live • Auto-sync 15m"
        };
      }
    } catch (e) {
      // Uses Supabase showroom rates smoothly
    }
    return fallback;
  }

  return {
    isConfigured,
    getClient,
    formatINR,
    waUrl,
    mapsProfileUrl,
    mapsEmbedUrl,
    fetchSettings,
    fetchRates
  };
})();
