#!/bin/sh
# Runs the Edge Functions' real data layer against the local Supabase stack.
set -e
KEY=$(npx supabase status -o json 2>/dev/null | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s.slice(s.indexOf('{'))).SERVICE_ROLE_KEY))")
cd supabase/functions
SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_SERVICE_ROLE_KEY="$KEY" deno test -A _shared/db_integration.deno.ts
