import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error("Missing Supabase URL or Key");
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function testConnection() {
    console.log(`Testing REST API for ${supabaseUrl}...`);
    // Try to list buckets (Storage) or just select from a non-existent table to see if we get a DB response
    const { data, error } = await supabase.from('non_existent_table').select('*').limit(1);

    if (error) {
        console.log("REST API Response Error (This is GOOD if code is 42P01 - table undefined):");
        console.log(error);
        if (error.code === '42P01') { // undefined_table
            console.log("[SUCCESS] Connected to DB via REST API!");
        } else {
            console.log("[FAIL] Unexpected error:", error.message);
        }
    } else {
        console.log("[SUCCESS] Query executed (unexpectedly success for non-existent table?)");
        console.log(data);
    }
}

testConnection();
