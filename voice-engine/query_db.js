const fs = require('fs');
const envPath = '../frontend/.env.local';
const envFile = fs.readFileSync(envPath, 'utf8');
const lines = envFile.split('\n');
const env = {};
for(let line of lines) {
  if (line.includes('=')) {
    let [k,v] = line.split('=');
    env[k] = v;
  }
}

fetch(env['NEXT_PUBLIC_SUPABASE_URL'].trim() + '/rest/v1/calls', {
  method: 'POST',
  headers: {
    'apikey': env['NEXT_PUBLIC_SUPABASE_ANON_KEY'].trim(),
    'Authorization': 'Bearer ' + env['NEXT_PUBLIC_SUPABASE_ANON_KEY'].trim(),
    'Content-Type': 'application/json',
    'Prefer': 'return=representation'
  },
  body: JSON.stringify({
    "assistant_id": "eb0f3848-c2c2-44ae-ba36-d74c496c519c",
    "workspace_id": "0fd42da1-50a1-4b76-a523-a8bfc5150334",
    "transcript": "hello",
    "status": "completed",
    "analysis": "{}",
    "duration_seconds": 1,
    "tokens_used": 1,
    "characters_used": 1,
    "cost": 1,
    "call_type": "test",
    "target_phone": "Browser Test"
  })
}).then(r => r.json()).then(r => console.log(JSON.stringify(r))).catch(console.error);
