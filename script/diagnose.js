import dns from 'dns';
import https from 'https';

const dbHost = 'db.xyxfvpnwhbkknsonuokp.supabase.co';
const projectUrl = 'https://xyxfvpnwhbkknsonuokp.supabase.co';

console.log('--- Network Diagnosis ---');

// 1. Check DNS for DB
console.log(`Checking DNS for ${dbHost}...`);
dns.lookup(dbHost, (err, address, family) => {
    if (err) {
        console.error(`[FAIL] DNS Lookup for ${dbHost} failed:`, err.message);
    } else {
        console.log(`[PASS] DNS Lookup for ${dbHost} resolved to: ${address}`);
    }
});

// 2. Check HTTP for Project
console.log(`Checking HTTP access for ${projectUrl}...`);
https.get(projectUrl, (res) => {
    console.log(`[PASS] HTTP Request to ${projectUrl} returned status: ${res.statusCode}`);
}).on('error', (e) => {
    console.error(`[FAIL] HTTP Request to ${projectUrl} failed:`, e.message);
});
