const SUPABASE_URL = "https://aewxownbedjlaarmpvfi.supabase.co";
const SUPABASE_KEY = "sb_publishable_jEXaepuwQih_JGcP4yz5Og_4U-pxYBq";
const supabaseClientOptions = window.POWERWATCH_SUPABASE_OPTIONS || {};

const supabaseClient = supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY,
    supabaseClientOptions
);

console.log("PowerWatch Supabase connected!");