import dns from 'dns';

const projectRef = 'utllmrbjqxylibmvthte';
const regions = [
    'aws-0-ap-south-1.pooler.supabase.com',
    'aws-0-us-east-1.pooler.supabase.com',
    'aws-0-eu-central-1.pooler.supabase.com',
    'aws-0-ap-southeast-1.pooler.supabase.com'
];

console.log('--- Checking Pooler Regions ---');

regions.forEach(host => {
    dns.lookup(host, (err, address) => {
        if (err) {
            console.log(`[FAIL] ${host}: ${err.message}`);
        } else {
            console.log(`[PASS] ${host} resolved to: ${address}`);
        }
    });
});
