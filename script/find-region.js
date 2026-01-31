import { Client } from 'pg';

const projectRef = 'xyxfvpnwhbkknsonuokp';
const password = 'Learncentreofficial@7858';
const regions = [
    'aws-0-ap-south-1.pooler.supabase.com',
    'aws-0-us-east-1.pooler.supabase.com',
    'aws-0-us-east-2.pooler.supabase.com',
    'aws-0-eu-central-1.pooler.supabase.com',
    'aws-0-ap-southeast-1.pooler.supabase.com',
    'aws-0-ap-southeast-2.pooler.supabase.com',
    'aws-0-us-west-1.pooler.supabase.com',
    'aws-0-us-west-2.pooler.supabase.com',
    'aws-0-eu-west-1.pooler.supabase.com',
    'aws-0-eu-west-2.pooler.supabase.com',
    'aws-0-eu-west-3.pooler.supabase.com',
    'aws-0-sa-east-1.pooler.supabase.com',
    'aws-0-ca-central-1.pooler.supabase.com',
    'aws-0-ap-northeast-1.pooler.supabase.com',
    'aws-0-ap-northeast-2.pooler.supabase.com'
];

async function checkRegion(host) {
    const connectionString = `postgres://postgres.${projectRef}:${encodeURIComponent(password)}@${host}:6543/postgres`;
    const client = new Client({ connectionString, ssl: { rejectUnauthorized: false } });

    console.log(`Trying ${host}...`);
    try {
        await client.connect();
        console.log(`[SUCCESS] Connected to ${host}!`);
        await client.end();
        return true;
    } catch (err) {
        console.log(`[FAIL] ${host}: ${err.message}`);
        await client.end();
        return false;
    }
}

(async () => {
    for (const region of regions) {
        if (await checkRegion(region)) {
            console.log(`FOUND REGION: ${region}`);
            process.exit(0);
        }
    }
    console.log("Could not find correct region.");
})();
